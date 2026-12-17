/**
 * Two-step login (authenticator app codes, RFC 6238 TOTP) for admin accounts,
 * plus the sign-in helper every login route uses.
 */
import type { Express, Response } from "express";
import * as crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { users, type User } from "@shared/schema";
import {
  requireAdmin, requireAuth, signToken, SECRET, ADMIN_ROLES, forgetCachedUser, adminCan,
  type AuthenticatedRequest, type AdminRole,
} from "./middleware";
import { audit, getSettings } from "./platform";

// ── TOTP ───────────────────────────────────────────────────────────────────

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(buf: Buffer): string {
  let bits = 0, value = 0, out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(str: string): Buffer {
  const clean = str.replace(/=+$/, "").replace(/\s/g, "").toUpperCase();
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}

function hotp(secret: Buffer, counter: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac("sha1", secret).update(msg).digest();
  const off = h[h.length - 1] & 0xf;
  const code = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(code % 1_000_000).padStart(6, "0");
}

/** Accepts the current code and one step either side (clock drift). */
export function verifyTotp(base32Secret: string, code: string): boolean {
  const c = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return false;
  const secret = base32Decode(base32Secret);
  const step = Math.floor(Date.now() / 30_000);
  return [-1, 0, 1].some((d) => crypto.timingSafeEqual(Buffer.from(hotp(secret, step + d)), Buffer.from(c)));
}

// Secrets are stored encrypted with a key derived from the server secret.
const KEY = crypto.createHash("sha256").update(SECRET + ":totp").digest();

function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", KEY, iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}

function decrypt(stored: string): string {
  const [iv, tag, enc] = stored.split(".").map((p) => Buffer.from(p, "base64"));
  const d = crypto.createDecipheriv("aes-256-gcm", KEY, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

const hashCode = (c: string) => crypto.createHash("sha256").update(c.replace(/[\s-]/g, "").toLowerCase()).digest("hex");

// ── Brute-force protection for codes ───────────────────────────────────────

const attempts = new Map<string, { n: number; until: number }>();
function tooManyAttempts(key: string): boolean {
  const a = attempts.get(key);
  return !!a && a.n >= 5 && a.until > Date.now();
}
function recordFailure(key: string) {
  const a = attempts.get(key);
  const fresh = !a || a.until < Date.now();
  attempts.set(key, { n: fresh ? 1 : a!.n + 1, until: Date.now() + 10 * 60_000 });
}

// ── Sign-in helper ─────────────────────────────────────────────────────────

export function publicUser(u: User) {
  const { password, totpSecret, totpRecoveryCodes, identitySessionId, ...rest } = u as any;
  return rest;
}

/**
 * The response for a correct password (or social login). Admins with two-step
 * login get a short-lived ticket instead of a session until they enter a code.
 */
export function loginResponse(user: User) {
  if (user.isAdmin && user.totpEnabled) {
    const mfaToken = jwt.sign({ id: user.id, isAdmin: true, email: user.email, purpose: "mfa" }, SECRET, { expiresIn: "10m" });
    return { mfaRequired: true, mfaToken, email: user.email };
  }
  return { user: publicUser(user), token: signToken({ id: user.id, isAdmin: !!user.isAdmin, email: user.email }) };
}

async function checkSecondFactor(user: User, code: string): Promise<boolean> {
  if (!user.totpSecret) return false;
  if (verifyTotp(decrypt(user.totpSecret), code)) return true;
  // Recovery codes work once each.
  const h = hashCode(code);
  const codes = user.totpRecoveryCodes ?? [];
  if (codes.includes(h)) {
    await db.update(users).set({ totpRecoveryCodes: codes.filter((c) => c !== h) }).where(eq(users.id, user.id));
    await audit({ id: user.id, email: user.email }, "security.recovery_code_used", `Signed in with a recovery code (${codes.length - 1} left)`, { type: "user", id: user.id });
    return true;
  }
  return false;
}

function newRecoveryCodes() {
  const plain = Array.from({ length: 8 }, () => {
    const r = crypto.randomBytes(5).toString("hex");
    return `${r.slice(0, 5)}-${r.slice(5)}`;
  });
  return { plain, hashed: plain.map(hashCode) };
}

// ── Routes ─────────────────────────────────────────────────────────────────

export function registerSecurityRoutes(app: Express) {
  // Second step of sign-in.
  app.post("/api/auth/mfa/verify", async (req, res: Response) => {
    const { mfaToken, code } = req.body ?? {};
    let payload: any;
    try {
      payload = jwt.verify(String(mfaToken || ""), SECRET);
      if (payload.purpose !== "mfa") throw new Error();
    } catch {
      return res.status(401).json({ error: "Your sign-in timed out. Enter your password again." });
    }
    if (tooManyAttempts(payload.id)) return res.status(429).json({ error: "Too many wrong codes. Wait 10 minutes and try again." });
    const [user] = await db.select().from(users).where(eq(users.id, payload.id));
    if (!user || !user.totpEnabled) return res.status(401).json({ error: "Two-step login isn't set up for this account" });
    if (!(await checkSecondFactor(user, String(code || "")))) {
      recordFailure(payload.id);
      return res.status(401).json({ error: "That code isn't right. Check your authenticator app." });
    }
    attempts.delete(payload.id);
    res.json({ user: publicUser(user), token: signToken({ id: user.id, isAdmin: !!user.isAdmin, email: user.email }, { mfa: true }) });
  });

  // Who am I, what can I do (used by the admin console to show the right menus).
  app.get("/api/admin/me", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const [u] = await db.select().from(users).where(eq(users.id, req.user!.id));
    const role = (u?.adminRole as AdminRole) || "super";
    const areas = ["users", "vehicles", "trips", "verifications", "user-documents", "support", "claims",
      "payments", "reports", "promo-codes", "service-areas", "config", "audit-log", "sales"];
    res.json({
      id: u.id, email: u.email, name: u.name, role, roleLabel: ADMIN_ROLES[role].label,
      totpEnabled: !!u.totpEnabled,
      mfaRequired: getSettings().requireAdminTwoFactor,
      recoveryCodesLeft: u.totpRecoveryCodes?.length ?? 0,
      can: Object.fromEntries(areas.map((a) => [a, adminCan(role, `/api/admin/${a}`, "GET")])),
      roles: ADMIN_ROLES,
    });
  });

  // Start setup: a new secret to scan. Not active until confirmed with a code.
  app.post("/api/admin/mfa/setup", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const [u] = await db.select().from(users).where(eq(users.id, req.user!.id));
    if (u.totpEnabled) return res.status(409).json({ error: "Two-step login is already on" });
    const secret = base32Encode(crypto.randomBytes(20));
    await db.update(users).set({ totpSecret: encrypt(secret) }).where(eq(users.id, u.id));
    const label = encodeURIComponent(`Rush Admin:${u.email}`);
    res.json({ secret, otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent("Rush Admin")}&algorithm=SHA1&digits=6&period=30` });
  });

  // Finish setup: confirm a code, turn it on, hand out recovery codes once.
  app.post("/api/admin/mfa/enable", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const [u] = await db.select().from(users).where(eq(users.id, req.user!.id));
    if (u.totpEnabled) return res.status(409).json({ error: "Two-step login is already on" });
    if (!u.totpSecret) return res.status(400).json({ error: "Start setup first" });
    if (tooManyAttempts(u.id)) return res.status(429).json({ error: "Too many wrong codes. Wait 10 minutes and try again." });
    if (!verifyTotp(decrypt(u.totpSecret), String(req.body?.code || ""))) {
      recordFailure(u.id);
      return res.status(400).json({ error: "That code isn't right. Check the time on your phone and try the newest code." });
    }
    const codes = newRecoveryCodes();
    await db.update(users).set({ totpEnabled: true, totpRecoveryCodes: codes.hashed }).where(eq(users.id, u.id));
    forgetCachedUser(u.id);
    await audit({ id: u.id, email: u.email }, "security.mfa_enabled", "Turned on two-step login", { type: "user", id: u.id });
    res.json({ recoveryCodes: codes.plain, token: signToken({ id: u.id, isAdmin: true, email: u.email }, { mfa: true }) });
  });

  // Fresh recovery codes (old ones stop working).
  app.post("/api/admin/mfa/recovery-codes", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const [u] = await db.select().from(users).where(eq(users.id, req.user!.id));
    if (!u.totpEnabled || !verifyTotp(decrypt(u.totpSecret!), String(req.body?.code || ""))) {
      return res.status(400).json({ error: "Enter a current code from your authenticator app" });
    }
    const codes = newRecoveryCodes();
    await db.update(users).set({ totpRecoveryCodes: codes.hashed }).where(eq(users.id, u.id));
    await audit({ id: u.id, email: u.email }, "security.recovery_codes", "Generated new recovery codes", { type: "user", id: u.id });
    res.json({ recoveryCodes: codes.plain });
  });

  // A super admin can reset someone's two-step login (lost phone).
  app.post("/api/admin/users/:id/reset-mfa", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const [u] = await db.select().from(users).where(eq(users.id, req.params.id));
    if (!u) return res.status(404).json({ error: "User not found" });
    await db.update(users).set({ totpEnabled: false, totpSecret: null, totpRecoveryCodes: null }).where(eq(users.id, u.id));
    forgetCachedUser(u.id);
    await audit({ id: req.user!.id, email: req.user!.email }, "security.mfa_reset", `Reset two-step login for ${u.email}`, { type: "user", id: u.id });
    res.json({ success: true });
  });

  // Change an admin's role (super admins only, enforced by requireAdmin's rules).
  app.patch("/api/admin/users/:id/role", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const role = String(req.body?.role || "") as AdminRole;
    if (!(role in ADMIN_ROLES)) return res.status(400).json({ error: `role must be one of ${Object.keys(ADMIN_ROLES).join(", ")}` });
    if (req.params.id === req.user!.id && role !== "super") return res.status(400).json({ error: "You can't lower your own role" });
    const [u] = await db.update(users).set({ adminRole: role, isAdmin: true }).where(eq(users.id, req.params.id)).returning();
    if (!u) return res.status(404).json({ error: "User not found" });
    forgetCachedUser(u.id);
    await audit({ id: req.user!.id, email: req.user!.email }, "user.role", `Set ${u.email} to ${ADMIN_ROLES[role].label}`, { type: "user", id: u.id });
    res.json(publicUser(u));
  });

  // Signed-in users can read their own security status.
  app.get("/api/auth/security", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const [u] = await db.select().from(users).where(eq(users.id, req.user!.id));
    res.json({ totpEnabled: !!u?.totpEnabled, isAdmin: !!u?.isAdmin });
  });
}
