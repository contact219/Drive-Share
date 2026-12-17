import type { Express, Request, Response } from "express";
import { z } from "zod";
import { and, desc, eq, inArray, lte, sql } from "drizzle-orm";
import { db } from "./db";
import { saleVehicles, saleLeads, saleDeposits, users, type SaleVehicle } from "@shared/schema";
import { requireAdmin, requireAuth, verifyToken, type AuthenticatedRequest } from "./middleware";
import { audit, getSettings } from "./platform";
import { notify, notifyAdmins } from "./notify";
import { sendNotificationEmail } from "./email";
import { createPayPalOrder, capturePayPalOrder, refundPayPalCapture } from "./paypalClient";

/**
 * Car sales: Rush buys cars at auction and resells them. Buyers browse, send an
 * inquiry or test-drive request, and can pay a refundable deposit (PayPal) that
 * holds the car for a few days. The sale itself is completed in person; admins
 * then mark the car sold. Acquisition costs stay admin-only.
 */

const PUBLIC_STATUSES = ["available", "on_hold"];
const STATUSES = ["draft", "available", "on_hold", "sold", "withdrawn"] as const;
const LEAD_STATUSES = ["new", "contacted", "scheduled", "won", "lost"] as const;
const r2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => (v == null || v === "" ? 0 : Number(v));

export const saleTitle = (v: Pick<SaleVehicle, "year" | "make" | "model" | "trim">) =>
  [v.year, v.make, v.model, v.trim].filter(Boolean).join(" ");

/** What buyers may see: no costs, buyer details or internal notes. */
export function publicSale(v: SaleVehicle) {
  return {
    id: v.id, title: saleTitle(v), year: v.year, make: v.make, model: v.model, trim: v.trim,
    vin: v.vin, mileage: v.mileage, bodyType: v.bodyType, fuelType: v.fuelType, transmission: v.transmission,
    drivetrain: v.drivetrain, exteriorColor: v.exteriorColor, interiorColor: v.interiorColor,
    titleStatus: v.titleStatus, description: v.description, conditionNotes: v.conditionNotes,
    features: v.features ?? [], images: v.images ?? [], location: v.location,
    askingPrice: v.askingPrice, depositAmount: v.depositAmount, status: v.status,
    holdUntil: v.status === "on_hold" ? v.holdUntil : null, createdAt: v.createdAt,
  };
}

/** Everything Rush has put into the car, and the profit at the asking or sold price. */
export function saleNumbers(v: SaleVehicle) {
  const recon = (v.reconCosts ?? []).reduce((s, c) => s + num(c.amount), 0);
  const costBasis = r2(num(v.purchasePrice) + num(v.buyerFees) + num(v.transportCost) + recon);
  const price = v.status === "sold" && v.soldPrice != null ? num(v.soldPrice) : num(v.askingPrice);
  const daysInStock = v.purchaseDate
    ? Math.max(0, Math.floor(((v.soldAt ?? new Date()).getTime() - v.purchaseDate.getTime()) / 86_400_000))
    : null;
  return { reconTotal: r2(recon), costBasis, profit: r2(price - costBasis), daysInStock };
}

const money = z.union([z.number(), z.string()]).transform((v) => (v === "" ? null : Number(v)))
  .refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v < 10_000_000), "must be a positive amount");
const optText = (max = 200) => z.string().trim().max(max).optional().nullable().transform((v) => v || null);
const optDate = z.union([z.string(), z.null()]).optional().transform((v) => (v ? new Date(v) : null))
  .refine((d) => d === null || !Number.isNaN(d.getTime()), "is not a valid date");

