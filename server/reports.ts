/**
 * Finance and operations reports for the admin console, with CSV export.
 * Money is counted from payments (what PayPal actually captured); trips give
 * the booked hours used for utilisation.
 */
import type { Express, Response } from "express";
import { and, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db } from "./db";
import { ownerProfiles, ownerVehicles, payments, payouts, serviceAreas, trips, users, vehicles } from "@shared/schema";
import { requireAdmin, type AuthenticatedRequest } from "./middleware";
import { audit } from "./platform";
import { hostPayoutFor } from "./pricing";

const r2 = (n: number) => Math.round(n * 100) / 100;
const BOOKED = ["pending", "upcoming", "confirmed", "active", "completed"];

function range(q: any) {
  const to = q.to ? new Date(String(q.to)) : new Date();
  const from = q.from ? new Date(String(q.from)) : new Date(to.getTime() - 30 * 86_400_000);
  if (isNaN(from.getTime()) || isNaN(to.getTime()) || to <= from) throw new Error("Choose a valid date range");
  // Include the whole "to" day when only a date was given.
  if (q.to && /^\d{4}-\d{2}-\d{2}$/.test(String(q.to))) to.setUTCHours(23, 59, 59, 999);
  return { from, to };
}

async function lookups() {
  const vs = await db.select().from(vehicles);
  const hostRows = await db
    .select({ vehicleId: ownerVehicles.vehicleId, ownerId: ownerProfiles.id, userId: users.id, name: users.name, email: users.email })
    .from(ownerVehicles)
    .innerJoin(ownerProfiles, eq(ownerProfiles.id, ownerVehicles.ownerId))
    .innerJoin(users, eq(users.id, ownerProfiles.userId));
  const areas = await db.select().from(serviceAreas);
  const hostOf = new Map(hostRows.map((h) => [h.vehicleId, h]));
  const cityOf = (address: string) => {
    const a = areas.find((x) => address.toLowerCase().includes(x.city.toLowerCase()));
    return a ? `${a.city}, ${a.stateCode}` : "Other";
  };
  return { vs, hostOf, cityOf, vehicleById: new Map(vs.map((v) => [v.id, v])) };
}

