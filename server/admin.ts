/**
 * Admin console API: vehicles, listing verifications, user documents,
 * service areas, platform settings, audit log and the dashboard overview.
 *
 * Every mutating route validates its input, returns a specific error message
 * the console can show, and writes an audit-log entry.
 */
import type { Express, Response } from "express";
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { z } from "zod";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { notify as sendNotice } from "./notify";
import { emailConfigured } from "./email";
import { db } from "./db";
import { storage } from "./storage";
import {
  vehicles, users, trips, favorites, reviews, availabilitySlots, ownerProfiles,
  ownerVehicles, vehicleVerifications, userDocuments, serviceAreas, auditLogs, conversations,
} from "@shared/schema";
import { requireAdmin, requireAuth, isActiveAdmin, type AuthenticatedRequest } from "./middleware";
import {
  audit, getSettings, publicSettings, saveSettings, validateSettings, SECRET_SETTINGS,
} from "./platform";
import {
  sendVehicleVerificationApprovedEmail, sendVehicleVerificationRejectedEmail, sendTestEmail,
} from "./email";

// ── Shared helpers ────────────────────────────────────────────────────────

export const DOCUMENT_TYPES: Record<string, string> = {
  drivers_license: "Driver's license",
  insurance_card: "Insurance card",
  proof_of_identity: "Proof of identity",
  vehicle_registration: "Vehicle registration",
  proof_of_ownership: "Proof of ownership",
};

const DOC_MIME: Record<string, { ext: string; magic: Buffer }> = {
  "application/pdf": { ext: "pdf", magic: Buffer.from("%PDF") },
  "image/jpeg": { ext: "jpg", magic: Buffer.from([0xff, 0xd8, 0xff]) },
  "image/png": { ext: "png", magic: Buffer.from([0x89, 0x50, 0x4e, 0x47]) },
  "image/webp": { ext: "webp", magic: Buffer.from([0x52, 0x49, 0x46, 0x46]) },
};
const MAX_DOC_BYTES = 10 * 1024 * 1024;
export const DOCS_DIR = path.resolve(process.cwd(), "uploads", "documents");

/** Validates and stores an uploaded document. Returns the stored URL or an error. */
export async function storeDocumentFile(
  base64: string,
  mimeType: string,
): Promise<{ url: string } | { error: string }> {
  const spec = DOC_MIME[mimeType];
  if (!spec) return { error: "Documents must be a PDF, JPG, PNG or WEBP file" };
  const buffer = Buffer.from(base64, "base64");
  if (buffer.length === 0) return { error: "The file is empty" };
  if (buffer.length > MAX_DOC_BYTES) return { error: "Documents must be under 10 MB" };
  if (!buffer.subarray(0, spec.magic.length).equals(spec.magic)) {
    return { error: "File content does not match its type" };
  }
  fs.mkdirSync(DOCS_DIR, { recursive: true });
  const name = `doc_${Date.now()}_${crypto.randomBytes(8).toString("hex")}.${spec.ext}`;
  await fs.promises.writeFile(path.join(DOCS_DIR, name), buffer);
  return { url: `/uploads/documents/${name}` };
}

function removeDocumentFile(url: string | null | undefined) {
  if (!url?.startsWith("/uploads/documents/")) return;
  const file = path.join(DOCS_DIR, path.basename(url));
  fs.promises.unlink(file).catch(() => {});
}

function actor(req: AuthenticatedRequest) {
  return { id: req.user!.id, email: req.user!.email };
}

/** Turns a zod error into one readable sentence. */
function zodMessage(err: z.ZodError): string {
  const first = err.issues[0];
  const field = first?.path.join(".") || "input";
  return `${field}: ${first?.message ?? "invalid value"}`;
}

function isFkViolation(error: any): boolean {
  const code = error?.code ?? error?.cause?.code;
  return code === "23503";
}

async function notify(userId: string, type: string, title: string, body: string, link?: string) {
  // Decisions on listings and documents also go out by email and push.
  await sendNotice(userId, { type, title, body, link, email: true });
}

/** Ensures the user has an owner (host) profile and returns it. */
async function ensureOwnerProfile(userId: string) {
  const existing = await storage.getOwnerProfile(userId);
  if (existing) return existing;
  const profile = await storage.createOwnerProfile({ userId, verificationStatus: "verified" });
  await storage.updateUser(userId, { isOwner: true } as any);
  return profile;
}

// ── Validation schemas ────────────────────────────────────────────────────