const vehicleSchema = z.object({
  year: z.coerce.number().int().min(1950).max(new Date().getFullYear() + 2),
  make: z.string().trim().min(1, "is required").max(60),
  model: z.string().trim().min(1, "is required").max(60),
  trim: optText(60),
  vin: z.string().trim().toUpperCase().max(17).optional().nullable()
    .refine((v) => !v || /^[A-HJ-NPR-Z0-9]{17}$/.test(v), "must be 17 letters and numbers (no I, O or Q)")
    .transform((v) => v || null),
  mileage: z.coerce.number().int().min(0).max(2_000_000).optional().nullable(),
  bodyType: optText(30), fuelType: optText(30), transmission: optText(30), drivetrain: optText(10),
  exteriorColor: optText(40), interiorColor: optText(40),
  titleStatus: z.enum(["clean", "rebuilt", "salvage"]).default("clean"),
  description: optText(5000), conditionNotes: optText(3000),
  features: z.array(z.string().trim().min(1).max(60)).max(40).default([]),
  images: z.array(z.string().trim().min(1).max(1000)).max(30).default([]),
  location: optText(200),
  askingPrice: money.refine((v) => v !== null && v > 0, "is required"),
  depositAmount: money.refine((v) => v !== null && v >= 1, "must be at least $1"),
  status: z.enum(STATUSES).default("draft"),
  auctionHouse: optText(80), lotNumber: optText(40), purchaseDate: optDate,
  purchasePrice: money.optional().nullable(), buyerFees: money.optional().nullable(), transportCost: money.optional().nullable(),
  reconCosts: z.array(z.object({ label: z.string().trim().min(1).max(80), amount: z.coerce.number().min(0).max(1_000_000) })).max(50).default([]),
});

function toRow(d: z.infer<typeof vehicleSchema>) {
  const s = (v: number | null | undefined) => (v == null ? null : r2(v).toFixed(2));
  return {
    ...d,
    mileage: d.mileage ?? null,
    askingPrice: s(d.askingPrice)!, depositAmount: s(d.depositAmount)!,
    purchasePrice: s(d.purchasePrice), buyerFees: s(d.buyerFees), transportCost: s(d.transportCost),
  };
}

/** Same as toRow, for an edit that sends only some fields. */
function toPartialRow(d: Partial<z.infer<typeof vehicleSchema>>) {
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(d)) {
    if (val === undefined) continue;
    out[k] = ["askingPrice", "depositAmount", "purchasePrice", "buyerFees", "transportCost"].includes(k)
      ? (val == null ? null : r2(val as number).toFixed(2))
      : val;
  }
  return out;
}

const firstError = (e: z.ZodError) => {
  const i = e.issues[0];
  return `${i.path.join(".") || "Input"} ${i.message}`.replace(/^(\w)/, (c) => c.toUpperCase());
};

const leadSchema = z.object({
  type: z.enum(["inquiry", "test_drive"]),
  name: z.string().trim().min(1, "is required").max(100),
  email: z.string().trim().email("must be a valid email").max(200),
  phone: optText(40),
  message: optText(2000),
  preferredDate: optDate,
});

