/**
 * Growth and engagement features: push subscriptions, promo codes, referrals,
 * account credit and city landing pages. Also registers the inspection,
 * reports and ID-check routes.
 */
import type { Express, Request, Response } from "express";
import * as crypto from "node:crypto";
import { z } from "zod";
import { and, desc, eq, ilike, notInArray, sql } from "drizzle-orm";
import { db } from "./db";
import { promoCodes, serviceAreas, trips, userCredits, users, vehicles, ownerVehicles } from "@shared/schema";
import { requireAdmin, requireAuth, type AuthenticatedRequest } from "./middleware";
import { notify, pushPublicKey, removeSubscription, saveSubscription } from "./notify";
import { audit, getSettings } from "./platform";
import { creditBalance, DEAD_STATUSES, vehicleRates } from "./pricing";
import { registerInspectionRoutes } from "./inspections";
import { registerReportRoutes } from "./reports";
import { registerIdentityRoutes } from "./identity";

function zodMessage(err: z.ZodError) {
  const i = err.issues[0];
  return `${i?.path.join(".") || "input"}: ${i?.message ?? "invalid value"}`;
}
const actor = (req: AuthenticatedRequest) => ({ id: req.user!.id, email: req.user!.email });

// ── Referrals ──────────────────────────────────────────────────────────────

export async function findUserByReferralCode(code: string) {
  const [u] = await db.select().from(users).where(eq(users.referralCode, code.trim().toUpperCase()));
  return u ?? null;
}

async function ensureReferralCode(userId: string): Promise<string> {
  const [u] = await db.select({ code: users.referralCode, name: users.name }).from(users).where(eq(users.id, userId));
  if (u?.code) return u.code;
  const prefix = (u?.name || "RUSH").replace(/[^a-zA-Z]/g, "").slice(0, 5).toUpperCase() || "RUSH";
  for (let i = 0; i < 5; i++) {
    const code = `${prefix}${crypto.randomInt(100, 9999)}`;
    try {
      await db.update(users).set({ referralCode: code }).where(eq(users.id, userId));
      return code;
    } catch { /* taken, try another */ }
  }
  const code = crypto.randomBytes(4).toString("hex").toUpperCase();
  await db.update(users).set({ referralCode: code }).where(eq(users.id, userId));
  return code;
}

// ── Cities ─────────────────────────────────────────────────────────────────

export const citySlug = (city: string, stateCode: string) =>
  `${city}-${stateCode}`.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function liveVehiclesIn(city: string) {
  // Cars listed by hosts must be approved (listing active); admin fleet cars have no listing row.
  const rows = await db
    .select({ v: vehicles, status: ownerVehicles.listingStatus })
    .from(vehicles)
    .leftJoin(ownerVehicles, eq(ownerVehicles.vehicleId, vehicles.id))
    .where(and(eq(vehicles.isAvailable, true), ilike(vehicles.locationAddress, `%${city}%`)));
  return rows.filter((r) => !r.status || r.status === "active").map((r) => r.v);
}

// ── Promo codes (admin) ────────────────────────────────────────────────────

const promoSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, "use 3–30 letters, numbers, - or _"),
  description: z.string().trim().max(120).optional().nullable(),
  discountType: z.enum(["percent", "fixed"]),
  amount: z.coerce.number().positive("must be more than 0"),
  maxDiscount: z.union([z.coerce.number().positive(), z.literal(""), z.null()]).optional().transform((v) => (v === "" || v == null ? null : v)),
  minTripTotal: z.union([z.coerce.number().min(0), z.literal(""), z.null()]).optional().transform((v) => (v === "" || v == null ? null : v)),
  startsAt: z.union([z.string(), z.null()]).optional().transform((v) => (v ? new Date(v) : null)),
  endsAt: z.union([z.string(), z.null()]).optional().transform((v) => (v ? new Date(v) : null)),
  maxRedemptions: z.union([z.coerce.number().int().positive(), z.literal(""), z.null()]).optional().transform((v) => (v === "" || v == null ? null : v)),
  perUserLimit: z.union([z.coerce.number().int().positive(), z.literal(""), z.null()]).optional().transform((v) => (v === "" || v == null ? null : v)),
  firstTripOnly: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
}).refine((p) => p.discountType !== "percent" || p.amount <= 100, { message: "a percentage can't be more than 100", path: ["amount"] })
  .refine((p) => !p.startsAt || !p.endsAt || p.endsAt > p.startsAt, { message: "must be after the start date", path: ["endsAt"] });

async function promoUsage(code: string) {
  const [r] = await db.select({
    n: sql<number>`count(*)::int`,
    discount: sql<string>`COALESCE(SUM(${trips.discountAmount}), 0)`,
  }).from(trips).where(and(eq(trips.promoCode, code), notInArray(trips.status, [...DEAD_STATUSES, "awaiting_payment"])));
  return { redemptions: r?.n ?? 0, discountGiven: Number(r?.discount ?? 0).toFixed(2) };
}

