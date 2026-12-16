/**
 * Automated ID checks with Stripe Identity (driver's licence + matching selfie).
 * Turned on and configured in Admin → Config. Uses Stripe's REST API directly,
 * so no Stripe SDK is needed.
 */
import type { Express, Request, Response } from "express";
import * as crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { users } from "@shared/schema";
import { requireAdmin, requireAuth, type AuthenticatedRequest } from "./middleware";
import { notify } from "./notify";
import { audit, getSettings } from "./platform";

const STRIPE = "https://api.stripe.com/v1";

function stripeReady() {
  const s = getSettings();
  return s.identityEnabled && !!s.stripeSecretKey;
}

async function stripe<T>(method: "GET" | "POST", path: string, form?: Record<string, string>): Promise<T> {
  const res = await fetch(`${STRIPE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${getSettings().stripeSecretKey}`,
      ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  const body = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new Error(body?.error?.message || `Stripe error ${res.status}`);
  return body as T;
}

type Session = { id: string; status: string; url?: string; last_error?: { reason?: string } | null; metadata?: Record<string, string> };

/** Maps Stripe's session status onto ours and saves it. */
async function applySession(userId: string, s: Session) {
  const status = s.status === "verified" ? "verified"
    : s.status === "requires_input" ? (s.last_error ? "failed" : "pending")
    : s.status === "processing" ? "pending"
    : s.status === "canceled" ? "none" : "pending";
  const [before] = await db.select({ status: users.identityStatus, email: users.email }).from(users).where(eq(users.id, userId));
  if (!before || before.status === status) return status;
  await db.update(users).set({
    identityStatus: status,
    identityVerifiedAt: status === "verified" ? new Date() : null,
  }).where(eq(users.id, userId));
  if (status === "verified") {
    await notify(userId, { type: "identity_verified", title: "You're verified", body: "Your ID check passed. You can book any car on Rush.", link: "/profile", email: true });
  } else if (status === "failed") {
    await notify(userId, {
      type: "identity_failed", title: "ID check didn't go through",
      body: `${s.last_error?.reason || "We couldn't verify your ID."} You can try again from your profile.`, link: "/profile", email: true,
    });
  }
  await audit({ id: userId, email: before.email }, `identity.${status}`, `ID check ${status}`, { type: "user", id: userId });
  return status;
}

/** Verifies the Stripe-Signature header (HMAC-SHA256 of "timestamp.body"). */
function validSignature(raw: Buffer, header: string, secret: string): boolean {
  const parts = Object.fromEntries(header.split(",").map((kv) => kv.split("=") as [string, string]));
  const t = parts.t;
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${t}.${raw.toString("utf8")}`).digest("hex");
  return sigs.some((s) => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

export function registerIdentityRoutes(app: Express) {
  app.get("/api/identity/status", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const [u] = await db.select({ status: users.identityStatus, sessionId: users.identitySessionId, verifiedAt: users.identityVerifiedAt })
      .from(users).where(eq(users.id, req.user!.id));
    let status = u?.status || "none";
    // Coming back from Stripe before the webhook arrives: ask Stripe directly.
    if (status === "pending" && u?.sessionId && stripeReady()) {
      try { status = await applySession(req.user!.id, await stripe<Session>("GET", `/identity/verification_sessions/${u.sessionId}`)); } catch { /* keep pending */ }
    }
    res.json({ status, verifiedAt: u?.verifiedAt ?? null, available: stripeReady() });
  });

  app.post("/api/identity/session", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!stripeReady()) return res.status(503).json({ error: "Automatic ID checks aren't available yet. Upload your driver's license instead." });
    const [u] = await db.select({ status: users.identityStatus, email: users.email }).from(users).where(eq(users.id, req.user!.id));
    if (u?.status === "verified") return res.status(409).json({ error: "You're already verified" });
    try {
      const base = (process.env.APP_BASE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
      const session = await stripe<Session>("POST", "/identity/verification_sessions", {
        type: "document",
        "options[document][require_matching_selfie]": "true",
        "options[document][require_live_capture]": "true",
        "options[document][allowed_types][]": "driving_license",
        "metadata[user_id]": req.user!.id,
        ...(u?.email ? { "provided_details[email]": u.email } : {}),
        return_url: `${base}/profile?identity=done`,
      });
      await db.update(users).set({ identitySessionId: session.id, identityStatus: "pending" }).where(eq(users.id, req.user!.id));
      res.json({ url: session.url });
    } catch (err: any) {
      console.error("Stripe Identity session failed:", err?.message);
      res.status(502).json({ error: "Couldn't start the ID check. Try again in a minute." });
    }
  });

  // Stripe → us. Configure this URL in the Stripe dashboard for identity.verification_session.* events.
  app.post("/api/webhooks/stripe", async (req: Request, res: Response) => {
    const secret = getSettings().stripeWebhookSecret;
    const raw = (req as any).rawBody as Buffer | undefined;
    const sig = String(req.headers["stripe-signature"] || "");
    if (!secret || !raw || !validSignature(raw, sig, secret)) return res.status(400).json({ error: "Invalid signature" });
    const event = req.body as { type: string; data: { object: Session } };
    if (event.type?.startsWith("identity.verification_session.")) {
      const s = event.data.object;
      const userId = s.metadata?.user_id;
      if (userId) await applySession(userId, s).catch((e) => console.error("Identity webhook:", e));
    }
    res.json({ received: true });
  });

  // Admin: manually confirm or clear someone's ID status (e.g. checked in person).
  app.patch("/api/admin/identity/:userId", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const status = String(req.body?.status || "");
    if (!["verified", "none", "failed"].includes(status)) return res.status(400).json({ error: "status must be verified, none or failed" });
    const [u] = await db.update(users).set({ identityStatus: status, identityVerifiedAt: status === "verified" ? new Date() : null })
      .where(eq(users.id, req.params.userId)).returning({ email: users.email });
    if (!u) return res.status(404).json({ error: "User not found" });
    await audit({ id: req.user!.id, email: req.user!.email }, `identity.${status}`, `Set ID status for ${u.email} to ${status} by hand`, { type: "user", id: req.params.userId });
    res.json({ success: true });
  });
}
