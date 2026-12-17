/**
 * Idempotent schema changes, run on every start (before the app serves requests).
 * Production has no migration runner, so every statement here must be safe to repeat.
 */
import { sql } from "drizzle-orm";
import { db } from "./db";

async function once(flag: string, run: () => Promise<void>) {
  const rows = await db.execute(sql`SELECT 1 FROM platform_settings WHERE key = ${"migration:" + flag}`);
  if ((rows as any).rows?.length) return;
  await run();
  await db.execute(sql`INSERT INTO platform_settings (key, value, updated_by) VALUES (${"migration:" + flag}, 'true'::jsonb, 'migration') ON CONFLICT (key) DO NOTHING`);
  console.log(`Migration applied: ${flag}`);
}

export async function runMigrations(): Promise<void> {
  // ── New columns ──────────────────────────────────────────────────────────
  const columns = [
    sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_role text`,
    sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret text`,
    sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled boolean DEFAULT false`,
    sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_recovery_codes jsonb`,
    sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_code text`,
    sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS referred_by varchar`,
    sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS identity_status text DEFAULT 'none'`,
    sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS identity_session_id text`,
    sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS identity_verified_at timestamp`,
    sql`CREATE UNIQUE INDEX IF NOT EXISTS users_referral_code_unique ON users (referral_code)`,
    sql`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS price_per_day numeric(10,2)`,
    sql`ALTER TABLE payments ADD COLUMN IF NOT EXISTS paypal_capture_id text`,
    sql`ALTER TABLE trips ADD COLUMN IF NOT EXISTS credit_applied numeric(10,2)`,
    sql`ALTER TABLE trips ADD COLUMN IF NOT EXISTS checked_in_at timestamp`,
    sql`ALTER TABLE trips ADD COLUMN IF NOT EXISTS checked_out_at timestamp`,
    sql`ALTER TABLE trips ADD COLUMN IF NOT EXISTS reminder_sent_at timestamp`,
    sql`ALTER TABLE user_documents ADD COLUMN IF NOT EXISTS expiry_reminder_30_at timestamp`,
    sql`ALTER TABLE user_documents ADD COLUMN IF NOT EXISTS expiry_reminder_7_at timestamp`,
    sql`ALTER TABLE user_documents ADD COLUMN IF NOT EXISTS expired_notice_at timestamp`,
  ];
  for (const q of columns) await db.execute(q);

  // ── New tables ───────────────────────────────────────────────────────────
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      endpoint text NOT NULL UNIQUE,
      p256dh text NOT NULL,
      auth text NOT NULL,
      user_agent text,
      created_at timestamp DEFAULT now()
    )`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS trip_inspections (
      id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
      trip_id varchar NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      phase text NOT NULL,
      submitted_by varchar NOT NULL REFERENCES users(id),
      submitter_role text NOT NULL,
      photos jsonb NOT NULL DEFAULT '[]'::jsonb,
      odometer integer,
      fuel_level integer,
      notes text,
      created_at timestamp DEFAULT now()
    )`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS damage_claims (
      id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
      trip_id varchar NOT NULL REFERENCES trips(id),
      vehicle_id varchar NOT NULL REFERENCES vehicles(id),
      filed_by varchar NOT NULL REFERENCES users(id),
      against_user_id varchar REFERENCES users(id),
      category text NOT NULL DEFAULT 'damage',
      description text NOT NULL,
      amount_requested numeric(10,2) NOT NULL,
      amount_approved numeric(10,2),
      photos jsonb NOT NULL DEFAULT '[]'::jsonb,
      status text NOT NULL DEFAULT 'open',
      events jsonb NOT NULL DEFAULT '[]'::jsonb,
      reviewed_by varchar,
      resolved_at timestamp,
      created_at timestamp DEFAULT now(),
      updated_at timestamp DEFAULT now()
    )`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS promo_codes (
      id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
      code text NOT NULL UNIQUE,
      description text,
      discount_type text NOT NULL,
      amount numeric(10,2) NOT NULL,
      max_discount numeric(10,2),
      min_trip_total numeric(10,2),
      starts_at timestamp,
      ends_at timestamp,
      max_redemptions integer,
      per_user_limit integer DEFAULT 1,
      first_trip_only boolean DEFAULT false,
      is_active boolean NOT NULL DEFAULT true,
      created_by varchar,
      created_at timestamp DEFAULT now(),
      updated_at timestamp DEFAULT now()
    )`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS user_credits (
      id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount numeric(10,2) NOT NULL,
      reason text NOT NULL,
      trip_id varchar,
      note text,
      created_by varchar,
      created_at timestamp DEFAULT now()
    )`);

  // ── Car sales ────────────────────────────────────────────────────────────
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS sale_vehicles (
      id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
      year integer NOT NULL,
      make text NOT NULL,
      model text NOT NULL,
      trim text, vin text, mileage integer, body_type text, fuel_type text, transmission text, drivetrain text,
      exterior_color text, interior_color text,
      title_status text NOT NULL DEFAULT 'clean',
      description text, condition_notes text,
      features jsonb DEFAULT '[]'::jsonb,
      images jsonb DEFAULT '[]'::jsonb,
      location text,
      asking_price numeric(10,2) NOT NULL,
      deposit_amount numeric(10,2) NOT NULL DEFAULT 500,
      status text NOT NULL DEFAULT 'draft',
      hold_until timestamp,
      auction_house text, lot_number text, purchase_date timestamp,
      purchase_price numeric(10,2), buyer_fees numeric(10,2), transport_cost numeric(10,2),
      recon_costs jsonb DEFAULT '[]'::jsonb,
      sold_price numeric(10,2), sold_at timestamp, buyer_name text, buyer_email text,
      created_by varchar,
      created_at timestamp DEFAULT now(),
      updated_at timestamp DEFAULT now()
    )`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS sale_leads (
      id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
      sale_vehicle_id varchar NOT NULL REFERENCES sale_vehicles(id) ON DELETE CASCADE,
      user_id varchar REFERENCES users(id) ON DELETE SET NULL,
      type text NOT NULL,
      name text NOT NULL, email text NOT NULL, phone text, message text,
      preferred_date timestamp,
      status text NOT NULL DEFAULT 'new',
      notes text,
      created_at timestamp DEFAULT now(),
      updated_at timestamp DEFAULT now()
    )`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS sale_deposits (
      id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
      sale_vehicle_id varchar NOT NULL REFERENCES sale_vehicles(id),
      lead_id varchar REFERENCES sale_leads(id) ON DELETE SET NULL,
      user_id varchar REFERENCES users(id) ON DELETE SET NULL,
      amount numeric(10,2) NOT NULL,
      paypal_order_id text, paypal_capture_id text,
      status text NOT NULL DEFAULT 'pending',
      refunded_at timestamp,
      created_at timestamp DEFAULT now(),
      updated_at timestamp DEFAULT now()
    )`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS sale_vehicles_status_idx ON sale_vehicles (status)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS sale_leads_vehicle_idx ON sale_leads (sale_vehicle_id)`);

  // ── Data migrations ──────────────────────────────────────────────────────
  // Existing admins keep full access.
  await db.execute(sql`UPDATE users SET admin_role = 'super' WHERE is_admin = true AND admin_role IS NULL`);

  // The single stored price was always charged per day. Keep that as the daily
  // rate and start the hourly rate at 1/8 of it (hosts can change both).
  await once("pricing_v2_hourly_daily", async () => {
    await db.execute(sql`
      UPDATE vehicles
      SET price_per_day = price_per_hour,
          price_per_hour = ROUND(price_per_hour / 8.0, 2)
      WHERE price_per_day IS NULL`);
  });
}
