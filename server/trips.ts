/**
 * Booking lifecycle shared by the renter, host and admin routes.
 *
 *   awaiting_payment → (paid) → pending ─(host accepts)→ upcoming ─(check-in)→ active ─(check-out)→ completed
 *                               │                         │
 *                               └→ declined                └→ cancelled   (paid trips are refunded automatically)
 *   awaiting_payment that is never paid → expired (after 30 minutes)
 *
 * Cars set to instant book skip "pending" and go straight to "upcoming".
 */
import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "./db";
import { ownerProfiles, ownerVehicles, payments, trips, userCredits, users, type Trip } from "@shared/schema";
import { storage } from "./storage";
import { notify, notifyAdmins } from "./notify";
import { refundPayPalCapture } from "./paypalClient";
import { audit, getSettings } from "./platform";
import { hostPayoutFor } from "./pricing";
import { sendBookingConfirmationEmail, sendNewBookingNotificationToOwner, sendTripCompletedEmail } from "./email";

export const TRIP_STATUS_LABEL: Record<string, string> = {
  awaiting_payment: "Awaiting payment",
  pending: "Waiting for host",
  upcoming: "Confirmed",
  confirmed: "Confirmed",
  active: "On trip",
  completed: "Completed",
  cancelled: "Cancelled",
  declined: "Declined",
  expired: "Expired",
};

export async function getVehicleHost(vehicleId: string) {
  const [row] = await db
    .select({ user: users, ownerVehicle: ownerVehicles })
    .from(ownerVehicles)
    .innerJoin(ownerProfiles, eq(ownerProfiles.id, ownerVehicles.ownerId))
    .innerJoin(users, eq(users.id, ownerProfiles.userId))
    .where(eq(ownerVehicles.vehicleId, vehicleId));
  return row ?? null;
}

export type TripRole = "renter" | "host" | "admin" | null;

export async function tripRole(trip: Trip, user: { id: string; isAdmin: boolean }): Promise<TripRole> {
  if (trip.userId === user.id) return "renter";
  const host = await getVehicleHost(trip.vehicleId);
  if (host?.user.id === user.id) return "host";
  if (user.isAdmin) return "admin";
  return null;
}

/** Called once PayPal confirms payment (or when credit covers the whole trip). */
export async function markTripPaid(tripId: string): Promise<Trip | undefined> {
  const trip = await storage.getTrip(tripId);
  if (!trip || trip.status !== "awaiting_payment") return trip;
  const host = await getVehicleHost(trip.vehicleId);
  const instant = Boolean(host?.ownerVehicle.instantBook);
  const updated = await storage.updateTrip(tripId, { status: instant ? "upcoming" : "pending" });
  const vehicle = await storage.getVehicle(trip.vehicleId);
  const renter = await storage.getUser(trip.userId);
  const vName = vehicle?.name || "your car";

  if (renter) {
    await notify(renter.id, instant
      ? { type: "booking_accepted", title: "Trip confirmed", body: `Your trip in the ${vName} is confirmed.`, link: "/trips" }
      : { type: "booking_requested", title: "Request sent", body: `We've sent your request for the ${vName} to the host. You'll hear back soon.`, link: "/trips" });
    if (instant && renter.email) {
      sendBookingConfirmationEmail(renter.email, renter.name, vName, trip.startDate.toISOString(), trip.endDate.toISOString(), Number(trip.totalCost)).catch(() => {});
    }
  }
  if (host) {
    await notify(host.user.id, {
      type: "booking_request",
      title: instant ? "New booking" : "New booking request",
      body: `${renter?.name || "A renter"} ${instant ? "booked" : "wants to book"} your ${vName}.`,
      link: "/host/bookings",
    });
    if (host.user.email) {
      sendNewBookingNotificationToOwner(host.user.email, host.user.name, vName, renter?.name || "A renter",
        trip.startDate.toISOString(), trip.endDate.toISOString(), hostPayoutFor(trip)).catch(() => {});
    }
  }
  return updated;
}

/** Refunds whatever the renter paid for a trip: the PayPal payment and any account credit used. */
export async function refundTrip(trip: Trip, actor?: { id: string; email: string }, reason = "Trip cancelled"): Promise<{ refunded: boolean; error?: string }> {
  let error: string | undefined;
  let refunded = false;

  const paid = await db.select().from(payments).where(and(eq(payments.tripId, trip.id), eq(payments.status, "completed")));
  for (const p of paid) {
    try {
      if (p.paypalCaptureId) await refundPayPalCapture(p.paypalCaptureId);
      await storage.updatePayment(p.id, { status: "refunded" });
      refunded = true;
      await audit(actor, "payment.refunded", `${reason}: refunded $${p.amount} for trip ${trip.id}`, { type: "payment", id: p.id });
    } catch (err: any) {
      error = err?.message || "PayPal refund failed";
      await notifyAdmins("finance", {
        type: "refund_failed", title: "Refund needs attention",
        body: `Automatic refund of $${p.amount} for a cancelled trip failed. Refund it from Payments.`, link: "/admin/payments", email: true,
      });
    }
  }

  const credit = Number(trip.creditApplied ?? 0);
  if (credit > 0) {
    const [already] = await db.select({ id: userCredits.id }).from(userCredits)
      .where(and(eq(userCredits.tripId, trip.id), eq(userCredits.reason, "trip_refund")));
    if (!already) {
      await db.insert(userCredits).values({ userId: trip.userId, amount: credit.toFixed(2), reason: "trip_refund", tripId: trip.id, note: reason });
      refunded = true;
    }
  }
  return { refunded, error };
}