export async function buildReport(from: Date, to: Date) {
  const { vs, hostOf, cityOf, vehicleById } = await lookups();
  const rangeHours = (to.getTime() - from.getTime()) / 3_600_000;

  const pays = await db.select().from(payments)
    .where(and(gte(payments.createdAt, from), lte(payments.createdAt, to), inArray(payments.status, ["completed", "refunded"])));
  const tripIds = Array.from(new Set(pays.map((p) => p.tripId)));
  const payTrips = tripIds.length ? await db.select().from(trips).where(inArray(trips.id, tripIds)) : [];
  const tripById = new Map(payTrips.map((t) => [t.id, t]));

  const overlapping = await db.select().from(trips).where(and(
    inArray(trips.status, BOOKED), sql`${trips.startDate} < ${to} AND ${trips.endDate} > ${from}`,
  ));
  const createdInRange = await db.select({ status: trips.status, n: sql<number>`count(*)::int` }).from(trips)
    .where(and(gte(trips.createdAt, from), lte(trips.createdAt, to))).groupBy(trips.status);

  let gross = 0, refunds = 0, hostShare = 0, insurance = 0, discounts = 0, serviceFees = 0;
  const byDay = new Map<string, { date: string; bookings: number; revenue: number }>();
  const perVehicle = new Map<string, { revenue: number; hostEarnings: number; trips: number }>();
  for (const p of pays) {
    const amt = Number(p.amount);
    const t = tripById.get(p.tripId);
    if (p.status === "refunded") { refunds += amt; continue; }
    gross += amt;
    const hp = p.ownerPayout != null ? Number(p.ownerPayout) : t ? hostPayoutFor(t) : 0;
    hostShare += hp;
    if (t) {
      insurance += Number(t.insuranceCost ?? 0);
      serviceFees += Number(t.serviceFee ?? 0);
      const pv = perVehicle.get(t.vehicleId) ?? { revenue: 0, hostEarnings: 0, trips: 0 };
      pv.revenue += amt; pv.hostEarnings += hp; pv.trips += 1;
      perVehicle.set(t.vehicleId, pv);
    }
    const day = (p.createdAt ?? new Date()).toISOString().slice(0, 10);
    const d = byDay.get(day) ?? { date: day, bookings: 0, revenue: 0 };
    d.bookings += 1; d.revenue += amt;
    byDay.set(day, d);
  }
  const madeInRange = await db.select().from(trips)
    .where(and(gte(trips.createdAt, from), lte(trips.createdAt, to), inArray(trips.status, BOOKED)));
  discounts = madeInRange.reduce((s, t) => s + Number(t.discountAmount ?? 0), 0);
  const creditsUsed = r2(madeInRange.reduce((s, t) => s + Number(t.creditApplied ?? 0), 0));

  // Booked hours inside the range, per car.
  const hoursByVehicle = new Map<string, number>();
  for (const t of overlapping) {
    const s = Math.max(t.startDate.getTime(), from.getTime());
    const e = Math.min(t.endDate.getTime(), to.getTime());
    hoursByVehicle.set(t.vehicleId, (hoursByVehicle.get(t.vehicleId) ?? 0) + Math.max(0, (e - s) / 3_600_000));
  }

  const vehiclesOut = vs.map((v) => {
    const pv = perVehicle.get(v.id) ?? { revenue: 0, hostEarnings: 0, trips: 0 };
    const hours = hoursByVehicle.get(v.id) ?? 0;
    const host = hostOf.get(v.id);
    return {
      vehicleId: v.id, vehicle: v.name, city: cityOf(v.locationAddress), host: host?.name ?? "Rush fleet",
      live: !!v.isAvailable, trips: pv.trips, bookedHours: Math.round(hours),
      utilization: r2((hours / rangeHours) * 100), revenue: r2(pv.revenue), hostEarnings: r2(pv.hostEarnings),
    };
  }).sort((a, b) => b.revenue - a.revenue || b.utilization - a.utilization);

  const cities = new Map<string, { city: string; cars: number; liveCars: number; trips: number; bookedHours: number; revenue: number; hostEarnings: number }>();
  for (const v of vehiclesOut) {
    const c = cities.get(v.city) ?? { city: v.city, cars: 0, liveCars: 0, trips: 0, bookedHours: 0, revenue: 0, hostEarnings: 0 };
    c.cars += 1; if (v.live) c.liveCars += 1;
    c.trips += v.trips; c.bookedHours += v.bookedHours; c.revenue += v.revenue; c.hostEarnings += v.hostEarnings;
    cities.set(v.city, c);
  }
  const citiesOut = Array.from(cities.values()).map((c) => ({
    ...c, revenue: r2(c.revenue), hostEarnings: r2(c.hostEarnings),
    utilization: c.cars ? r2((c.bookedHours / (rangeHours * c.cars)) * 100) : 0,
  })).sort((a, b) => b.revenue - a.revenue);

  // Payouts owed: earned on completed trips (all time) minus payouts already sent.
  const hosts = await hostBalances(vehicleById, hostOf);

  const days: { date: string; bookings: number; revenue: number }[] = [];
  for (let d = new Date(from); d <= to; d = new Date(d.getTime() + 86_400_000)) {
    const key = d.toISOString().slice(0, 10);
    const v = byDay.get(key);
    days.push({ date: key, bookings: v?.bookings ?? 0, revenue: r2(v?.revenue ?? 0) });
  }

  return {
    from: from.toISOString(), to: to.toISOString(),
    summary: {
      grossBookings: r2(gross), refunds: r2(refunds), netRevenue: r2(gross - refunds),
      hostEarnings: r2(hostShare), platformRevenue: r2(gross - hostShare),
      serviceFees: r2(serviceFees), insurance: r2(insurance), discounts: r2(discounts), creditsUsed,
      paidTrips: pays.filter((p) => p.status === "completed").length,
      tripsByStatus: Object.fromEntries(createdInRange.map((r) => [r.status, r.n])),
      fleetUtilization: vs.length ? r2((Array.from(hoursByVehicle.values()).reduce((a, b) => a + b, 0) / (rangeHours * vs.length)) * 100) : 0,
      payoutsOwed: r2(hosts.reduce((s, h) => s + h.owed, 0)),
    },
    days, cities: citiesOut, vehicles: vehiclesOut, hosts,
  };
}