export function registerFeatureRoutes(app: Express) {
  registerInspectionRoutes(app);
  registerReportRoutes(app);
  registerIdentityRoutes(app);

  // ── Push notifications ───────────────────────────────────────────────────
  app.get("/api/push/public-key", (_req, res) => {
    const key = pushPublicKey();
    if (!key) return res.status(503).json({ error: "Push notifications aren't ready" });
    res.json({ publicKey: key });
  });

  app.post("/api/push/subscribe", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const sub = req.body?.subscription;
    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth || !/^https:\/\//.test(sub.endpoint)) {
      return res.status(400).json({ error: "Invalid push subscription" });
    }
    await saveSubscription(req.user!.id, sub, req.headers["user-agent"]);
    res.json({ success: true });
  });

  app.post("/api/push/unsubscribe", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (req.body?.endpoint) await removeSubscription(String(req.body.endpoint), req.user!.id);
    res.json({ success: true });
  });

  app.post("/api/push/test", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    await notify(req.user!.id, { type: "test", title: "Notifications are on", body: "You'll get alerts like this on this device.", link: "/notifications" });
    res.json({ success: true });
  });

  // ── Referrals & credit (signed-in user) ──────────────────────────────────
  app.get("/api/me/referral", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const code = await ensureReferralCode(req.user!.id);
    const invited = await db.select({ id: users.id, name: users.name, createdAt: users.createdAt, trips: users.tripsCompleted })
      .from(users).where(eq(users.referredBy, req.user!.id)).orderBy(desc(users.createdAt));
    const [earned] = await db.select({ total: sql<string>`COALESCE(SUM(${userCredits.amount}), 0)` }).from(userCredits)
      .where(and(eq(userCredits.userId, req.user!.id), eq(userCredits.reason, "referral_reward")));
    const base = (process.env.APP_BASE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
    const s = getSettings();
    res.json({
      code,
      link: `${base}/login?mode=signup&ref=${code}`,
      friendDiscount: s.referralNewUserDiscount,
      yourReward: s.referralReferrerCredit,
      invited: invited.map((i) => ({ firstName: i.name.split(" ")[0], joinedAt: i.createdAt, completedTrip: (i.trips ?? 0) > 0 })),
      earned: Number(earned?.total ?? 0).toFixed(2),
      balance: (await creditBalance(req.user!.id)).toFixed(2),
    });
  });

  app.get("/api/me/credits", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const rows = await db.select().from(userCredits).where(eq(userCredits.userId, req.user!.id)).orderBy(desc(userCredits.createdAt)).limit(100);
    res.json({ balance: (await creditBalance(req.user!.id)).toFixed(2), entries: rows });
  });

  // Public check so the sign-up page can show "Invited by Sam".
  app.get("/api/referral/:code", async (req: Request, res: Response) => {
    const u = await findUserByReferralCode(req.params.code);
    if (!u) return res.status(404).json({ error: "Invite not found" });
    res.json({ firstName: u.name.split(" ")[0], discount: getSettings().referralNewUserDiscount });
  });

  // ── Admin: credits ───────────────────────────────────────────────────────
  app.get("/api/admin/users/:id/credits", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const rows = await db.select().from(userCredits).where(eq(userCredits.userId, req.params.id)).orderBy(desc(userCredits.createdAt));
    res.json({ balance: (await creditBalance(req.params.id)).toFixed(2), entries: rows });
  });

  app.post("/api/admin/users/:id/credits", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const amount = Number(req.body?.amount);
    const note = String(req.body?.note ?? "").trim();
    if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 5000) return res.status(400).json({ error: "Enter an amount between -5000 and 5000 (not 0)" });
    if (!note) return res.status(400).json({ error: "Add a note explaining the adjustment" });
    const [u] = await db.select({ id: users.id, email: users.email }).from(users).where(eq(users.id, req.params.id));
    if (!u) return res.status(404).json({ error: "User not found" });
    const balance = await creditBalance(u.id);
    if (balance + amount < 0) return res.status(400).json({ error: `That would leave a negative balance (current balance $${balance.toFixed(2)})` });
    await db.insert(userCredits).values({ userId: u.id, amount: amount.toFixed(2), reason: "admin_adjustment", note, createdBy: req.user!.id });
    await audit(actor(req), "credit.adjusted", `${amount > 0 ? "Added" : "Removed"} $${Math.abs(amount).toFixed(2)} credit for ${u.email}: ${note}`, { type: "user", id: u.id });
    if (amount > 0) await notify(u.id, { type: "credit", title: `You received $${amount.toFixed(2)} in Rush credit`, body: note, link: "/profile" });
    res.status(201).json({ balance: (await creditBalance(u.id)).toFixed(2) });
  });

  // ── Admin: promo codes ───────────────────────────────────────────────────
  app.get("/api/admin/promo-codes", requireAdmin, async (_req, res: Response) => {
    const rows = await db.select().from(promoCodes).orderBy(desc(promoCodes.createdAt));
    res.json(await Promise.all(rows.map(async (p) => ({ ...p, ...(await promoUsage(p.code)) }))));
  });

  app.post("/api/admin/promo-codes", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const parsed = promoSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: zodMessage(parsed.error) });
    const d = parsed.data;
    const [exists] = await db.select({ id: promoCodes.id }).from(promoCodes).where(eq(promoCodes.code, d.code));
    if (exists || d.code === "REFERRAL") return res.status(409).json({ error: `The code ${d.code} already exists` });
    const [row] = await db.insert(promoCodes).values({
      ...d, amount: d.amount.toFixed(2),
      maxDiscount: d.maxDiscount != null ? d.maxDiscount.toFixed(2) : null,
      minTripTotal: d.minTripTotal != null ? d.minTripTotal.toFixed(2) : null,
      createdBy: req.user!.id,
    }).returning();
    await audit(actor(req), "promo.created", `Created promo code ${row.code} (${d.discountType === "percent" ? `${d.amount}%` : `$${d.amount}`} off)`, { type: "promo", id: row.id });
    res.status(201).json(row);
  });

  app.patch("/api/admin/promo-codes/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const [current] = await db.select().from(promoCodes).where(eq(promoCodes.id, req.params.id));
    if (!current) return res.status(404).json({ error: "Promo code not found" });
    const parsed = promoSchema.safeParse({
      ...current, amount: Number(current.amount),
      maxDiscount: current.maxDiscount, minTripTotal: current.minTripTotal,
      startsAt: current.startsAt?.toISOString() ?? null, endsAt: current.endsAt?.toISOString() ?? null,
      ...req.body, code: current.code,
    });
    if (!parsed.success) return res.status(400).json({ error: zodMessage(parsed.error) });
    const d = parsed.data;
    const [row] = await db.update(promoCodes).set({
      ...d, amount: d.amount.toFixed(2),
      maxDiscount: d.maxDiscount != null ? d.maxDiscount.toFixed(2) : null,
      minTripTotal: d.minTripTotal != null ? d.minTripTotal.toFixed(2) : null,
      updatedAt: new Date(),
    }).where(eq(promoCodes.id, current.id)).returning();
    await audit(actor(req), "promo.updated", `Updated promo code ${row.code}${"isActive" in (req.body ?? {}) ? (row.isActive ? " (activated)" : " (paused)") : ""}`, { type: "promo", id: row.id });
    res.json(row);
  });

  app.delete("/api/admin/promo-codes/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const [current] = await db.select().from(promoCodes).where(eq(promoCodes.id, req.params.id));
    if (!current) return res.status(404).json({ error: "Promo code not found" });
    const usage = await promoUsage(current.code);
    if (usage.redemptions > 0) {
      await db.update(promoCodes).set({ isActive: false, updatedAt: new Date() }).where(eq(promoCodes.id, current.id));
      await audit(actor(req), "promo.updated", `Paused promo code ${current.code} (it has been used, so it was kept for reporting)`, { type: "promo", id: current.id });
      return res.json({ paused: true });
    }
    await db.delete(promoCodes).where(eq(promoCodes.id, current.id));
    await audit(actor(req), "promo.deleted", `Deleted promo code ${current.code}`, { type: "promo", id: current.id });
    res.json({ deleted: true });
  });

  // ── Cities (public, used by the city landing pages and sitemap) ──────────
  app.get("/api/cities", async (_req, res: Response) => {
    const areas = await db.select().from(serviceAreas).where(eq(serviceAreas.isActive, true)).orderBy(serviceAreas.city);
    res.json(await Promise.all(areas.map(async (a) => {
      const cars = await liveVehiclesIn(a.city);
      const rates = cars.map((v) => vehicleRates(v).daily);
      return {
        slug: citySlug(a.city, a.stateCode), city: a.city, state: a.state, stateCode: a.stateCode,
        carCount: cars.length, fromDaily: rates.length ? Math.min(...rates).toFixed(2) : null,
      };
    })));
  });

  app.get("/api/cities/:slug", async (req: Request, res: Response) => {
    const areas = await db.select().from(serviceAreas).where(eq(serviceAreas.isActive, true));
    const a = areas.find((x) => citySlug(x.city, x.stateCode) === req.params.slug);
    if (!a) return res.status(404).json({ error: "We don't operate in that city yet" });
    const cars = await liveVehiclesIn(a.city);
    const rates = cars.map((v) => vehicleRates(v).daily);
    const types = Array.from(new Set(cars.map((v) => v.type)));
    res.json({
      slug: req.params.slug, city: a.city, state: a.state, stateCode: a.stateCode,
      centerLat: a.centerLat, centerLng: a.centerLng, radiusMiles: a.radiusMiles,
      carCount: cars.length, fromDaily: rates.length ? Math.min(...rates).toFixed(2) : null, types,
      vehicles: cars,
    });
  });
}
