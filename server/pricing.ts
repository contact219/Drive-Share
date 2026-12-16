/**
 * The one place trip prices are calculated. Quotes, bookings and payments all
 * use this, so the browser can never set its own price.
 *
 * Pricing: every car has an hourly rate and a daily rate. Each full 24 hours
 * costs the daily rate; leftover hours cost the hourly rate, capped at the
 * daily rate. Protection is charged per started day. The renter service fee is
 * a percentage of the trip price after any discount. Account credit comes off
 * last.
 */
import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import { db } from "./db";
import { promoCodes, trips, userCredits, users, type PromoCode, type Vehicle } from "@shared/schema";
import { getSettings } from "./platform";

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Trip statuses that don't count as a booking (for availability, first-trip and promo limits). */
export const DEAD_STATUSES = ["cancelled", "declined", "expired"];

export function vehicleRates(v: Pick<Vehicle, "pricePerHour" | "pricePerDay">) {
  const hourly = Number(v.pricePerHour) || 0;
  const daily = v.pricePerDay != null && Number(v.pricePerDay) > 0 ? Number(v.pricePerDay) : round2(hourly * 8);
  return { hourly, daily };
}

export function tripBaseCost(hourly: number, daily: number, hours: number) {
  const fullDays = Math.floor(hours / 24);
  const extraHours = hours - fullDays * 24;
  return round2(fullDays * daily + Math.min(extraHours * hourly, daily));
}

export interface Discount { code: string; label: string; amount: number }

export interface Quote {
  available: boolean;
  hours: number;
  days: number;
  hourlyRate: string;
  dailyRate: string;
  baseCost: string;
  discount: { code: string; label: string; amount: string } | null;
  insuranceCost: string;
  serviceFee: string;
  creditAvailable: string;
  creditApplied: string;
  totalCost: string;
  /** What the host earns for this trip (trip price minus the host platform fee). */
  hostPayout: string;
  promoError?: string;
}

export class QuoteError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export async function creditBalance(userId: string): Promise<number> {
  const [row] = await db
    .select({ total: sql<string>`COALESCE(SUM(${userCredits.amount}), 0)` })
    .from(userCredits)
    .where(eq(userCredits.userId, userId));
  return round2(Number(row?.total ?? 0));
}

async function liveTripCount(userId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(trips)
    .where(and(eq(trips.userId, userId), notInArray(trips.status, [...DEAD_STATUSES, "awaiting_payment"])));
  return row?.n ?? 0;
}

/** Checks a promo code for this user and trip price. Returns the discount or a reason it doesn't apply. */
export async function evaluatePromo(
  rawCode: string,
  userId: string | null,
  baseCost: number,
  excludeTripId?: string,
): Promise<{ discount: Discount } | { error: string }> {
  const code = rawCode.trim().toUpperCase();
  const [promo] = await db.select().from(promoCodes).where(eq(promoCodes.code, code));
  if (!promo || !promo.isActive) return { error: "That promo code isn't valid" };
  const now = Date.now();
  if (promo.startsAt && new Date(promo.startsAt).getTime() > now) return { error: "That promo code isn't active yet" };
  if (promo.endsAt && new Date(promo.endsAt).getTime() < now) return { error: "That promo code has expired" };
  if (promo.minTripTotal && baseCost < Number(promo.minTripTotal)) {
    return { error: `That code needs a trip of at least $${Number(promo.minTripTotal).toFixed(2)}` };
  }

  const used = and(
    eq(trips.promoCode, code),
    notInArray(trips.status, DEAD_STATUSES),
    excludeTripId ? sql`${trips.id} <> ${excludeTripId}` : sql`true`,
  );
  if (promo.maxRedemptions != null) {
    const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(trips).where(used);
    if ((r?.n ?? 0) >= promo.maxRedemptions) return { error: "That promo code has been fully used" };
  }
  if (userId) {
    if (promo.perUserLimit != null) {
      const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(trips).where(and(used, eq(trips.userId, userId)));
      if ((r?.n ?? 0) >= promo.perUserLimit) return { error: "You've already used this promo code" };
    }
    if (promo.firstTripOnly && (await liveTripCount(userId)) > 0) return { error: "That code is for your first trip only" };
  }
  return { discount: { code, label: promo.description || `Promo ${code}`, amount: promoAmount(promo, baseCost) } };
}

function promoAmount(p: PromoCode, baseCost: number) {
  let amount = p.discountType === "percent" ? (baseCost * Number(p.amount)) / 100 : Number(p.amount);
  if (p.maxDiscount != null) amount = Math.min(amount, Number(p.maxDiscount));
  return round2(Math.min(amount, baseCost));
}