/** Rewards the person who referred this renter, the first time the renter completes a trip. */
async function rewardReferrer(renterId: string) {
  const amount = getSettings().referralReferrerCredit;
  if (!amount) return;
  const [renter] = await db.select().from(users).where(eq(users.id, renterId));
  if (!renter?.referredBy) return;
  const [already] = await db.select({ id: userCredits.id }).from(userCredits)
    .where(and(eq(userCredits.userId, renter.referredBy), eq(userCredits.reason, "referral_reward"), eq(userCredits.note, renterId)));
  if (already) return;
  await db.insert(userCredits).values({ userId: renter.referredBy, amount: amount.toFixed(2), reason: "referral_reward", note: renterId });
  await notify(renter.referredBy, {
    type: "referral_reward", title: `You earned $${amount.toFixed(0)} in Rush credit`,
    body: `${renter.name} finished their first trip. Your credit is applied at checkout.`, link: "/profile", email: true,
  });
}

const ALLOWED: Record<Exclude<TripRole, null>, Record<string, string[]>> = {
  renter: { awaiting_payment: ["cancelled"], pending: ["cancelled"], upcoming: ["cancelled"], confirmed: ["cancelled"] },
  host: { pending: ["upcoming", "declined"], upcoming: ["cancelled"], confirmed: ["cancelled"], active: ["completed"] },
  admin: {
    awaiting_payment: ["cancelled", "expired"], pending: ["upcoming", "declined", "cancelled"],
    upcoming: ["active", "cancelled", "completed"], confirmed: ["active", "cancelled", "completed"],
    active: ["completed", "cancelled"],
  },
};

export class TripChangeError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

/** Applies a status change requested by a renter, host or admin, with refunds and notifications. */
export async function changeTripStatus(
  trip: Trip, next: string, role: Exclude<TripRole, null>, actor: { id: string; email: string; name?: string },
  opts: { system?: boolean } = {},
): Promise<Trip> {
  if (next === "accepted") next = "upcoming";
  const allowed = ALLOWED[role][trip.status] ?? [];
  if (!opts.system && !allowed.includes(next)) {
    throw new TripChangeError(`A ${TRIP_STATUS_LABEL[trip.status]?.toLowerCase() || trip.status} trip can't be changed to ${TRIP_STATUS_LABEL[next]?.toLowerCase() || next}`, 409);
  }
  if (!opts.system && role !== "admin" && next === "cancelled" && trip.startDate.getTime() <= Date.now()) {
    throw new TripChangeError("This trip has already started. Contact support to change it.", 409);
  }

  const patch: Partial<Trip> = { status: next };
  if (next === "active") patch.checkedInAt = new Date();
  if (next === "completed") patch.checkedOutAt = new Date();
  const updated = (await storage.updateTrip(trip.id, patch as any))!;

  const vehicle = await storage.getVehicle(trip.vehicleId);
  const vName = vehicle?.name || "the car";
  const host = await getVehicleHost(trip.vehicleId);
  const renter = await storage.getUser(trip.userId);

  if (next === "cancelled" || next === "declined") {
    const r = await refundTrip(trip, actor, next === "declined" ? "Host declined" : "Trip cancelled");
    const refundNote = r.refunded ? " You've been refunded in full." : "";
    if (role !== "renter") {
      await notify(trip.userId, {
        type: next === "declined" ? "booking_declined" : "booking_cancelled",
        title: next === "declined" ? "Booking declined" : "Trip cancelled",
        body: `Your trip in the ${vName} was ${next}.${refundNote}`, link: "/trips", email: true,
      });
    }
    if (role !== "host" && host && trip.status !== "awaiting_payment") {
      await notify(host.user.id, {
        type: "booking_cancelled", title: "Booking cancelled",
        body: `${renter?.name || "The renter"}'s trip in your ${vName} was cancelled.`, link: "/host/bookings",
      });
    }
  } else if (next === "upcoming") {
    await notify(trip.userId, { type: "booking_accepted", title: "Booking confirmed", body: `The host accepted your trip in the ${vName}.`, link: "/trips", email: false });
    if (renter?.email) {
      sendBookingConfirmationEmail(renter.email, renter.name, vName, trip.startDate.toISOString(), trip.endDate.toISOString(), Number(trip.totalCost)).catch(() => {});
    }
  } else if (next === "completed") {
    await notify(trip.userId, { type: "trip_completed", title: "Trip completed", body: `Thanks for driving the ${vName}. Leave a review!`, link: "/trips" });
    if (renter?.email) sendTripCompletedEmail(renter.email, renter.name, vName, Number(trip.totalCost)).catch(() => {});
    if (renter) {
      await db.update(users).set({ tripsCompleted: sql`COALESCE(${users.tripsCompleted}, 0) + 1` }).where(eq(users.id, renter.id));
      await rewardReferrer(renter.id).catch((e) => console.error("Referral reward failed:", e));
    }
  }

  if (role === "admin" && !opts.system) {
    await audit(actor, "trip.status", `Changed trip ${trip.id} (${vName}) from ${trip.status} to ${next}`, { type: "trip", id: trip.id });
  }
  return updated;
}

/** Background housekeeping: expire unpaid bookings so they stop blocking the car. */
export async function expireUnpaidTrips(): Promise<number> {
  const cutoff = new Date(Date.now() - 30 * 60 * 1000);
  const stale = await db.select().from(trips).where(and(eq(trips.status, "awaiting_payment"), lt(trips.createdAt, cutoff)));
  for (const t of stale) {
    await storage.updateTrip(t.id, { status: "expired" } as any);
    await refundTrip(t, undefined, "Payment not completed");
  }
  return stale.length;
}

