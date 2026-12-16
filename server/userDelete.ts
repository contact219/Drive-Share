import fs from "fs";
import path from "path";
import { sql } from "drizzle-orm";
import { db } from "./db";

/**
 * Deleting a user together with everything linked to them, for clearing out
 * sample or test accounts. Every link to `users` in the database blocks a
 * plain delete, so this removes the records in dependency order inside one
 * transaction: all of it goes, or nothing does.
 *
 * Covered: trips they booked; if they host, their listings plus every trip,
 * review, favourite and conversation on those cars; payments and payouts on
 * those trips; claims, messages, documents, insurance, push tokens. Admin
 * review stamps they left on other people's records are cleared, not deleted.
 *
 * Refused when any affected payment was captured through PayPal: that is real
 * money and its record must be kept.
 */

type Ids = string[];

/** An id list as one Postgres text[] (Drizzle would otherwise expand a JS array into separate values). Ids are UUIDs, so no commas. */
const list = (ids: Ids) => sql`string_to_array(${ids.join(",")}, ',')`;

export interface DeletePreview {
  trips: number;          // trips booked by the user plus trips on their cars
  tripsOnTheirCars: number;
  listings: number;
  payments: number;
  paypalPayments: number; // captured via PayPal: blocks deletion
  claims: number;
  conversations: number;
  reviews: number;
  documents: number;
  favorites: number;
  hostProfile: boolean;
  other: number;          // insurance, push tokens, reset links, review stamps, inspections
  hasRecords: boolean;
}

async function rows<T = Record<string, unknown>>(q: ReturnType<typeof sql>, exec: { execute: typeof db.execute } = db): Promise<T[]> {
  const r: any = await exec.execute(q);
  return (r.rows ?? r) as T[];
}

async function idsOf(q: ReturnType<typeof sql>, exec: { execute: typeof db.execute } = db): Promise<Ids> {
  return (await rows<{ id: string }>(q, exec)).map((r) => String(r.id));
}

/** The ids of everything linked to the user, collected before anything is deleted. */
async function collect(userId: string, exec: { execute: typeof db.execute } = db) {
  const owners = await idsOf(sql`select id from owner_profiles where user_id = ${userId}`, exec);
  const vehicles = owners.length
    ? await idsOf(sql`select vehicle_id as id from owner_vehicles where owner_id = any(${list(owners)})`, exec)
    : [];
  const trips = await idsOf(sql`select id from trips where user_id = ${userId} or vehicle_id = any(${list(vehicles)})`, exec);
  const ownTrips = await idsOf(sql`select id from trips where user_id = ${userId}`, exec);
  const payments = await idsOf(sql`select id from payments where trip_id = any(${list(trips)}) or user_id = ${userId}`, exec);
  const conversations = await idsOf(sql`
    select id from conversations
    where trip_id = any(${list(trips)}) or participant1_id = ${userId} or participant2_id = ${userId} or vehicle_id = any(${list(vehicles)})`, exec);
  return { owners, vehicles, trips, ownTrips, payments, conversations };
}

async function count(q: ReturnType<typeof sql>, exec: { execute: typeof db.execute } = db): Promise<number> {
  const [r] = await rows<{ n: string | number }>(q, exec);
  return Number(r?.n ?? 0);
}

export async function previewUserDelete(userId: string): Promise<DeletePreview> {
  const c = await collect(userId);
  const paypalPayments = await count(sql`select count(*) as n from payments where id = any(${list(c.payments)}) and paypal_capture_id is not null`);
  const claims = await count(sql`
    select count(*) as n from damage_claims
    where trip_id = any(${list(c.trips)}) or filed_by = ${userId} or against_user_id = ${userId} or vehicle_id = any(${list(c.vehicles)})`);
  const reviews = await count(sql`select count(*) as n from reviews where trip_id = any(${list(c.trips)}) or user_id = ${userId} or vehicle_id = any(${list(c.vehicles)})`);
  const documents = await count(sql`select count(*) as n from user_documents where user_id = ${userId}`);
  const favorites = await count(sql`select count(*) as n from favorites where user_id = ${userId}`);
  const other = await count(sql`
    select (select count(*) from insurance_policies where user_id = ${userId})
         + (select count(*) from push_tokens where user_id = ${userId})
         + (select count(*) from password_reset_tokens where user_id = ${userId})
         + (select count(*) from vehicle_verifications where reviewer_id = ${userId})
         + (select count(*) from user_documents where reviewer_id = ${userId})
         + (select count(*) from trip_inspections where submitted_by = ${userId}) as n`);
  const preview: DeletePreview = {
    trips: c.trips.length,
    tripsOnTheirCars: c.trips.length - c.ownTrips.length,
    listings: c.vehicles.length,
    payments: c.payments.length,
    paypalPayments,
    claims,
    conversations: c.conversations.length,
    reviews,
    documents,
    favorites,
    hostProfile: c.owners.length > 0,
    other,
    hasRecords: false,
  };
  preview.hasRecords = c.owners.length + c.trips.length + c.payments.length + c.conversations.length
    + claims + reviews + documents + favorites + other > 0;
  return preview;
}

