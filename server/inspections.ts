/**
 * Trip check-in / check-out photos and damage claims.
 *
 * Photos are private: stored under uploads/inspections/<tripId>/ (blocked from
 * the public /uploads route) and served only to the renter, the host and admins.
 */
import type { Express, Response } from "express";
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { z } from "zod";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { db } from "./db";
import { damageClaims, tripInspections, trips, users, vehicles, type ClaimEvent, type InspectionPhoto } from "@shared/schema";
import { storage } from "./storage";
import { requireAdmin, requireAuth, isActiveAdmin, type AuthenticatedRequest } from "./middleware";
import { changeTripStatus, getVehicleHost, tripRole, type TripRole } from "./trips";
import { notify, notifyAdmins } from "./notify";
import { audit, getSettings } from "./platform";

const INSPECTIONS_DIR = path.resolve(process.cwd(), "uploads", "inspections");
const PHOTO_MIME: Record<string, { ext: string; magic: Buffer }> = {
  "image/jpeg": { ext: "jpg", magic: Buffer.from([0xff, 0xd8, 0xff]) },
  "image/png": { ext: "png", magic: Buffer.from([0x89, 0x50, 0x4e, 0x47]) },
  "image/webp": { ext: "webp", magic: Buffer.from([0x52, 0x49, 0x46, 0x46]) },
};
const MAX_PHOTO = 8 * 1024 * 1024;
export const REQUIRED_ANGLES = ["Front", "Back", "Driver side", "Passenger side"];

const tripDir = (tripId: string) => path.join(INSPECTIONS_DIR, tripId.replace(/[^a-zA-Z0-9-]/g, ""));
const fileOk = (f: string) => /^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(f);

async function access(req: AuthenticatedRequest, tripId: string) {
  const trip = await storage.getTrip(tripId);
  if (!trip) return { trip: null, role: null as TripRole };
  let role = await tripRole(trip, { id: req.user!.id, isAdmin: false });
  if (!role && (await isActiveAdmin(req, "trips"))) role = "admin";
  return { trip, role };
}

function zodMessage(err: z.ZodError) {
  const i = err.issues[0];
  return `${i?.path.join(".") || "input"}: ${i?.message ?? "invalid value"}`;
}

const photoList = z.array(z.object({ file: z.string().refine(fileOk, "invalid photo"), label: z.string().trim().max(60).default("") })).max(24);

const inspectionSchema = z.object({
  phase: z.enum(["check_in", "check_out"]),
  photos: photoList.min(4, "add at least 4 photos (front, back and both sides)"),
  odometer: z.coerce.number().int().min(0).max(2_000_000).optional().nullable(),
  fuelLevel: z.coerce.number().int().min(0).max(100),
  notes: z.string().trim().max(2000).optional().nullable(),
});

const claimSchema = z.object({
  category: z.enum(["damage", "cleaning", "fuel", "late_return", "other"]),
  description: z.string().trim().min(10, "describe what happened (at least 10 characters)").max(4000),
  amountRequested: z.coerce.number().positive("must be more than 0").max(50_000),
  photos: photoList.default([]),
});

const CLAIM_STATUSES = ["open", "under_review", "approved", "denied", "paid", "closed"] as const;

async function userName(id: string) {
  const [u] = await db.select({ name: users.name }).from(users).where(eq(users.id, id));
  return u?.name || "Someone";
}

async function enrichClaim(c: typeof damageClaims.$inferSelect) {
  const [trip] = await db.select().from(trips).where(eq(trips.id, c.tripId));
  const [vehicle] = await db.select({ id: vehicles.id, name: vehicles.name, imageUrl: vehicles.imageUrl }).from(vehicles).where(eq(vehicles.id, c.vehicleId));
  const people = await db.select({ id: users.id, name: users.name, email: users.email }).from(users)
    .where(inArray(users.id, [c.filedBy, c.againstUserId].filter(Boolean) as string[]));
  const find = (id?: string | null) => people.find((p) => p.id === id) ?? null;
  return {
    ...c,
    trip: trip ? { id: trip.id, startDate: trip.startDate, endDate: trip.endDate, status: trip.status, totalCost: trip.totalCost } : null,
    vehicle: vehicle ?? null,
    filer: find(c.filedBy),
    against: find(c.againstUserId),
  };
}