async function hostBalances(vehicleById: Map<string, any>, hostOf: Map<string, any>) {
  // Completed trips earn the host their share, including trips fully covered by
  // a promo or credit (no PayPal payment) since Rush funds those discounts.
  const done = await db.select({ trip: trips, pay: payments }).from(trips)
    .leftJoin(payments, and(eq(payments.tripId, trips.id), eq(payments.status, "completed")))
    .where(eq(trips.status, "completed"));
  const paid = await db.select({ ownerId: payouts.ownerId, total: sql<string>`COALESCE(SUM(${payouts.amount}), 0)` })
    .from(payouts).where(eq(payouts.status, "paid")).groupBy(payouts.ownerId);
  const paidBy = new Map(paid.map((p) => [p.ownerId, Number(p.total)]));
  const out = new Map<string, { ownerId: string; userId: string; host: string; email: string; trips: number; earned: number; paid: number; owed: number }>();
  for (const { trip, pay } of done) {
    const h = hostOf.get(trip.vehicleId);
    if (!h) continue; // Rush fleet car: nothing to pay out
    const row = out.get(h.ownerId) ?? { ownerId: h.ownerId, userId: h.userId, host: h.name, email: h.email, trips: 0, earned: 0, paid: 0, owed: 0 };
    row.trips += 1;
    row.earned += pay?.ownerPayout != null ? Number(pay.ownerPayout) : hostPayoutFor(trip);
    out.set(h.ownerId, row);
  }
  return Array.from(out.values()).map((r) => {
    const p = paidBy.get(r.ownerId) ?? 0;
    return { ...r, earned: r2(r.earned), paid: r2(p), owed: r2(Math.max(0, r.earned - p)) };
  }).sort((a, b) => b.owed - a.owed);
}

function csv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n");
}

export function registerReportRoutes(app: Express) {
  app.get("/api/admin/reports", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { from, to } = range(req.query);
      res.json(await buildReport(from, to));
    } catch (err: any) {
      res.status(400).json({ error: err?.message || "Could not build the report" });
    }
  });

  app.get("/api/admin/reports/export", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { from, to } = range(req.query);
      const type = String(req.query.type || "vehicles");
      const rep = await buildReport(from, to);
      let rows: Record<string, unknown>[];
      if (type === "vehicles") rows = rep.vehicles.map(({ vehicleId, ...r }) => r);
      else if (type === "cities") rows = rep.cities;
      else if (type === "hosts") rows = rep.hosts.map(({ ownerId, userId, ...r }) => r);
      else if (type === "daily") rows = rep.days;
      else if (type === "payments") {
        const pays = await db.select().from(payments).where(and(gte(payments.createdAt, from), lte(payments.createdAt, to)));
        rows = pays.map((p) => ({ date: p.createdAt?.toISOString(), payment: p.id, trip: p.tripId, status: p.status, amount: p.amount, hostPayout: p.ownerPayout, platformFee: p.platformFee, paypalOrder: p.paypalOrderId }));
      } else return res.status(400).json({ error: "Unknown export" });
      const name = `rush-${type}-${from.toISOString().slice(0, 10)}-to-${to.toISOString().slice(0, 10)}.csv`;
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
      res.send(csv(rows));
    } catch (err: any) {
      res.status(400).json({ error: err?.message || "Could not export" });
    }
  });

  // Record a payout sent to a host (e.g. after paying them in PayPal).
  app.post("/api/admin/payouts", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const ownerId = String(req.body?.ownerId || "");
    const amount = Number(req.body?.amount);
    const reference = String(req.body?.reference ?? "").trim().slice(0, 200);
    if (!ownerId || !Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: "Choose a host and enter an amount" });
    const [owner] = await db.select({ id: ownerProfiles.id, userId: ownerProfiles.userId }).from(ownerProfiles).where(eq(ownerProfiles.id, ownerId));
    if (!owner) return res.status(404).json({ error: "Host not found" });
    const [row] = await db.insert(payouts).values({ ownerId, amount: amount.toFixed(2), status: "paid", paypalPayoutId: reference || null }).returning();
    const [u] = await db.select({ email: users.email }).from(users).where(eq(users.id, owner.userId));
    await audit({ id: req.user!.id, email: req.user!.email }, "payout.recorded", `Recorded $${amount.toFixed(2)} payout to ${u?.email ?? ownerId}${reference ? ` (ref ${reference})` : ""}`, { type: "payout", id: row.id });
    res.status(201).json(row);
  });
}