// Light flood control for the public inquiry form: 5 per IP per 10 minutes.
const leadHits = new Map<string, number[]>();
function tooManyLeads(ip: string) {
  const now = Date.now();
  const hits = (leadHits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  hits.push(now);
  leadHits.set(ip, hits);
  return hits.length > 5;
}

function optionalUserId(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return null;
  try { return verifyToken(auth.slice(7)).id; } catch { return null; }
}

const actor = (req: AuthenticatedRequest) => ({ id: req.user!.id, email: req.user!.email });

async function getSale(id: string) {
  const [v] = await db.select().from(saleVehicles).where(eq(saleVehicles.id, id));
  return v;
}

/** Puts on-hold cars whose hold ran out back on sale (deposits stay for an admin to refund or apply). */
export async function releaseExpiredHolds(): Promise<number> {
  const expired = await db.select().from(saleVehicles)
    .where(and(eq(saleVehicles.status, "on_hold"), lte(saleVehicles.holdUntil, new Date())));
  for (const v of expired) {
    await db.update(saleVehicles).set({ status: "available", holdUntil: null, updatedAt: new Date() }).where(eq(saleVehicles.id, v.id));
    await notifyAdmins("operations", {
      type: "sale_hold_expired",
      title: "Car hold expired",
      body: `The hold on the ${saleTitle(v)} has ended and it's back on sale. Refund or keep the buyer's deposit in Car sales.`,
      link: `/admin/sales?open=${v.id}`,
    });
  }
  return expired.length;
}

export function registerSalesRoutes(app: Express) {
  // ── Public ────────────────────────────────────────────────────────────────
  app.get("/api/sales", async (req: Request, res: Response) => {
    try {
      const rows = await db.select().from(saleVehicles)
        .where(inArray(saleVehicles.status, PUBLIC_STATUSES)).orderBy(desc(saleVehicles.createdAt));
      res.json(rows.map(publicSale));
    } catch (error) {
      console.error("sales list failed:", error);
      res.status(500).json({ error: "Failed to load cars for sale" });
    }
  });

  app.get("/api/sales/:id", async (req: Request, res: Response) => {
    const v = await getSale(req.params.id).catch(() => undefined);
    // Sold cars stay viewable (shared links), drafts and withdrawn ones don't.
    if (!v || v.status === "draft" || v.status === "withdrawn") return res.status(404).json({ error: "This car isn't for sale" });
    res.json(publicSale(v));
  });

  app.post("/api/sales/:id/leads", async (req: Request, res: Response) => {
    try {
      if (tooManyLeads(req.ip || "?")) return res.status(429).json({ error: "Too many requests. Please try again in a few minutes." });
      const parsed = leadSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });
      const v = await getSale(req.params.id);
      if (!v || !PUBLIC_STATUSES.includes(v.status)) return res.status(404).json({ error: "This car is no longer for sale" });
      const d = parsed.data;
      if (d.type === "test_drive" && d.preferredDate && d.preferredDate.getTime() < Date.now() - 86_400_000) {
        return res.status(400).json({ error: "Pick a test-drive date in the future" });
      }
      const [lead] = await db.insert(saleLeads).values({
        saleVehicleId: v.id, userId: optionalUserId(req), type: d.type, name: d.name, email: d.email.toLowerCase(),
        phone: d.phone, message: d.message, preferredDate: d.preferredDate,
      }).returning();
      const what = d.type === "test_drive" ? "test-drive request" : "inquiry";
      await notifyAdmins("operations", {
        type: "sale_lead", title: `New ${what}`,
        body: `${d.name} asked about the ${saleTitle(v)}.`, link: `/admin/sales?tab=leads&lead=${lead.id}`, email: true,
      });
      sendNotificationEmail(d.email, d.name, `We got your ${what}`,
        `Thanks for your interest in the ${saleTitle(v)}. Our team will contact you shortly.`, `/cars-for-sale/${v.id}`)
        .catch((err) => console.error("Lead confirmation email failed:", err?.message || err));
      res.status(201).json({ id: lead.id });
    } catch (error) {
      console.error("sale lead failed:", error);
      res.status(500).json({ error: "Failed to send your request" });
    }
  });

  // Deposit step 1: a PayPal order for this car's deposit.
  app.post("/api/sales/:id/deposit/order", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const v = await getSale(req.params.id);
      if (!v || v.status !== "available") return res.status(409).json({ error: "This car isn't available to hold right now" });
      const [held] = await db.select({ id: saleDeposits.id }).from(saleDeposits)
        .where(and(eq(saleDeposits.saleVehicleId, v.id), eq(saleDeposits.status, "held")));
      if (held) return res.status(409).json({ error: "Someone already placed a deposit on this car" });
      const base = (process.env.APP_BASE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
      const order = await createPayPalOrder(Number(v.depositAmount).toFixed(2), `${base}/cars-for-sale/${v.id}`, `${base}/cars-for-sale/${v.id}`,
        { kind: "sale_deposit", saleVehicleId: v.id, userId: req.user!.id });
      await db.insert(saleDeposits).values({
        saleVehicleId: v.id, userId: req.user!.id, amount: v.depositAmount, paypalOrderId: order.id, status: "pending",
      });
      res.json({ orderId: order.id });
    } catch (error) {
      console.error("deposit order failed:", error);
      res.status(502).json({ error: "PayPal is unavailable right now. Please try again." });
    }
  });

  // Deposit step 2: capture, then hold the car for this buyer.
  app.post("/api/sales/:id/deposit/capture", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const orderId = String(req.body?.orderId || "");
      const [dep] = await db.select().from(saleDeposits)
        .where(and(eq(saleDeposits.paypalOrderId, orderId), eq(saleDeposits.saleVehicleId, req.params.id)));
      if (!dep || dep.userId !== req.user!.id) return res.status(404).json({ error: "Deposit not found" });
      if (dep.status !== "pending") return res.json({ status: dep.status });

      const v = await getSale(dep.saleVehicleId);
      if (!v || v.status !== "available") return res.status(409).json({ error: "This car was just taken. You have not been charged." });

      const result = await capturePayPalOrder(orderId);
      const capture = result.purchase_units?.[0]?.payments?.captures?.[0];
      if (result.status !== "COMPLETED" || !capture || capture.status !== "COMPLETED") {
        return res.status(402).json({ error: "PayPal didn't complete the payment. You have not been charged." });
      }

      const holdDays = getSettings().saleHoldDays || 7;
      const holdUntil = new Date(Date.now() + holdDays * 86_400_000);
      const [u] = await db.select({ name: users.name, email: users.email, phone: users.phone }).from(users).where(eq(users.id, req.user!.id));

      // Only one buyer can hold the car: the update succeeds only while it's still available.
      const claimed = await db.update(saleVehicles).set({ status: "on_hold", holdUntil, updatedAt: new Date() })
        .where(and(eq(saleVehicles.id, v.id), eq(saleVehicles.status, "available"))).returning({ id: saleVehicles.id });
      if (claimed.length === 0) {
        await refundPayPalCapture(capture.id).catch((e) => console.error("Auto-refund after lost race failed:", e));
        await db.update(saleDeposits).set({ status: "refunded", paypalCaptureId: capture.id, refundedAt: new Date(), updatedAt: new Date() })
          .where(eq(saleDeposits.id, dep.id));
        return res.status(409).json({ error: "Another buyer held this car a moment ago. Your deposit was refunded." });
      }

      const [lead] = await db.insert(saleLeads).values({
        saleVehicleId: v.id, userId: req.user!.id, type: "deposit", name: u?.name || "Buyer", email: u?.email || req.user!.email,
        phone: u?.phone ?? null, message: `Paid a $${Number(dep.amount).toFixed(2)} deposit through PayPal.`, status: "new",
      }).returning();
      await db.update(saleDeposits).set({ status: "held", paypalCaptureId: capture.id, leadId: lead.id, updatedAt: new Date() })
        .where(eq(saleDeposits.id, dep.id));

      await notify(req.user!.id, {
        type: "sale_deposit", title: "Deposit received",
        body: `The ${saleTitle(v)} is held for you until ${holdUntil.toLocaleDateString("en-US", { month: "short", day: "numeric" })}. We'll contact you to arrange the sale.`,
        link: "/profile#purchases", email: true,
      });
      await notifyAdmins("operations", {
        type: "sale_deposit", title: "Deposit placed on a car",
        body: `${u?.name || "A buyer"} paid a $${Number(dep.amount).toFixed(2)} deposit on the ${saleTitle(v)}.`,
        link: `/admin/sales?open=${v.id}`, email: true,
      });
      res.json({ status: "held", holdUntil });
    } catch (error) {
      console.error("deposit capture failed:", error);
      res.status(502).json({ error: "We couldn't confirm the payment with PayPal. If you were charged, contact support." });
    }
  });

  // A signed-in buyer's own inquiries and deposits.
  app.get("/api/me/car-purchases", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const leads = await db.select({ lead: saleLeads, car: saleVehicles }).from(saleLeads)
      .innerJoin(saleVehicles, eq(saleVehicles.id, saleLeads.saleVehicleId))
      .where(eq(saleLeads.userId, req.user!.id)).orderBy(desc(saleLeads.createdAt));
    const deposits = await db.select().from(saleDeposits)
      .where(and(eq(saleDeposits.userId, req.user!.id), inArray(saleDeposits.status, ["held", "applied", "refunded"])));
    res.json({
      requests: leads.map(({ lead, car }) => ({
        id: lead.id, type: lead.type, status: lead.status, createdAt: lead.createdAt, preferredDate: lead.preferredDate,
        car: { id: car.id, title: saleTitle(car), image: car.images?.[0] ?? null, status: car.status },
      })),
      deposits: deposits.map((d) => ({ id: d.id, saleVehicleId: d.saleVehicleId, amount: d.amount, status: d.status, createdAt: d.createdAt, refundedAt: d.refundedAt })),
    });
  });

  // ── Admin ─────────────────────────────────────────────────────────────────
  app.get("/api/admin/sales", requireAdmin, async (_req: Request, res: Response) => {
    const [cars, counts, deposits] = await Promise.all([
      db.select().from(saleVehicles).orderBy(desc(saleVehicles.createdAt)),
      db.select({ id: saleLeads.saleVehicleId, n: sql<number>`count(*)::int`, open: sql<number>`count(*) filter (where ${saleLeads.status} in ('new','contacted','scheduled'))::int` })
        .from(saleLeads).groupBy(saleLeads.saleVehicleId),
      db.select().from(saleDeposits).where(eq(saleDeposits.status, "held")),
    ]);
    const byCar = new Map(counts.map((c) => [c.id, c]));
    const heldBy = new Map(deposits.map((d) => [d.saleVehicleId, d]));
    const rows = cars.map((v) => ({
      ...v, title: saleTitle(v), ...saleNumbers(v),
      leads: byCar.get(v.id)?.n ?? 0, openLeads: byCar.get(v.id)?.open ?? 0,
      heldDeposit: heldBy.get(v.id) ?? null,
    }));
    const inStock = rows.filter((r) => ["draft", "available", "on_hold"].includes(r.status));
    const sold = rows.filter((r) => r.status === "sold");
    res.json({
      cars: rows,
      summary: {
        inStock: inStock.length,
        inventoryCost: r2(inStock.reduce((s, r) => s + r.costBasis, 0)),
        listedValue: r2(inStock.filter((r) => r.status !== "draft").reduce((s, r) => s + num(r.askingPrice), 0)),
        soldCount: sold.length,
        soldRevenue: r2(sold.reduce((s, r) => s + num(r.soldPrice), 0)),
        soldProfit: r2(sold.reduce((s, r) => s + r.profit, 0)),
        avgDaysToSell: (() => {
          const dated = sold.filter((r) => r.daysInStock != null);
          return dated.length ? Math.round(dated.reduce((s, r) => s + r.daysInStock!, 0) / dated.length) : null;
        })(),
        openLeads: rows.reduce((s, r) => s + r.openLeads, 0),
      },
    });
  });

  app.get("/api/admin/sales/leads", requireAdmin, async (_req: Request, res: Response) => {
    const rows = await db.select({ lead: saleLeads, car: saleVehicles }).from(saleLeads)
      .innerJoin(saleVehicles, eq(saleVehicles.id, saleLeads.saleVehicleId)).orderBy(desc(saleLeads.createdAt));
    res.json(rows.map(({ lead, car }) => ({ ...lead, car: { id: car.id, title: saleTitle(car), status: car.status } })));
  });

  app.patch("/api/admin/sales/leads/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const body = z.object({ status: z.enum(LEAD_STATUSES).optional(), notes: z.string().max(3000).optional().nullable() }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: firstError(body.error) });
    const [lead] = await db.update(saleLeads).set({ ...body.data, updatedAt: new Date() }).where(eq(saleLeads.id, req.params.id)).returning();
    if (!lead) return res.status(404).json({ error: "Lead not found" });
    if (body.data.status) await audit(actor(req), "sale_lead.updated", `Marked ${lead.name}'s ${lead.type.replace("_", "-")} as ${body.data.status}`, { type: "sale_lead", id: lead.id });
    res.json(lead);
  });

  app.get("/api/admin/sales/:id", requireAdmin, async (req: Request, res: Response) => {
    const v = await getSale(req.params.id);
    if (!v) return res.status(404).json({ error: "Car not found" });
    const [leads, deposits] = await Promise.all([
      db.select().from(saleLeads).where(eq(saleLeads.saleVehicleId, v.id)).orderBy(desc(saleLeads.createdAt)),
      db.select().from(saleDeposits).where(and(eq(saleDeposits.saleVehicleId, v.id), inArray(saleDeposits.status, ["held", "applied", "refunded"])))
        .orderBy(desc(saleDeposits.createdAt)),
    ]);
    res.json({ ...v, title: saleTitle(v), ...saleNumbers(v), leads, deposits });
  });

  app.post("/api/admin/sales", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const parsed = vehicleSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });
    if (parsed.data.status === "on_hold" || parsed.data.status === "sold") {
      return res.status(400).json({ error: "New cars start as a draft or available" });
    }
    if (parsed.data.status === "available" && parsed.data.images.length === 0) {
      return res.status(400).json({ error: "Add at least one photo before putting the car on sale" });
    }
    const [v] = await db.insert(saleVehicles).values({ ...toRow(parsed.data), createdBy: req.user!.id }).returning();
    await audit(actor(req), "sale_vehicle.created", `Added ${saleTitle(v)} to car sales (${v.status})`, { type: "sale_vehicle", id: v.id });
    res.status(201).json(v);
  });

  app.patch("/api/admin/sales/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const v = await getSale(req.params.id);
    if (!v) return res.status(404).json({ error: "Car not found" });
    const parsed = vehicleSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });
    const d = parsed.data;
    // Holds and sales have their own actions so deposits stay consistent.
    if (d.status && d.status !== v.status && (["on_hold", "sold"].includes(d.status) || ["on_hold", "sold"].includes(v.status))) {
      return res.status(400).json({ error: "Use Mark sold, or release/refund the deposit, to change this car's sale status" });
    }
    const images = d.images ?? v.images ?? [];
    if ((d.status ?? v.status) === "available" && images.length === 0) {
      return res.status(400).json({ error: "Add at least one photo before putting the car on sale" });
    }
    const [updated] = await db.update(saleVehicles).set({ ...toPartialRow(d), updatedAt: new Date() }).where(eq(saleVehicles.id, v.id)).returning();
    await audit(actor(req), "sale_vehicle.updated", `Edited ${saleTitle(updated)}${d.status && d.status !== v.status ? ` (now ${d.status})` : ""}`, { type: "sale_vehicle", id: v.id });
    res.json(updated);
  });

  app.post("/api/admin/sales/:id/sold", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const v = await getSale(req.params.id);
    if (!v) return res.status(404).json({ error: "Car not found" });
    if (v.status === "sold") return res.status(409).json({ error: "This car is already sold" });
    const body = z.object({
      soldPrice: money.refine((n) => n !== null && n > 0, "is required"),
      buyerName: z.string().trim().min(1, "is required").max(100),
      buyerEmail: z.string().trim().email("must be a valid email").max(200).optional().or(z.literal("")),
      soldAt: optDate,
    }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: firstError(body.error) });
    const d = body.data;
    await db.transaction(async (tx) => {
      await tx.update(saleVehicles).set({
        status: "sold", holdUntil: null, soldPrice: r2(d.soldPrice!).toFixed(2), soldAt: d.soldAt ?? new Date(),
        buyerName: d.buyerName, buyerEmail: d.buyerEmail || null, updatedAt: new Date(),
      }).where(eq(saleVehicles.id, v.id));
      // A held deposit counts toward the price.
      await tx.update(saleDeposits).set({ status: "applied", updatedAt: new Date() })
        .where(and(eq(saleDeposits.saleVehicleId, v.id), eq(saleDeposits.status, "held")));
    });
    const after = (await getSale(v.id))!;
    const { profit } = saleNumbers(after);
    await audit(actor(req), "sale_vehicle.sold", `Sold ${saleTitle(v)} to ${d.buyerName} for $${r2(d.soldPrice!).toFixed(2)} (profit $${profit.toFixed(2)})`, { type: "sale_vehicle", id: v.id });
    res.json(after);
  });

  // Refund a held deposit and (by default) put the car back on sale.
  app.post("/api/admin/sales/deposits/:id/refund", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const [dep] = await db.select().from(saleDeposits).where(eq(saleDeposits.id, req.params.id));
    if (!dep) return res.status(404).json({ error: "Deposit not found" });
    if (dep.status !== "held") return res.status(409).json({ error: `This deposit is already ${dep.status}` });
    if (!dep.paypalCaptureId) return res.status(409).json({ error: "This deposit has no PayPal payment to refund" });
    try {
      await refundPayPalCapture(dep.paypalCaptureId);
    } catch (error: any) {
      console.error("deposit refund failed:", error);
      return res.status(502).json({ error: "PayPal refused the refund. Try again, or refund it in PayPal directly." });
    }
    await db.update(saleDeposits).set({ status: "refunded", refundedAt: new Date(), updatedAt: new Date() }).where(eq(saleDeposits.id, dep.id));
    const v = await getSale(dep.saleVehicleId);
    if (v?.status === "on_hold" && req.body?.relist !== false) {
      await db.update(saleVehicles).set({ status: "available", holdUntil: null, updatedAt: new Date() }).where(eq(saleVehicles.id, v.id));
    }
    if (dep.userId && v) {
      await notify(dep.userId, {
        type: "sale_deposit", title: "Deposit refunded",
        body: `Your $${Number(dep.amount).toFixed(2)} deposit on the ${saleTitle(v)} was refunded to your PayPal account.`,
        link: "/profile#purchases", email: true,
      });
    }
    await audit(actor(req), "sale_deposit.refunded", `Refunded $${Number(dep.amount).toFixed(2)} deposit on ${v ? saleTitle(v) : "a car"}`, { type: "sale_deposit", id: dep.id });
    res.json({ success: true });
  });

  // Only a car nobody has asked about can be deleted; otherwise withdraw it.
  app.delete("/api/admin/sales/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const v = await getSale(req.params.id);
    if (!v) return res.status(404).json({ error: "Car not found" });
    const [dep] = await db.select({ id: saleDeposits.id }).from(saleDeposits)
      .where(and(eq(saleDeposits.saleVehicleId, v.id), inArray(saleDeposits.status, ["held", "applied", "refunded"])));
    const [lead] = await db.select({ id: saleLeads.id }).from(saleLeads).where(eq(saleLeads.saleVehicleId, v.id));
    if (dep || lead || v.status === "sold") {
      return res.status(409).json({ error: "This car has buyer activity or a sale on record. Withdraw it instead of deleting it." });
    }
    await db.delete(saleDeposits).where(eq(saleDeposits.saleVehicleId, v.id)); // unfinished checkouts only
    await db.delete(saleVehicles).where(eq(saleVehicles.id, v.id));
    await audit(actor(req), "sale_vehicle.deleted", `Deleted ${saleTitle(v)} from car sales`, { type: "sale_vehicle", id: v.id });
    res.json({ success: true });
  });
}