const VEHICLE_TYPES = ["sedan", "suv", "sports", "luxury", "van", "truck", "electric", "compact", "convertible", "coupe", "minivan"] as const;
const FUEL_TYPES = ["gas", "electric", "hybrid", "diesel"] as const;
const TRANSMISSIONS = ["automatic", "manual"] as const;
const thisYear = new Date().getFullYear();

const optionalCoord = z
  .union([z.coerce.number(), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v === "" || v == null ? null : String(v)));

const vehicleFields = {
  name: z.string().trim().max(120).optional(),
  brand: z.string().trim().min(1, "is required").max(60),
  model: z.string().trim().min(1, "is required").max(60),
  year: z.coerce.number().int().min(1980, "must be 1980 or later").max(thisYear + 1, `must be ${thisYear + 1} or earlier`),
  type: z.string().trim().toLowerCase().pipe(z.enum(VEHICLE_TYPES, { message: `must be one of ${VEHICLE_TYPES.join(", ")}` })),
  pricePerHour: z.coerce.number().positive("must be greater than 0").max(10000).transform((n) => n.toFixed(2)),
  pricePerDay: z.coerce.number().positive("must be greater than 0").max(50000).transform((n) => n.toFixed(2)),
  imageUrl: z.string().trim().min(1, "is required — upload a photo").max(1000),
  seats: z.coerce.number().int().min(1).max(15),
  fuelType: z.string().trim().toLowerCase().pipe(z.enum(FUEL_TYPES, { message: `must be one of ${FUEL_TYPES.join(", ")}` })),
  transmission: z.string().trim().toLowerCase().pipe(z.enum(TRANSMISSIONS, { message: "must be automatic or manual" })),
  features: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  locationAddress: z.string().trim().min(3, "is required").max(300),
  locationLat: optionalCoord,
  locationLng: optionalCoord,
  isAvailable: z.boolean().optional(),
};

const createVehicleSchema = z.object({
  ...vehicleFields,
  ownerUserId: z.string().optional().nullable(),
  publish: z.boolean().default(true),
});
const updateVehicleSchema = z.object(vehicleFields).partial();

const areaSchema = z.object({
  city: z.string().trim().min(2, "is required").max(80),
  state: z.string().trim().min(2, "is required").max(60),
  stateCode: z.string().trim().length(2, "must be a 2-letter code").transform((s) => s.toUpperCase()),
  isActive: z.boolean().default(true),
  centerLat: optionalCoord,
  centerLng: optionalCoord,
  radiusMiles: z.coerce.number().int().min(1).max(500).default(25),
  notes: z.string().trim().max(500).optional().nullable(),
});

// ── Routes ────────────────────────────────────────────────────────────────