export class PaidTripsError extends Error {
  constructor(public paypalPayments: number) {
    super("This user has trips paid through PayPal, so their records are kept for accounting.");
  }
}

/** Deletes the user and everything linked to them, in one transaction. Returns what was removed. */
export async function deleteUserWithRecords(userId: string): Promise<{ trips: number; listings: number }> {
  const removedTrips: Ids = [];
  const result = await db.transaction(async (tx) => {
    const c = await collect(userId, tx);
    const paid = await count(sql`select count(*) as n from payments where id = any(${list(c.payments)}) and paypal_capture_id is not null`, tx);
    if (paid > 0) throw new PaidTripsError(paid);
    const { owners, vehicles, trips, payments, conversations } = c;

    await tx.execute(sql`delete from damage_claims
      where trip_id = any(${list(trips)}) or filed_by = ${userId} or against_user_id = ${userId} or vehicle_id = any(${list(vehicles)})`);
    await tx.execute(sql`delete from messages where conversation_id = any(${list(conversations)}) or sender_id = ${userId}`);
    await tx.execute(sql`delete from conversations where id = any(${list(conversations)})`);
    await tx.execute(sql`delete from reviews where trip_id = any(${list(trips)}) or user_id = ${userId} or vehicle_id = any(${list(vehicles)})`);
    await tx.execute(sql`delete from payouts where payment_id = any(${list(payments)}) or owner_id = any(${list(owners)})`);
    await tx.execute(sql`delete from payments where id = any(${list(payments)})`);
    await tx.execute(sql`delete from trip_inspections where trip_id = any(${list(trips)}) or submitted_by = ${userId}`);
    await tx.execute(sql`delete from trips where id = any(${list(trips)})`);

    await tx.execute(sql`delete from favorites where user_id = ${userId} or vehicle_id = any(${list(vehicles)})`);
    await tx.execute(sql`delete from availability_slots where vehicle_id = any(${list(vehicles)})`);
    await tx.execute(sql`delete from vehicle_verifications where owner_id = any(${list(owners)}) or vehicle_id = any(${list(vehicles)})`);
    await tx.execute(sql`update vehicle_verifications set reviewer_id = null where reviewer_id = ${userId}`);
    await tx.execute(sql`delete from insurance_policies where user_id = ${userId} or owner_id = any(${list(owners)})`);
    await tx.execute(sql`delete from owner_vehicles where owner_id = any(${list(owners)}) or vehicle_id = any(${list(vehicles)})`);
    await tx.execute(sql`delete from vehicles where id = any(${list(vehicles)})`);
    await tx.execute(sql`delete from owner_profiles where id = any(${list(owners)})`);

    await tx.execute(sql`delete from user_documents where user_id = ${userId}`);
    await tx.execute(sql`update user_documents set reviewer_id = null where reviewer_id = ${userId}`);
    await tx.execute(sql`delete from password_reset_tokens where user_id = ${userId}`);
    await tx.execute(sql`delete from push_tokens where user_id = ${userId}`);
    await tx.execute(sql`update users set referred_by = null where referred_by = ${userId}`);
    // notifications, push_subscriptions and user_credits go with the user (ON DELETE CASCADE).
    await tx.execute(sql`delete from users where id = ${userId}`);

    removedTrips.push(...trips);
    return { trips: trips.length, listings: vehicles.length };
  });

  // Trip photos live on disk; remove them once the database side is committed.
  const root = path.resolve(process.cwd(), "uploads", "inspections");
  for (const id of removedTrips) {
    const dir = path.resolve(root, id);
    if (path.dirname(dir) !== root) continue;
    fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
  return result;
}
