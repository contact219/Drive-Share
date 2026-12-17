/**
 * Background jobs, run inside the API process (it's a single instance under pm2).
 *  - every 5 minutes: expire unpaid bookings, send pickup reminders, end expired car-sale holds
 *  - every hour: document expiry reminders (30 and 7 days), and when a host's
 *    registration/insurance/ownership papers expire, pause their listings
 */
import { and, eq, gt, inArray, isNotNull, isNull, lte } from "drizzle-orm";
import { db } from "./db";
import { ownerProfiles, ownerVehicles, trips, userDocuments, vehicles } from "@shared/schema";
import { expireUnpaidTrips, getVehicleHost } from "./trips";
import { notify, notifyAdmins } from "./notify";
import { audit } from "./platform";
import { DOCUMENT_TYPES } from "./admin";
import { releaseExpiredHolds } from "./sales";

const DAY = 86_400_000;
const HOST_DOCS = ["vehicle_registration", "insurance_card", "proof_of_ownership"];

async function pickupReminders() {
  const soon = new Date(Date.now() + DAY);
  const due = await db.select().from(trips).where(and(
    inArray(trips.status, ["upcoming", "confirmed"]), isNull(trips.reminderSentAt),
    lte(trips.startDate, soon), gt(trips.startDate, new Date()),
  ));
  for (const t of due) {
    await db.update(trips).set({ reminderSentAt: new Date() }).where(eq(trips.id, t.id));
    const [v] = await db.select({ name: vehicles.name, address: vehicles.locationAddress }).from(vehicles).where(eq(vehicles.id, t.vehicleId));
    const when = t.startDate.toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" });
    await notify(t.userId, {
      type: "trip_reminder", title: "Your trip is coming up",
      body: `Pick up the ${v?.name ?? "car"} ${when} at ${v?.address ?? "the pickup spot"}. Take check-in photos before you drive off.`,
      link: `/trips/${t.id}/handover`, email: true,
    });
    const host = await getVehicleHost(t.vehicleId);
    if (host) {
      await notify(host.user.id, {
        type: "trip_reminder", title: "Handover coming up",
        body: `A renter picks up your ${v?.name ?? "car"} ${when}.`, link: `/trips/${t.id}/handover`,
      });
    }
  }
}

async function documentExpiry() {
  const now = Date.now();
  const docs = await db.select().from(userDocuments).where(and(eq(userDocuments.verificationStatus, "approved"), isNotNull(userDocuments.expiryDate)));
  for (const d of docs) {
    const exp = d.expiryDate!.getTime();
    const label = DOCUMENT_TYPES[d.documentType] ?? "document";
    const dateStr = d.expiryDate!.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

    if (exp <= now) {
      if (d.expiredNoticeAt) continue;
      await db.update(userDocuments).set({ expiredNoticeAt: new Date() }).where(eq(userDocuments.id, d.id));
      const paused = HOST_DOCS.includes(d.documentType) ? await pauseHostListings(d.userId, label) : 0;
      await notify(d.userId, {
        type: "document_expired", title: `Your ${label.toLowerCase()} has expired`,
        body: paused
          ? `It expired on ${dateStr}, so we've paused ${paused} listing${paused === 1 ? "" : "s"}. Upload a current one to go live again.`
          : `It expired on ${dateStr}. Upload a current one in your profile to keep booking.`,
        link: "/profile", email: true,
      });
      if (paused) {
        await notifyAdmins("operations", { type: "document_expired", title: "Listings paused", body: `${paused} listing${paused === 1 ? "" : "s"} paused: a host's ${label.toLowerCase()} expired.`, link: "/admin/documents" });
      }
    } else if (exp - now <= 7 * DAY) {
      if (d.expiryReminder7At) continue;
      await db.update(userDocuments).set({ expiryReminder7At: new Date(), expiryReminder30At: d.expiryReminder30At ?? new Date() }).where(eq(userDocuments.id, d.id));
      await notify(d.userId, { type: "document_expiring", title: `Your ${label.toLowerCase()} expires in a week`, body: `It expires on ${dateStr}. Upload the new one now to avoid interruptions.`, link: "/profile", email: true });
    } else if (exp - now <= 30 * DAY) {
      if (d.expiryReminder30At) continue;
      await db.update(userDocuments).set({ expiryReminder30At: new Date() }).where(eq(userDocuments.id, d.id));
      await notify(d.userId, { type: "document_expiring", title: `Your ${label.toLowerCase()} expires soon`, body: `It expires on ${dateStr}. You can upload the renewed one from your profile any time.`, link: "/profile", email: true });
    }
  }
}

/** Hides every live listing of a host whose vehicle papers expired. Returns how many were paused. */
async function pauseHostListings(userId: string, label: string): Promise<number> {
  const [profile] = await db.select({ id: ownerProfiles.id }).from(ownerProfiles).where(eq(ownerProfiles.userId, userId));
  if (!profile) return 0;
  const live = await db.select().from(ownerVehicles).where(and(eq(ownerVehicles.ownerId, profile.id), eq(ownerVehicles.listingStatus, "active")));
  for (const l of live) {
    await db.update(ownerVehicles).set({ listingStatus: "paused", updatedAt: new Date() }).where(eq(ownerVehicles.id, l.id));
    await db.update(vehicles).set({ isAvailable: false, updatedAt: new Date() }).where(eq(vehicles.id, l.vehicleId));
  }
  if (live.length) await audit(undefined, "vehicle.auto_paused", `Paused ${live.length} listing(s) because the host's ${label.toLowerCase()} expired`, { type: "user", id: userId });
  return live.length;
}

let started = false;
export function startJobs() {
  if (started || process.env.DISABLE_JOBS === "true") return;
  started = true;
  const safe = (name: string, fn: () => Promise<unknown>) => () => fn().catch((e) => console.error(`Job ${name} failed:`, e));
  const quick = safe("quick", async () => { await expireUnpaidTrips(); await pickupReminders(); await releaseExpiredHolds(); });
  const hourly = safe("documents", documentExpiry);
  setTimeout(quick, 15_000);
  setTimeout(hourly, 60_000);
  setInterval(quick, 5 * 60_000);
  setInterval(hourly, 60 * 60_000);
}