export function registerAdminRoutes(app: Express) {
  // ── Overview (dashboard + sidebar badges) ───────────────────────────────
  app.get("/api/admin/overview", requireAdmin, async (_req, res: Response) => {
    try {
      const soon = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      const [[counts], recent] = await Promise.all([
        db.execute(sql`
          SELECT
            (SELECT count(*) FROM vehicle_verifications WHERE status = 'pending')::int AS "pendingVerifications",
            (SELECT count(*) FROM user_documents WHERE verification_status = 'pending')::int AS "pendingDocuments",
            (SELECT count(*) FROM user_documents WHERE verification_status = 'approved'
               AND expiry_date IS NOT NULL AND expiry_date <= ${soon})::int AS "expiringDocuments",
            (SELECT count(*) FROM vehicles WHERE is_available = false)::int AS "hiddenVehicles",
            (SELECT count(*) FROM vehicles)::int AS "totalVehicles",
            (SELECT count(*) FROM service_areas WHERE is_active = true)::int AS "activeAreas",
            (SELECT count(*) FROM trips WHERE status IN ('pending','upcoming'))::int AS "openBookings",
            (SELECT count(*) FROM damage_claims WHERE status IN ('open','under_review'))::int AS "openClaims",
            (SELECT count(*) FROM sale_leads WHERE status = 'new')::int AS "newSaleLeads"
        `).then((r: any) => r.rows),
        db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(8),
      ]);
      res.json({ ...counts, emailConfigured: emailConfigured(), recentActivity: recent });
    } catch (error) {
      console.error("overview failed:", error);
      res.status(500).json({ error: "Failed to load overview" });
    }
  });

  // ── Vehicles ────────────────────────────────────────────────────────────
  app.get("/api/admin/vehicles", requireAdmin, async (_req, res: Response) => {
    try {
      const [allVehicles, links, profiles, verifs, tripCounts] = await Promise.all([
        db.select().from(vehicles).orderBy(desc(vehicles.createdAt)),
        db.select().from(ownerVehicles),
        db.select({ id: ownerProfiles.id, userId: ownerProfiles.userId, name: users.name, email: users.email })
          .from(ownerProfiles).innerJoin(users, eq(users.id, ownerProfiles.userId)),
        db.select().from(vehicleVerifications).orderBy(desc(vehicleVerifications.createdAt)),
        db.select({ vehicleId: trips.vehicleId, n: sql<number>`count(*)::int` }).from(trips).groupBy(trips.vehicleId),
      ]);
      const linkByVehicle = new Map(links.map((l) => [l.vehicleId, l]));
      const profileById = new Map(profiles.map((p) => [p.id, p]));
      const verifByVehicle = new Map<string, (typeof verifs)[number]>();
      for (const v of verifs) if (!verifByVehicle.has(v.vehicleId)) verifByVehicle.set(v.vehicleId, v);
      const tripsByVehicle = new Map(tripCounts.map((t) => [t.vehicleId, t.n]));

      res.json(allVehicles.map((v) => {
        const link = linkByVehicle.get(v.id);
        const owner = link ? profileById.get(link.ownerId) : undefined;
        const verification = verifByVehicle.get(v.id);
        return {
          ...v,
          ownerVehicleId: link?.id ?? null,
          listingStatus: link?.listingStatus ?? null,
          owner: owner ? { userId: owner.userId, name: owner.name, email: owner.email } : null,
          verificationStatus: verification?.status ?? null,
          tripCount: tripsByVehicle.get(v.id) ?? 0,
        };
      }));
    } catch (error) {
      console.error("list vehicles failed:", error);
      res.status(500).json({ error: "Failed to fetch vehicles" });
    }
  });

  app.post("/api/admin/vehicles", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const parsed = createVehicleSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: zodMessage(parsed.error) });
    const { ownerUserId, publish, isAvailable: _ignored, ...data } = parsed.data;
    try {
      let ownerProfileId: string | null = null;
      if (ownerUserId) {
        const owner = await storage.getUser(ownerUserId);
        if (!owner) return res.status(400).json({ error: "The selected host no longer exists" });
        ownerProfileId = (await ensureOwnerProfile(ownerUserId)).id;
      }

      const vehicle = await storage.createVehicle({
        ...data,
        name: data.name || `${data.brand} ${data.model}`,
        isAvailable: publish,
      } as any);

      if (ownerProfileId) {
        await storage.createOwnerVehicle({ ownerId: ownerProfileId, vehicleId: vehicle.id, listingStatus: publish ? "active" : "paused" });
        await storage.createVerification({
          vehicleId: vehicle.id, ownerId: ownerProfileId, status: "approved",
          reviewerId: req.user!.id, reviewNotes: "Added and approved by an admin", decidedAt: new Date(),
        } as any);
      }

      await audit(actor(req), "vehicle.created", `Added ${vehicle.name} (${vehicle.year})${publish ? " and published it" : " as hidden"}`, { type: "vehicle", id: vehicle.id });
      res.status(201).json(vehicle);
    } catch (error) {
      console.error("create vehicle failed:", error);
      res.status(500).json({ error: "Failed to create vehicle" });
    }
  });

  app.patch("/api/admin/vehicles/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const parsed = updateVehicleSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: zodMessage(parsed.error) });
    try {
      const vehicle = await storage.updateVehicle(req.params.id, { ...parsed.data, updatedAt: new Date() } as any);
      if (!vehicle) return res.status(404).json({ error: "Vehicle not found" });

      // Keep the host's listing status in step with visibility.
      if (parsed.data.isAvailable !== undefined) {
        await db.update(ownerVehicles)
          .set({ listingStatus: parsed.data.isAvailable ? "active" : "paused", updatedAt: new Date() })
          .where(eq(ownerVehicles.vehicleId, vehicle.id));
      }

      const changed = Object.keys(parsed.data);
      const detail = changed.length === 1 && changed[0] === "isAvailable"
        ? `${parsed.data.isAvailable ? "Published" : "Hid"} ${vehicle.name}`
        : `Edited ${vehicle.name}: ${changed.join(", ")}`;
      await audit(actor(req), "vehicle.updated", detail, { type: "vehicle", id: vehicle.id });
      res.json(vehicle);
    } catch (error) {
      console.error("update vehicle failed:", error);
      res.status(500).json({ error: "Failed to update vehicle" });
    }
  });

  app.post("/api/admin/vehicles/bulk", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const { ids, action } = req.body ?? {};
    if (!Array.isArray(ids) || ids.length === 0 || !["publish", "hide"].includes(action)) {
      return res.status(400).json({ error: "Send ids (non-empty) and action: publish or hide" });
    }
    try {
      const publish = action === "publish";
      await db.update(vehicles).set({ isAvailable: publish, updatedAt: new Date() }).where(inArray(vehicles.id, ids));
      await db.update(ownerVehicles).set({ listingStatus: publish ? "active" : "paused", updatedAt: new Date() }).where(inArray(ownerVehicles.vehicleId, ids));
      await audit(actor(req), "vehicle.bulk_updated", `${publish ? "Published" : "Hid"} ${ids.length} vehicle(s)`, { type: "vehicle" }, { ids });
      res.json({ updated: ids.length });
    } catch (error) {
      console.error("bulk vehicle update failed:", error);
      res.status(500).json({ error: "Failed to update vehicles" });
    }
  });

  app.delete("/api/admin/vehicles/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const vehicle = await storage.getVehicle(req.params.id);
      if (!vehicle) return res.status(404).json({ error: "Vehicle not found" });

      const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(trips).where(eq(trips.vehicleId, vehicle.id));
      if (n > 0) {
        return res.status(409).json({
          error: `${vehicle.name} has ${n} trip(s) on record, so it can't be deleted. Hide it instead to remove it from the marketplace.`,
        });
      }

      await db.transaction(async (tx) => {
        await tx.delete(favorites).where(eq(favorites.vehicleId, vehicle.id));
        await tx.delete(reviews).where(eq(reviews.vehicleId, vehicle.id));
        await tx.delete(availabilitySlots).where(eq(availabilitySlots.vehicleId, vehicle.id));
        await tx.delete(vehicleVerifications).where(eq(vehicleVerifications.vehicleId, vehicle.id));
        await tx.delete(ownerVehicles).where(eq(ownerVehicles.vehicleId, vehicle.id));
        await tx.update(conversations).set({ vehicleId: null }).where(eq(conversations.vehicleId, vehicle.id));
        await tx.delete(vehicles).where(eq(vehicles.id, vehicle.id));
      });

      await audit(actor(req), "vehicle.deleted", `Deleted ${vehicle.name} (${vehicle.year})`, { type: "vehicle", id: vehicle.id });
      res.json({ success: true });
    } catch (error) {
      console.error("delete vehicle failed:", error);
      if (isFkViolation(error)) return res.status(409).json({ error: "This vehicle is still referenced by other records. Hide it instead." });
      res.status(500).json({ error: "Failed to delete vehicle" });
    }
  });

  // ── Listing verifications ───────────────────────────────────────────────
  app.get("/api/admin/verifications", requireAdmin, async (req, res: Response) => {
    try {
      const status = typeof req.query.status === "string" ? req.query.status : "";
      const rows = await db.select().from(vehicleVerifications)
        .where(status && status !== "all" ? eq(vehicleVerifications.status, status) : undefined)
        .orderBy(desc(vehicleVerifications.submittedAt));

      const vehicleIds = [...new Set(rows.map((r) => r.vehicleId))];
      const ownerIds = [...new Set(rows.map((r) => r.ownerId))];
      const [vehicleRows, profileRows] = await Promise.all([
        vehicleIds.length ? db.select().from(vehicles).where(inArray(vehicles.id, vehicleIds)) : [],
        ownerIds.length ? db.select().from(ownerProfiles).where(inArray(ownerProfiles.id, ownerIds)) : [],
      ]);
      const userIds = [...new Set([...profileRows.map((p) => p.userId), ...rows.map((r) => r.reviewerId).filter(Boolean) as string[]])];
      const [userRows, docRows] = await Promise.all([
        userIds.length ? db.select({ id: users.id, name: users.name, email: users.email, phone: users.phone, createdAt: users.createdAt }).from(users).where(inArray(users.id, userIds)) : [],
        userIds.length ? db.select({
          id: userDocuments.id, userId: userDocuments.userId, documentType: userDocuments.documentType,
          verificationStatus: userDocuments.verificationStatus, expiryDate: userDocuments.expiryDate,
        }).from(userDocuments).where(inArray(userDocuments.userId, userIds)) : [],
      ]);

      const vehicleById = new Map(vehicleRows.map((v) => [v.id, v]));
      const profileById = new Map(profileRows.map((p) => [p.id, p]));
      const userById = new Map(userRows.map((u) => [u.id, u]));

      res.json(rows.map((r) => {
        const profile = profileById.get(r.ownerId);
        const owner = profile ? userById.get(profile.userId) : undefined;
        const reviewer = r.reviewerId ? userById.get(r.reviewerId) : undefined;
        return {
          ...r,
          vehicle: vehicleById.get(r.vehicleId) ?? null,
          owner: owner ? { ...owner, documents: docRows.filter((d) => d.userId === owner.id) } : null,
          ownerName: owner?.name ?? "Unknown host",
          ownerEmail: owner?.email ?? "",
          reviewerName: reviewer?.name ?? null,
        };
      }));
    } catch (error) {
      console.error("list verifications failed:", error);
      res.status(500).json({ error: "Failed to fetch verifications" });
    }
  });

  app.patch("/api/admin/verifications/:id/decision", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const { status, reviewNotes, rejectionReason } = req.body ?? {};
    if (!["approved", "rejected", "pending"].includes(status)) {
      return res.status(400).json({ error: "status must be approved, rejected or pending" });
    }
    if (status === "rejected" && !String(rejectionReason ?? "").trim()) {
      return res.status(400).json({ error: "Give the host a reason for the rejection" });
    }
    try {
      const existing = await storage.getVerification(req.params.id);
      if (!existing) return res.status(404).json({ error: "Verification not found" });

      const verification = await storage.updateVerification(req.params.id, {
        status,
        reviewerId: status === "pending" ? null : req.user!.id,
        reviewNotes: reviewNotes?.trim() || null,
        rejectionReason: status === "rejected" ? String(rejectionReason).trim() : null,
        decidedAt: status === "pending" ? null : new Date(),
      } as any);

      const listingStatus = status === "approved" ? "active" : status === "rejected" ? "rejected" : "pending";
      await storage.updateVehicle(existing.vehicleId, { isAvailable: status === "approved" } as any);
      await db.update(ownerVehicles).set({ listingStatus, updatedAt: new Date() })
        .where(and(eq(ownerVehicles.vehicleId, existing.vehicleId), eq(ownerVehicles.ownerId, existing.ownerId)));

      const vehicle = await storage.getVehicle(existing.vehicleId);
      const [profile] = await db.select().from(ownerProfiles).where(eq(ownerProfiles.id, existing.ownerId));
      const owner = profile ? await storage.getUser(profile.userId) : undefined;
      const vehicleName = vehicle?.name ?? "your vehicle";

      if (owner && status !== "pending") {
        if (status === "approved") {
          await notify(owner.id, "listing_approved", "Listing approved", `${vehicleName} is approved and live on Rush.`, "/host/dashboard");
          sendVehicleVerificationApprovedEmail(owner.email, owner.name, vehicleName).catch((e) => console.error("approval email failed:", e));
        } else {
          await notify(owner.id, "listing_rejected", "Listing needs changes", `${vehicleName} wasn't approved: ${rejectionReason}`, "/host/dashboard");
          sendVehicleVerificationRejectedEmail(owner.email, owner.name, vehicleName, rejectionReason).catch((e) => console.error("rejection email failed:", e));
        }
      }

      const verb = status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Reopened";
      await audit(actor(req), `verification.${status}`, `${verb} listing for ${vehicleName}${owner ? ` (host ${owner.email})` : ""}${status === "rejected" ? `: ${rejectionReason}` : ""}`, { type: "vehicle", id: existing.vehicleId });
      res.json(verification);
    } catch (error) {
      console.error("verification decision failed:", error);
      res.status(500).json({ error: "Failed to update verification" });
    }
  });

  // ── User documents ──────────────────────────────────────────────────────
  app.get("/api/admin/user-documents", requireAdmin, async (req, res: Response) => {
    try {
      const status = typeof req.query.status === "string" ? req.query.status : "";
      const type = typeof req.query.type === "string" ? req.query.type : "";
      const userId = typeof req.query.userId === "string" ? req.query.userId : "";
      const conds = [];
      if (status && status !== "all") {
        if (status === "expiring") {
          conds.push(eq(userDocuments.verificationStatus, "approved"));
          conds.push(sql`${userDocuments.expiryDate} IS NOT NULL AND ${userDocuments.expiryDate} <= ${new Date(Date.now() + 30 * 864e5)}`);
        } else conds.push(eq(userDocuments.verificationStatus, status));
      }
      if (type) conds.push(eq(userDocuments.documentType, type));
      if (userId) conds.push(eq(userDocuments.userId, userId));

      const rows = await db.select({
        id: userDocuments.id, userId: userDocuments.userId, documentType: userDocuments.documentType,
        documentUrl: userDocuments.documentUrl, fileName: userDocuments.fileName, mimeType: userDocuments.mimeType,
        verificationStatus: userDocuments.verificationStatus, reviewerId: userDocuments.reviewerId,
        reviewNotes: userDocuments.reviewNotes, expiryDate: userDocuments.expiryDate,
        submittedAt: userDocuments.submittedAt, reviewedAt: userDocuments.reviewedAt, createdAt: userDocuments.createdAt,
        userName: users.name, userEmail: users.email,
      }).from(userDocuments)
        .innerJoin(users, eq(users.id, userDocuments.userId))
        .where(conds.length ? and(...conds) : undefined)
        .orderBy(desc(userDocuments.submittedAt));

      const reviewerIds = [...new Set(rows.map((r) => r.reviewerId).filter(Boolean) as string[])];
      const reviewers = reviewerIds.length
        ? await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, reviewerIds)) : [];
      const reviewerById = new Map(reviewers.map((r) => [r.id, r.name]));
      const now = Date.now();

      res.json(rows.map((r) => ({
        ...r,
        hasFile: Boolean(r.documentUrl),
        documentUrl: undefined,
        reviewerName: r.reviewerId ? reviewerById.get(r.reviewerId) ?? null : null,
        isExpired: r.expiryDate ? new Date(r.expiryDate).getTime() < now : false,
      })));
    } catch (error) {
      console.error("list documents failed:", error);
      res.status(500).json({ error: "Failed to fetch documents" });
    }
  });

  app.post("/api/admin/user-documents", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const { userId, documentType, documentData, fileName, mimeType, expiryDate, approve, notes } = req.body ?? {};
    if (!userId || !DOCUMENT_TYPES[documentType]) {
      return res.status(400).json({ error: `Choose a user and a document type (${Object.keys(DOCUMENT_TYPES).join(", ")})` });
    }
    if (!documentData || !mimeType) return res.status(400).json({ error: "Attach the document file" });
    try {
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ error: "User not found" });
      const stored = await storeDocumentFile(documentData, mimeType);
      if ("error" in stored) return res.status(400).json({ error: stored.error });

      const approved = approve === true;
      const doc = await storage.createUserDocument({
        userId, documentType, documentUrl: stored.url, documentData: null,
        fileName: String(fileName || "document").slice(0, 200), mimeType,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        verificationStatus: approved ? "approved" : "pending",
        reviewerId: approved ? req.user!.id : null,
        reviewedAt: approved ? new Date() : null,
        reviewNotes: notes?.trim() || "Uploaded by an admin",
        submittedAt: new Date(),
      } as any);

      await audit(actor(req), "document.uploaded", `Uploaded ${DOCUMENT_TYPES[documentType]} for ${user.email}${approved ? " (approved)" : ""}`, { type: "document", id: doc.id });
      res.status(201).json(doc);
    } catch (error) {
      console.error("admin document upload failed:", error);
      res.status(500).json({ error: "Failed to upload document" });
    }
  });

  app.patch("/api/admin/user-documents/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const { verificationStatus, reviewNotes, expiryDate } = req.body ?? {};
    if (verificationStatus !== undefined && !["approved", "rejected", "pending"].includes(verificationStatus)) {
      return res.status(400).json({ error: "verificationStatus must be approved, rejected or pending" });
    }
    if (verificationStatus === "rejected" && !String(reviewNotes ?? "").trim()) {
      return res.status(400).json({ error: "Tell the user why the document was rejected" });
    }
    if (expiryDate && isNaN(new Date(expiryDate).getTime())) {
      return res.status(400).json({ error: "expiryDate is not a valid date" });
    }
    try {
      const existing = await storage.getUserDocumentById(req.params.id);
      if (!existing) return res.status(404).json({ error: "Document not found" });

      const updates: Record<string, unknown> = {};
      if (verificationStatus !== undefined) {
        updates.verificationStatus = verificationStatus;
        updates.reviewerId = verificationStatus === "pending" ? null : req.user!.id;
        updates.reviewedAt = verificationStatus === "pending" ? null : new Date();
      }
      if (reviewNotes !== undefined) updates.reviewNotes = String(reviewNotes).trim() || null;
      if (expiryDate !== undefined) updates.expiryDate = expiryDate ? new Date(expiryDate) : null;

      const doc = await storage.updateUserDocument(req.params.id, updates as any);
      if (!doc) return res.status(404).json({ error: "Document not found" });

      const label = DOCUMENT_TYPES[doc.documentType] ?? doc.documentType.replace(/_/g, " ");
      if (verificationStatus === "approved" || verificationStatus === "rejected") {
        await notify(
          doc.userId,
          `document_${verificationStatus}`,
          verificationStatus === "approved" ? "Document approved" : "Document rejected",
          verificationStatus === "approved"
            ? `Your ${label.toLowerCase()} was approved.`
            : `Your ${label.toLowerCase()} was rejected: ${reviewNotes}. Please upload a new copy.`,
          "/profile",
        );
      }
      const user = await storage.getUser(doc.userId);
      const what = verificationStatus ? `${verificationStatus === "pending" ? "Reopened" : verificationStatus === "approved" ? "Approved" : "Rejected"} ` : "Updated ";
      await audit(actor(req), `document.${verificationStatus ?? "updated"}`, `${what}${label} for ${user?.email ?? doc.userId}`, { type: "document", id: doc.id });
      res.json(doc);
    } catch (error) {
      console.error("document review failed:", error);
      res.status(500).json({ error: "Failed to update document" });
    }
  });

  app.delete("/api/admin/user-documents/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const doc = await storage.getUserDocumentById(req.params.id);
      if (!doc) return res.status(404).json({ error: "Document not found" });
      await storage.deleteUserDocument(doc.id);
      removeDocumentFile(doc.documentUrl);
      const user = await storage.getUser(doc.userId);
      await audit(actor(req), "document.deleted", `Deleted ${DOCUMENT_TYPES[doc.documentType] ?? doc.documentType} for ${user?.email ?? doc.userId}`, { type: "document", id: doc.id });
      res.json({ success: true });
    } catch (error) {
      console.error("delete document failed:", error);
      res.status(500).json({ error: "Failed to delete document" });
    }
  });

  // Document files are private: only the owner or an admin can download them.
  app.get("/api/documents/:id/file", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const doc = await storage.getUserDocumentById(req.params.id);
      if (!doc) return res.status(404).json({ error: "Document not found" });
      if (doc.userId !== req.user!.id && !(await isActiveAdmin(req, "user-documents"))) return res.status(403).json({ error: "Access denied" });
      if (!doc.documentUrl?.startsWith("/uploads/documents/")) return res.status(404).json({ error: "No file attached" });
      const file = path.join(DOCS_DIR, path.basename(doc.documentUrl));
      if (!fs.existsSync(file)) return res.status(404).json({ error: "File is missing from storage" });
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("Content-Type", doc.mimeType || "application/octet-stream");
      res.setHeader("Content-Disposition", `inline; filename="${(doc.fileName || "document").replace(/[^\w.\- ]/g, "_")}"`);
      fs.createReadStream(file).pipe(res);
    } catch (error) {
      console.error("document download failed:", error);
      res.status(500).json({ error: "Failed to load document" });
    }
  });

  // ── Service areas ───────────────────────────────────────────────────────
  app.get("/api/service-areas", async (_req, res: Response) => {
    try {
      res.json(await db.select().from(serviceAreas).where(eq(serviceAreas.isActive, true)).orderBy(serviceAreas.stateCode, serviceAreas.city));
    } catch {
      res.status(500).json({ error: "Failed to fetch service areas" });
    }
  });

  app.get("/api/admin/service-areas", requireAdmin, async (_req, res: Response) => {
    try {
      const [areas, vehicleRows] = await Promise.all([
        db.select().from(serviceAreas).orderBy(serviceAreas.stateCode, serviceAreas.city),
        db.select({ address: vehicles.locationAddress, isAvailable: vehicles.isAvailable }).from(vehicles),
      ]);
      res.json(areas.map((a) => {
        const matches = vehicleRows.filter((v) => v.address.toLowerCase().includes(a.city.toLowerCase()));
        return { ...a, vehicleCount: matches.length, liveVehicleCount: matches.filter((v) => v.isAvailable).length };
      }));
    } catch (error) {
      console.error("list areas failed:", error);
      res.status(500).json({ error: "Failed to fetch service areas" });
    }
  });

  app.post("/api/admin/service-areas", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const parsed = areaSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: zodMessage(parsed.error) });
    try {
      const dupe = await db.select({ city: serviceAreas.city }).from(serviceAreas)
        .where(and(ilike(serviceAreas.city, parsed.data.city), eq(serviceAreas.stateCode, parsed.data.stateCode)));
      if (dupe.length) return res.status(409).json({ error: `${dupe[0].city}, ${parsed.data.stateCode} is already a service area` });
      const [area] = await db.insert(serviceAreas).values(parsed.data as any).returning();
      await audit(actor(req), "service_area.created", `Added service area ${area.city}, ${area.stateCode}${area.isActive ? "" : " (inactive)"}`, { type: "service_area", id: area.id });
      res.status(201).json(area);
    } catch (error) {
      console.error("create area failed:", error);
      res.status(500).json({ error: "Failed to create service area" });
    }
  });

  app.patch("/api/admin/service-areas/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const parsed = areaSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: zodMessage(parsed.error) });
    try {
      const data = Object.fromEntries(Object.entries(parsed.data).filter(([k]) => k in (req.body ?? {})));
      const [area] = await db.update(serviceAreas).set({ ...data, updatedAt: new Date() } as any).where(eq(serviceAreas.id, req.params.id)).returning();
      if (!area) return res.status(404).json({ error: "Service area not found" });
      const detail = Object.keys(data).length === 1 && "isActive" in data
        ? `${area.isActive ? "Activated" : "Paused"} ${area.city}, ${area.stateCode}`
        : `Edited ${area.city}, ${area.stateCode}`;
      await audit(actor(req), "service_area.updated", detail, { type: "service_area", id: area.id });
      res.json(area);
    } catch (error) {
      console.error("update area failed:", error);
      res.status(500).json({ error: "Failed to update service area" });
    }
  });

  app.delete("/api/admin/service-areas/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const [area] = await db.delete(serviceAreas).where(eq(serviceAreas.id, req.params.id)).returning();
      if (!area) return res.status(404).json({ error: "Service area not found" });
      await audit(actor(req), "service_area.deleted", `Removed service area ${area.city}, ${area.stateCode}`, { type: "service_area", id: area.id });
      res.json({ success: true });
    } catch (error) {
      console.error("delete area failed:", error);
      res.status(500).json({ error: "Failed to delete service area" });
    }
  });

  // ── Platform settings ───────────────────────────────────────────────────
  app.get("/api/admin/config", requireAdmin, (_req, res: Response) => {
    res.json(publicSettings());
  });

  app.put("/api/admin/config", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const body = { ...(req.body ?? {}) };
    // An empty password field means "keep the current one".
    for (const k of SECRET_SETTINGS) if (body[k] === "" || body[k] == null) delete body[k];
    const result = validateSettings(body);
    if ("error" in result) return res.status(400).json({ error: result.error });
    const before = getSettings();
    const changed = Object.keys(result.values).filter((k) => (before as any)[k] !== (result.values as any)[k]);
    if (changed.length === 0) return res.json(publicSettings());
    try {
      const saved = await saveSettings(result.values, req.user!.id);
      const shown = changed.map((k) => ((SECRET_SETTINGS as readonly string[]).includes(k) ? `${k} (changed)` : `${k}: ${(before as any)[k]} → ${(saved as any)[k]}`));
      await audit(actor(req), "config.updated", `Updated settings — ${shown.join("; ")}`, { type: "config" });
      res.json(publicSettings(saved));
    } catch (error) {
      console.error("save settings failed:", error);
      res.status(500).json({ error: "Failed to save settings" });
    }
  });

  app.post("/api/admin/config/test-email", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      await sendTestEmail(req.user!.email);
      res.json({ success: true, sentTo: req.user!.email });
    } catch (error: any) {
      res.status(400).json({ error: error?.message || "Sending failed" });
    }
  });

  // ── Audit log ───────────────────────────────────────────────────────────
  app.get("/api/admin/audit-log", requireAdmin, async (req, res: Response) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      const entity = typeof req.query.entity === "string" ? req.query.entity : "";
      const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 500);
      const offset = Math.max(Number(req.query.offset) || 0, 0);
      const conds = [];
      if (q) conds.push(or(ilike(auditLogs.detail, `%${q}%`), ilike(auditLogs.actorEmail, `%${q}%`), ilike(auditLogs.action, `%${q}%`)));
      if (entity) conds.push(eq(auditLogs.entityType, entity));
      const where = conds.length ? and(...conds) : undefined;
      const [items, [{ total }]] = await Promise.all([
        db.select().from(auditLogs).where(where).orderBy(desc(auditLogs.createdAt)).limit(limit).offset(offset),
        db.select({ total: sql<number>`count(*)::int` }).from(auditLogs).where(where),
      ]);
      res.json({ items, total });
    } catch (error) {
      console.error("audit log failed:", error);
      res.status(500).json({ error: "Failed to fetch audit log" });
    }
  });
}
