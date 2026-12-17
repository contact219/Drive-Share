/**
 * Platform plumbing shared by the admin API:
 *  - ensurePlatformSchema(): creates the service_areas / platform_settings /
 *    audit_logs tables if a deploy forgot `npm run db:push`, and imports the
 *    legacy JSON files (platform-config.json, audit-log.json) once.
 *  - settings: typed, validated platform settings with an in-memory cache so
 *    synchronous callers (email, pricing) can read them cheaply.
 *  - audit(): append a row to the admin audit log.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { sql } from "drizzle-orm";
import { db } from "./db";
import { platformSettings, auditLogs, serviceAreas } from "@shared/schema";
import { runMigrations } from "./migrations";

// ── Settings ──────────────────────────────────────────────────────────────

export interface PlatformSettings {
  renterServiceFeePercent: number;
  hostPlatformFeePercent: number;
  insuranceRatePerDay: number;
  minBookingHours: number;
  maxBookingDays: number;
  requireDocumentsToBook: boolean;
  supportEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  smtpFrom: string;
  /** Admins must use two-step login (authenticator app). */
  requireAdminTwoFactor: boolean;
  /** Hours after a trip ends during which the host can file a damage claim. */
  claimWindowHours: number;
  saleHoldDays: number;
  /** Credit the referrer earns when a friend completes their first trip. */
  referralReferrerCredit: number;
  /** Discount a referred friend gets on their first trip. */
  referralNewUserDiscount: number;
  /** Automated ID checks with Stripe Identity. */
  identityEnabled: boolean;
  stripeSecretKey: string;
  stripeWebhookSecret: string;
}

export const DEFAULT_SETTINGS: PlatformSettings = {
  renterServiceFeePercent: 10,
  hostPlatformFeePercent: 12,
  insuranceRatePerDay: 15,
  minBookingHours: 2,
  maxBookingDays: 30,
  requireDocumentsToBook: false,
  supportEmail: "",
  smtpHost: "",
  smtpPort: 587,
  smtpUser: "",
  smtpPass: "",
  smtpFrom: "",
  requireAdminTwoFactor: true,
  claimWindowHours: 72,
  saleHoldDays: 7,
  referralReferrerCredit: 20,
  referralNewUserDiscount: 15,
  identityEnabled: false,
  stripeSecretKey: "",
  stripeWebhookSecret: "",
};

/** Settings that are never sent back to the browser. A blank value on save keeps the stored one. */
export const SECRET_SETTINGS = ["smtpPass", "stripeSecretKey", "stripeWebhookSecret"] as const;

type Rule = { kind: "number"; min: number; max: number } | { kind: "string"; max: number } | { kind: "boolean" };
const RULES: Record<keyof PlatformSettings, Rule> = {
  renterServiceFeePercent: { kind: "number", min: 0, max: 50 },
  hostPlatformFeePercent: { kind: "number", min: 0, max: 50 },
  insuranceRatePerDay: { kind: "number", min: 0, max: 500 },
  minBookingHours: { kind: "number", min: 1, max: 72 },
  maxBookingDays: { kind: "number", min: 1, max: 365 },
  requireDocumentsToBook: { kind: "boolean" },
  supportEmail: { kind: "string", max: 200 },
  smtpHost: { kind: "string", max: 200 },
  smtpPort: { kind: "number", min: 1, max: 65535 },
  smtpUser: { kind: "string", max: 200 },
  smtpPass: { kind: "string", max: 500 },
  smtpFrom: { kind: "string", max: 200 },
  requireAdminTwoFactor: { kind: "boolean" },
  claimWindowHours: { kind: "number", min: 1, max: 720 },
  saleHoldDays: { kind: "number", min: 1, max: 60 },
  referralReferrerCredit: { kind: "number", min: 0, max: 500 },
  referralNewUserDiscount: { kind: "number", min: 0, max: 500 },
  identityEnabled: { kind: "boolean" },
  stripeSecretKey: { kind: "string", max: 300 },
  stripeWebhookSecret: { kind: "string", max: 300 },
};

let cache: PlatformSettings = { ...DEFAULT_SETTINGS };

/** Validates a partial settings update. Returns the clean values or an error message. */
export function validateSettings(input: Record<string, unknown>): { values: Partial<PlatformSettings> } | { error: string } {
  const values: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(input)) {
    const rule = RULES[key as keyof PlatformSettings];
    if (!rule) continue; // ignore unknown keys
    if (rule.kind === "number") {
      const n = typeof raw === "number" ? raw : Number(raw);
      if (!Number.isFinite(n) || n < rule.min || n > rule.max) {
        return { error: `${key} must be a number between ${rule.min} and ${rule.max}` };
      }
      values[key] = n;
    } else if (rule.kind === "boolean") {
      values[key] = raw === true || raw === "true";
    } else {
      const s = raw == null ? "" : String(raw).trim();
      if (s.length > rule.max) return { error: `${key} is too long` };
      values[key] = s;
    }
  }
  return { values: values as Partial<PlatformSettings> };
}

export async function loadSettings(): Promise<PlatformSettings> {
  const rows = await db.select().from(platformSettings);
  const next: PlatformSettings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (row.key in DEFAULT_SETTINGS) (next as any)[row.key] = row.value;
  }
  cache = next;
  return next;
}

/** Last loaded settings; safe to call synchronously anywhere. */
export function getSettings(): PlatformSettings {
  return cache;
}