export function registerInspectionRoutes(app: Express) {
  // Upload one photo for a trip (inspection or claim evidence). Returns the stored file name.
  app.post("/api/trips/:id/photos", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const { trip, role } = await access(req, req.params.id);
    if (!trip) return res.status(404).json({ error: "Trip not found" });
    if (!role) return res.status(403).json({ error: "Access denied" });
    const { data, mimeType } = req.body ?? {};
    const spec = PHOTO_MIME[String(mimeType)];
    if (!spec || typeof data !== "string") return res.status(400).json({ error: "Photos must be JPG, PNG or WEBP" });
    const buf = Buffer.from(data, "base64");
    if (!buf.length || buf.length > MAX_PHOTO) return res.status(400).json({ error: "Photos must be under 8 MB" });
    if (!buf.subarray(0, spec.magic.length).equals(spec.magic)) return res.status(400).json({ error: "File content does not match its type" });
    const dir = tripDir(trip.id);
    fs.mkdirSync(dir, { recursive: true });
    const file = `${Date.now()}_${crypto.randomBytes(6).toString("hex")}.${spec.ext}`;
    await fs.promises.writeFile(path.join(dir, file), buf);
    res.status(201).json({ file });
  });

  app.get("/api/trips/:id/photos/:file", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const { trip, role } = await access(req, req.params.id);
    if (!trip) return res.status(404).json({ error: "Trip not found" });
    if (!role) return res.status(403).json({ error: "Access denied" });
    if (!fileOk(req.params.file)) return res.status(400).json({ error: "Bad file name" });
    const full = path.join(tripDir(trip.id), req.params.file);
    if (!fs.existsSync(full)) return res.status(404).json({ error: "Photo not found" });
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.sendFile(full);
  });

  // Everything about a trip's handover: inspections, claims and what the caller may do next.
  app.get("/api/trips/:id/handover", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const { trip, role } = await access(req, req.params.id);
    if (!trip) return res.status(404).json({ error: "Trip not found" });
    if (!role) return res.status(403).json({ error: "Access denied" });
    const inspections = await db.select().from(tripInspections).where(eq(tripInspections.tripId, trip.id)).orderBy(tripInspections.createdAt);
    const claims = await db.select().from(damageClaims).where(eq(damageClaims.tripId, trip.id)).orderBy(desc(damageClaims.createdAt));
    const vehicle = await storage.getVehicle(trip.vehicleId);
    const host = await getVehicleHost(trip.vehicleId);
    const now = Date.now();
    const windowEnd = (trip.checkedOutAt ?? trip.endDate).getTime() + getSettings().claimWindowHours * 3_600_000;
    res.json({
      trip, role,
      vehicle: vehicle ? { id: vehicle.id, name: vehicle.name, imageUrl: vehicle.imageUrl, fuelType: vehicle.fuelType, locationAddress: vehicle.locationAddress } : null,
      hostName: host?.user.name ?? null,
      inspections: await Promise.all(inspections.map(async (i) => ({ ...i, submitterName: await userName(i.submittedBy) }))),
      claims,
      requiredAngles: REQUIRED_ANGLES,
      canCheckIn: ["upcoming", "confirmed"].includes(trip.status) && now >= trip.startDate.getTime() - 2 * 3_600_000 && role !== null,
      canCheckOut: trip.status === "active",
      canFileClaim: (role === "host" || role === "admin") && ["completed", "active"].includes(trip.status) && now <= windowEnd,
      claimWindowEndsAt: new Date(windowEnd).toISOString(),
    });
  });

  // Submit check-in or check-out photos. Check-in starts the trip; check-out ends it.
  app.post("/api/trips/:id/inspections", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { trip, role } = await access(req, req.params.id);
      if (!trip) return res.status(404).json({ error: "Trip not found" });
      if (!role) return res.status(403).json({ error: "Access denied" });
      const parsed = inspectionSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: zodMessage(parsed.error) });
      const d = parsed.data;
      for (const p of d.photos) {
        if (!fs.existsSync(path.join(tripDir(trip.id), p.file))) return res.status(400).json({ error: "A photo is missing. Upload it again." });
      }
      if (d.phase === "check_in") {
        if (!["upcoming", "confirmed", "active"].includes(trip.status)) return res.status(409).json({ error: "This trip isn't ready for check-in" });
        if (Date.now() < trip.startDate.getTime() - 2 * 3_600_000) return res.status(409).json({ error: "Check-in opens 2 hours before pickup" });
      } else if (trip.status !== "active") {
        return res.status(409).json({ error: "Check out after the trip has started" });
      }

      const [row] = await db.insert(tripInspections).values({
        tripId: trip.id, phase: d.phase, submittedBy: req.user!.id, submitterRole: role,
        photos: d.photos as InspectionPhoto[], odometer: d.odometer ?? null, fuelLevel: d.fuelLevel, notes: d.notes || null,
      }).returning();

      const actor = { id: req.user!.id, email: req.user!.email };
      let updated = trip;
      if (d.phase === "check_in" && trip.status !== "active") {
        updated = await changeTripStatus(trip, "active", "admin", actor, { system: true });
      } else if (d.phase === "check_out") {
        updated = await changeTripStatus(trip, "completed", "admin", actor, { system: true });
      }

      // Tell the other side.
      const host = await getVehicleHost(trip.vehicleId);
      const other = role === "renter" ? host?.user.id : trip.userId;
      const vName = (await storage.getVehicle(trip.vehicleId))?.name || "the car";
      if (other && other !== req.user!.id) {
        await notify(other, {
          type: d.phase,
          title: d.phase === "check_in" ? "Trip started" : "Car returned",
          body: d.phase === "check_in"
            ? `Check-in photos for the ${vName} are in. The trip has started.`
            : `Check-out photos for the ${vName} are in. Review them within ${getSettings().claimWindowHours} hours if anything's wrong.`,
          link: `/trips/${trip.id}/handover`,
        });
      }
      res.status(201).json({ inspection: row, trip: updated });
    } catch (err: any) {
      console.error("Inspection failed:", err);
      res.status(500).json({ error: "Could not save the inspection" });
    }
  });

  // ── Damage claims ────────────────────────────────────────────────────────

  app.post("/api/trips/:id/claims", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const { trip, role } = await access(req, req.params.id);
    if (!trip) return res.status(404).json({ error: "Trip not found" });
    if (role !== "host" && role !== "admin") return res.status(403).json({ error: "Only the host can file a claim for this trip" });
    if (!["completed", "active"].includes(trip.status)) return res.status(409).json({ error: "Claims can be filed once the trip has started" });
    const windowEnd = (trip.checkedOutAt ?? trip.endDate).getTime() + getSettings().claimWindowHours * 3_600_000;
    if (role === "host" && Date.now() > windowEnd) {
      return res.status(409).json({ error: `Claims must be filed within ${getSettings().claimWindowHours} hours of the trip ending. Contact support.` });
    }
    const parsed = claimSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: zodMessage(parsed.error) });
    const d = parsed.data;
    const name = await userName(req.user!.id);
    const event: ClaimEvent = { at: new Date().toISOString(), byId: req.user!.id, byName: name, role, kind: "filed", text: d.description };
    const [claim] = await db.insert(damageClaims).values({
      tripId: trip.id, vehicleId: trip.vehicleId, filedBy: req.user!.id, againstUserId: trip.userId,
      category: d.category, description: d.description, amountRequested: d.amountRequested.toFixed(2),
      photos: d.photos as InspectionPhoto[], events: [event],
    }).returning();
    await notify(trip.userId, {
      type: "claim_filed", title: "A claim was filed for your trip",
      body: `The host reported ${d.category.replace("_", " ")} and asked for $${d.amountRequested.toFixed(2)}. You can respond with your side.`,
      link: `/claims/${claim.id}`, email: true,
    });
    await notifyAdmins("operations", { type: "claim_filed", title: "New damage claim", body: `${name} filed a $${d.amountRequested.toFixed(2)} ${d.category.replace("_", " ")} claim.`, link: `/admin/claims?open=${claim.id}` });
    res.status(201).json(claim);
  });

  // My claims (filed by me or about my trips).
  app.get("/api/claims", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const rows = await db.select().from(damageClaims)
      .where(or(eq(damageClaims.filedBy, req.user!.id), eq(damageClaims.againstUserId, req.user!.id)))
      .orderBy(desc(damageClaims.createdAt));
    res.json(await Promise.all(rows.map(enrichClaim)));
  });

  app.get("/api/claims/:id", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const [c] = await db.select().from(damageClaims).where(eq(damageClaims.id, req.params.id));
    if (!c) return res.status(404).json({ error: "Claim not found" });
    const mine = c.filedBy === req.user!.id || c.againstUserId === req.user!.id;
    if (!mine && !(await isActiveAdmin(req, "claims"))) return res.status(403).json({ error: "Access denied" });
    res.json(await enrichClaim(c));
  });

  // Renter or host adds their side (and optional photos).
  app.post("/api/claims/:id/respond", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const [c] = await db.select().from(damageClaims).where(eq(damageClaims.id, req.params.id));
    if (!c) return res.status(404).json({ error: "Claim not found" });
    const role = c.filedBy === req.user!.id ? "host" : c.againstUserId === req.user!.id ? "renter" : null;
    if (!role) return res.status(403).json({ error: "Access denied" });
    if (["denied", "paid", "closed"].includes(c.status)) return res.status(409).json({ error: "This claim is closed" });
    const text = String(req.body?.text ?? "").trim();
    if (text.length < 2 || text.length > 4000) return res.status(400).json({ error: "Write a response (up to 4000 characters)" });
    const extra = photoList.safeParse(req.body?.photos ?? []);
    if (!extra.success) return res.status(400).json({ error: "Photos are invalid" });
    const event: ClaimEvent = { at: new Date().toISOString(), byId: req.user!.id, byName: await userName(req.user!.id), role, kind: "response", text };
    const [updated] = await db.update(damageClaims).set({
      events: [...c.events, event], photos: [...c.photos, ...(extra.data as InspectionPhoto[])],
      status: c.status === "open" ? "under_review" : c.status, updatedAt: new Date(),
    }).where(eq(damageClaims.id, c.id)).returning();
    const other = role === "host" ? c.againstUserId : c.filedBy;
    if (other) await notify(other, { type: "claim_update", title: "New reply on a claim", body: `${event.byName} added to the claim.`, link: `/claims/${c.id}` });
    await notifyAdmins("operations", { type: "claim_update", title: "Claim updated", body: `${event.byName} replied on a claim.`, link: `/admin/claims?open=${c.id}` });
    res.json(await enrichClaim(updated));
  });

  // ── Admin ────────────────────────────────────────────────────────────────

  app.get("/api/admin/claims", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const status = String(req.query.status || "");
    const rows = await db.select().from(damageClaims)
      .where(status === "active" ? inArray(damageClaims.status, ["open", "under_review", "approved"]) : status ? eq(damageClaims.status, status) : undefined)
      .orderBy(desc(damageClaims.createdAt));
    res.json(await Promise.all(rows.map(enrichClaim)));
  });

  app.get("/api/admin/claims/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const [c] = await db.select().from(damageClaims).where(eq(damageClaims.id, req.params.id));
    if (!c) return res.status(404).json({ error: "Claim not found" });
    const inspections = await db.select().from(tripInspections).where(eq(tripInspections.tripId, c.tripId)).orderBy(tripInspections.createdAt);
    res.json({ ...(await enrichClaim(c)), inspections });
  });

  const decision = z.object({
    status: z.enum(CLAIM_STATUSES),
    amountApproved: z.coerce.number().min(0).max(50_000).optional().nullable(),
    note: z.string().trim().max(4000).optional().default(""),
    notifyParties: z.boolean().optional().default(true),
  });

  app.patch("/api/admin/claims/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const [c] = await db.select().from(damageClaims).where(eq(damageClaims.id, req.params.id));
    if (!c) return res.status(404).json({ error: "Claim not found" });
    const parsed = decision.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: zodMessage(parsed.error) });
    const d = parsed.data;
    if (d.status === "approved" && (d.amountApproved == null || d.amountApproved <= 0)) {
      return res.status(400).json({ error: "Enter the approved amount" });
    }
    if (d.status === "denied" && !d.note) return res.status(400).json({ error: "Explain why the claim is denied" });
    const name = await userName(req.user!.id);
    const event: ClaimEvent = {
      at: new Date().toISOString(), byId: req.user!.id, byName: name, role: "admin", kind: `status:${d.status}`,
      text: d.note || `Marked as ${d.status.replace("_", " ")}${d.amountApproved ? ` ($${d.amountApproved.toFixed(2)})` : ""}`,
    };
    const resolved = ["approved", "denied", "paid", "closed"].includes(d.status);
    const [updated] = await db.update(damageClaims).set({
      status: d.status,
      amountApproved: d.amountApproved != null ? d.amountApproved.toFixed(2) : c.amountApproved,
      events: [...c.events, event], reviewedBy: req.user!.id,
      resolvedAt: resolved ? new Date() : null, updatedAt: new Date(),
    }).where(eq(damageClaims.id, c.id)).returning();
    await audit({ id: req.user!.id, email: req.user!.email }, `claim.${d.status}`,
      `Claim ${c.id}: ${c.status} → ${d.status}${d.amountApproved ? ` ($${d.amountApproved.toFixed(2)})` : ""}`, { type: "claim", id: c.id });
    if (d.notifyParties) {
      const body = d.status === "approved" ? `The claim was approved for $${d.amountApproved!.toFixed(2)}.`
        : d.status === "denied" ? "The claim was denied." : `The claim is now ${d.status.replace("_", " ")}.`;
      for (const id of [c.filedBy, c.againstUserId].filter(Boolean) as string[]) {
        await notify(id, { type: "claim_update", title: "Claim update", body: `${body}${d.note ? ` Note: ${d.note}` : ""}`, link: `/claims/${c.id}`, email: resolved });
      }
    }
    res.json(await enrichClaim(updated));
  });
}
