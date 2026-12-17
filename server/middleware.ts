import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { users } from "@shared/schema";
import { getSettings } from "./platform";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.warn("WARNING: JWT_SECRET env var not set — using insecure fallback. Set JWT_SECRET in production.");
}
export const SECRET = JWT_SECRET || "insecure-dev-secret-change-me";

export interface TokenPayload {
  id: string;
  isAdmin: boolean;
  email: string;
  /** Set once the user passed two-step login in this session. */
  mfa?: boolean;
  /** "mfa" marks the short-lived token issued between password and code. */
  purpose?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload & { adminRole?: AdminRole };
}

export function verifyToken(token: string): TokenPayload {
  const payload = jwt.verify(token, SECRET) as TokenPayload;
  if (payload.purpose) throw new Error("Not a session token");
  return payload;
}

export function signToken(payload: { id: string; isAdmin: boolean; email: string }, opts: { mfa?: boolean } = {}): string {
  return jwt.sign({ id: payload.id, isAdmin: payload.isAdmin, email: payload.email, mfa: !!opts.mfa }, SECRET, { expiresIn: "30d" });
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required" });
  }
  try {
    req.user = verifyToken(authHeader.slice(7));
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

// ── Admin roles ────────────────────────────────────────────────────────────

export type AdminRole = "super" | "operations" | "support" | "finance";
export const ADMIN_ROLES: Record<AdminRole, { label: string; description: string }> = {
  super: { label: "Super admin", description: "Everything, including settings, admin accounts and the audit log" },
  operations: { label: "Operations", description: "Vehicles, listing reviews, documents, service areas, trips, claims and car sales" },
  support: { label: "Support", description: "Users, trips, support messages and damage claims" },
  finance: { label: "Finance", description: "Payments, refunds, payouts, reports, promo codes and credits" },
};

type Perm = AdminRole | "any";
const ANY_READ: Perm[] = ["operations", "support", "finance"];
// First match wins. Super admins can do everything.
const RULES: { re: RegExp; read: Perm[]; write: Perm[] }[] = [
  { re: /^\/api\/admin\/(overview|stats|analytics|me|mfa|push)(\/|$)/, read: ["any"], write: ["any"] },
  { re: /^\/api\/admin\/users\/[^/]+\/credits/, read: ["finance", "support"], write: ["finance", "support"] },
  { re: /^\/api\/admin\/users(\/|$)/, read: ANY_READ, write: [] },
  { re: /^\/api\/admin\/(vehicles|verifications|user-documents|service-areas|upload-image|calendar|insurance|identity)(\/|$)/, read: ["operations", "support"], write: ["operations"] },
  { re: /^\/api\/admin\/trips(\/|$)/, read: ANY_READ, write: ["operations", "support"] },
  { re: /^\/api\/admin\/claims(\/|$)/, read: ANY_READ, write: ["operations", "support"] },
  { re: /^\/api\/admin\/support(\/|$)/, read: ["support", "operations"], write: ["support", "operations"] },
  { re: /^\/api\/admin\/(payments|payouts|reports|promo-codes)(\/|$)/, read: ["finance"], write: ["finance"] },
  // Car sales: operations runs inventory and leads; support sees leads; finance sees the numbers.
  { re: /^\/api\/admin\/sales\/deposits(\/|$)/, read: ["operations", "finance"], write: ["operations", "finance"] },
  { re: /^\/api\/admin\/sales\/leads(\/|$)/, read: ANY_READ, write: ["operations", "support"] },
  { re: /^\/api\/admin\/sales(\/|$)/, read: ANY_READ, write: ["operations"] },
];

export function adminCan(role: AdminRole | undefined | null, path: string, method: string): boolean {
  const r = (role || "super") as AdminRole;
  if (r === "super") return true;
  const rule = RULES.find((x) => x.re.test(path));
  if (!rule) return false; // config, audit log, roles, resets: super only
  const perms = method === "GET" ? rule.read : rule.write;
  return perms.includes("any") || perms.includes(r);
}

/** Paths an admin may use before finishing two-step setup. */
const MFA_SETUP_PATHS = /^\/api\/admin\/(me|mfa)(\/|$)/;

const userCache = new Map<string, { at: number; isAdmin: boolean; role: AdminRole | null; totpEnabled: boolean }>();
export function forgetCachedUser(id: string) { userCache.delete(id); }

async function loadAdmin(id: string) {
  const hit = userCache.get(id);
  if (hit && Date.now() - hit.at < 10_000) return hit;
  const [u] = await db
    .select({ isAdmin: users.isAdmin, role: users.adminRole, totpEnabled: users.totpEnabled })
    .from(users)
    .where(eq(users.id, id));
  const val = { at: Date.now(), isAdmin: !!u?.isAdmin, role: (u?.role as AdminRole) ?? null, totpEnabled: !!u?.totpEnabled };
  userCache.set(id, val);
  return val;
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, async () => {
    try {
      const me = await loadAdmin(req.user!.id);
      if (!me.isAdmin) return res.status(403).json({ error: "Admin access required" });
      req.user!.isAdmin = true;
      req.user!.adminRole = me.role ?? "super";
      const path = req.originalUrl.split("?")[0];

      if (me.totpEnabled && !req.user!.mfa) {
        return res.status(401).json({ error: "Sign in again with your authenticator code", code: "mfa_required" });
      }
      if (!me.totpEnabled && getSettings().requireAdminTwoFactor && !MFA_SETUP_PATHS.test(path)) {
        return res.status(403).json({ error: "Set up two-step login to use the admin console", code: "mfa_setup_required" });
      }
      if (!adminCan(me.role, path, req.method)) {
        return res.status(403).json({ error: `Your role (${ADMIN_ROLES[me.role ?? "super"].label}) can't do this`, code: "role_forbidden" });
      }
      next();
    } catch (err) {
      console.error("Admin check failed:", err);
      res.status(500).json({ error: "Could not check your access" });
    }
  });
}

/**
 * For routes shared by users and admins (e.g. viewing an ID document): true only for an admin
 * who has passed two-step login (when required) and whose role covers `area`.
 */
export async function isActiveAdmin(req: AuthenticatedRequest, area: string): Promise<boolean> {
  if (!req.user) return false;
  const me = await loadAdmin(req.user.id);
  if (!me.isAdmin) return false;
  if (me.totpEnabled && !req.user.mfa) return false;
  if (!me.totpEnabled && getSettings().requireAdminTwoFactor) return false;
  return adminCan(me.role, `/api/admin/${area}`, "GET");
}