export async function saveSettings(values: Partial<PlatformSettings>, updatedBy: string): Promise<PlatformSettings> {
  for (const [key, value] of Object.entries(values)) {
    await db
      .insert(platformSettings)
      .values({ key, value: value as any, updatedBy, updatedAt: new Date() })
      .onConflictDoUpdate({ target: platformSettings.key, set: { value: value as any, updatedBy, updatedAt: new Date() } });
  }
  return loadSettings();
}

/** Settings safe to send to the browser: secrets are replaced by "is it set" flags. */
export function publicSettings(s: PlatformSettings = cache) {
  const { smtpPass, stripeSecretKey, stripeWebhookSecret, ...rest } = s;
  return {
    ...rest,
    smtpPassSet: Boolean(smtpPass),
    stripeSecretKeySet: Boolean(stripeSecretKey),
    stripeWebhookSecretSet: Boolean(stripeWebhookSecret),
  };
}

/** Internal values (keys, generated secrets) kept in platform_settings but never exposed as settings. */
export async function getInternal<T>(key: string): Promise<T | undefined> {
  const rows = await db.execute(sql`SELECT value FROM platform_settings WHERE key = ${"internal:" + key}`);
  return (rows as any).rows?.[0]?.value as T | undefined;
}

export async function setInternal(key: string, value: unknown): Promise<void> {
  await db
    .insert(platformSettings)
    .values({ key: "internal:" + key, value: value as any, updatedBy: "system" })
    .onConflictDoUpdate({ target: platformSettings.key, set: { value: value as any, updatedAt: new Date() } });
}

// ── Audit log ─────────────────────────────────────────────────────────────

export interface AuditActor { id: string; email: string }

export async function audit(
  actor: AuditActor | undefined,
  action: string,
  detail: string,
  entity?: { type: string; id?: string | null },
  metadata?: Record<string, unknown>,
): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorId: actor?.id ?? null,
      actorEmail: actor?.email ?? null,
      action,
      detail,
      entityType: entity?.type ?? null,
      entityId: entity?.id ?? null,
      metadata: metadata ?? null,
    });
  } catch (err) {
    // Auditing must never break the action being audited.
    console.error("Failed to write audit log:", err);
  }
}

// ── Schema bootstrap + legacy import ──────────────────────────────────────

export async function ensurePlatformSchema(): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS service_areas (
      id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
      city text NOT NULL,
      state text NOT NULL,
      state_code varchar(2) NOT NULL,
      is_active boolean NOT NULL DEFAULT true,
      center_lat numeric(10,7),
      center_lng numeric(10,7),
      radius_miles integer DEFAULT 25,
      notes text,
      created_at timestamp DEFAULT now(),
      updated_at timestamp DEFAULT now()
    )`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS platform_settings (
      key text PRIMARY KEY,
      value jsonb,
      updated_by varchar,
      updated_at timestamp DEFAULT now()
    )`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_id varchar,
      actor_email text,
      action text NOT NULL,
      entity_type text,
      entity_id varchar,
      detail text,
      metadata jsonb,
      created_at timestamp DEFAULT now()
    )`);

  await runMigrations();
  await importLegacyFiles();
  await loadSettings();
}

/** One-time import of the old file-backed config/audit data into the database. */
async function importLegacyFiles(): Promise<void> {
  const cwd = process.cwd();
  const configPath = path.join(cwd, "platform-config.json");
  const auditPath = path.join(cwd, "audit-log.json");

  if (fs.existsSync(configPath)) {
    try {
      const legacy = JSON.parse(fs.readFileSync(configPath, "utf8"));
      const { serviceAreas: areas, platformFeePercent, ...rest } = legacy ?? {};

      const existingAreas = await db.select({ id: serviceAreas.id }).from(serviceAreas).limit(1);
      if (Array.isArray(areas) && areas.length && existingAreas.length === 0) {
        for (const a of areas) {
          if (!a?.city || !a?.stateCode) continue;
          await db.insert(serviceAreas).values({
            city: String(a.city),
            state: String(a.state || a.stateCode),
            stateCode: String(a.stateCode).toUpperCase().slice(0, 2),
            isActive: a.active !== false,
            notes: a.note || null,
          });
        }
      }

      const existingSettings = await db.select({ key: platformSettings.key }).from(platformSettings).limit(1);
      if (existingSettings.length === 0) {
        const mapped: Record<string, unknown> = { ...rest };
        if (platformFeePercent != null) mapped.hostPlatformFeePercent = platformFeePercent;
        const result = validateSettings(mapped);
        if ("values" in result) {
          for (const [key, value] of Object.entries(result.values)) {
            await db.insert(platformSettings).values({ key, value: value as any, updatedBy: "legacy-import" }).onConflictDoNothing();
          }
        }
      }
      fs.renameSync(configPath, configPath + ".imported");
      console.log("Imported legacy platform-config.json into the database");
    } catch (err) {
      console.error("Could not import platform-config.json:", err);
    }
  }

  if (fs.existsSync(auditPath)) {
    try {
      const entries = JSON.parse(fs.readFileSync(auditPath, "utf8"));
      if (Array.isArray(entries)) {
        for (const e of entries.slice().reverse()) {
          await db.insert(auditLogs).values({
            actorId: e.adminId ?? null,
            actorEmail: e.adminEmail ?? null,
            action: String(e.action ?? "unknown"),
            detail: e.detail ?? null,
            createdAt: e.ts ? new Date(e.ts) : new Date(),
          });
        }
      }
      fs.renameSync(auditPath, auditPath + ".imported");
      console.log("Imported legacy audit-log.json into the database");
    } catch (err) {
      console.error("Could not import audit-log.json:", err);
    }
  }
}