/** Referred friends get money off their first trip when they don't use another code. */
async function referralWelcome(userId: string, baseCost: number): Promise<Discount | null> {
  const amount = getSettings().referralNewUserDiscount;
  if (!amount) return null;
  const [u] = await db.select({ referredBy: users.referredBy }).from(users).where(eq(users.id, userId));
  if (!u?.referredBy) return null;
  if ((await liveTripCount(userId)) > 0) return null;
  return { code: "REFERRAL", label: "Friend referral welcome", amount: round2(Math.min(amount, baseCost)) };
}

export interface QuoteInput {
  vehicle: Vehicle;
  start: Date;
  end: Date;
  includeInsurance: boolean;
  promoCode?: string | null;
  userId?: string | null;
  useCredit?: boolean;
  /** When re-pricing an existing trip, don't count it against itself. */
  excludeTripId?: string;
}

export async function buildQuote(input: QuoteInput, opts: { strictPromo?: boolean } = {}): Promise<Quote> {
  const { vehicle, start, end, includeInsurance, userId } = input;
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) throw new QuoteError("Choose a return time after the pickup time");
  if (start.getTime() < Date.now() - 15 * 60 * 1000) throw new QuoteError("Pickup time is in the past");

  const s = getSettings();
  const hours = Math.ceil((end.getTime() - start.getTime()) / 3_600_000);
  const days = Math.max(1, Math.ceil(hours / 24));
  if (hours < s.minBookingHours) throw new QuoteError(`Trips must be at least ${s.minBookingHours} hours`);
  if (days > s.maxBookingDays) throw new QuoteError(`Trips can be at most ${s.maxBookingDays} days`);

  const { hourly, daily } = vehicleRates(vehicle);
  const baseCost = tripBaseCost(hourly, daily, hours);

  let discount: Discount | null = null;
  let promoError: string | undefined;
  if (input.promoCode?.trim()) {
    const r = await evaluatePromo(input.promoCode, userId ?? null, baseCost, input.excludeTripId);
    if ("error" in r) {
      if (opts.strictPromo) throw new QuoteError(r.error);
      promoError = r.error;
    } else discount = r.discount;
  }
  if (!discount && userId) discount = await referralWelcome(userId, baseCost);

  const discounted = round2(baseCost - (discount?.amount ?? 0));
  const insuranceCost = includeInsurance ? round2(days * s.insuranceRatePerDay) : 0;
  const serviceFee = round2(discounted * (s.renterServiceFeePercent / 100));
  const beforeCredit = round2(discounted + insuranceCost + serviceFee);

  const creditAvailable = userId ? await creditBalance(userId) : 0;
  const creditApplied = input.useCredit ? round2(Math.max(0, Math.min(creditAvailable, beforeCredit))) : 0;
  const totalCost = round2(beforeCredit - creditApplied);
  const hostPayout = round2(baseCost * (1 - s.hostPlatformFeePercent / 100));

  return {
    available: true,
    hours, days,
    hourlyRate: hourly.toFixed(2),
    dailyRate: daily.toFixed(2),
    baseCost: baseCost.toFixed(2),
    discount: discount ? { code: discount.code, label: discount.label, amount: discount.amount.toFixed(2) } : null,
    insuranceCost: insuranceCost.toFixed(2),
    serviceFee: serviceFee.toFixed(2),
    creditAvailable: creditAvailable.toFixed(2),
    creditApplied: creditApplied.toFixed(2),
    totalCost: totalCost.toFixed(2),
    hostPayout: hostPayout.toFixed(2),
    promoError,
  };
}

/** True when no live booking overlaps the window. */
export async function isVehicleFree(vehicleId: string, start: Date, end: Date, excludeTripId?: string): Promise<boolean> {
  const rows = await db
    .select({ id: trips.id })
    .from(trips)
    .where(and(
      eq(trips.vehicleId, vehicleId),
      inArray(trips.status, ["awaiting_payment", "pending", "upcoming", "confirmed", "active"]),
      sql`${trips.startDate} < ${end} AND ${trips.endDate} > ${start}`,
      excludeTripId ? sql`${trips.id} <> ${excludeTripId}` : sql`true`,
    ))
    .limit(1);
  return rows.length === 0;
}

/** Host's share of a trip: trip price before discounts, minus the host platform fee. */
export function hostPayoutFor(trip: { baseCost: string | null; totalCost: string }) {
  const base = Number(trip.baseCost ?? trip.totalCost);
  return round2(base * (1 - getSettings().hostPlatformFeePercent / 100));
}
