import type { Express, Request, Response } from "express";
import { createServer, type Server } from "node:http";
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { storage } from "./storage";
import {
  insertUserSchema,
  insertTripSchema,
  insertReviewSchema,
  insertPushTokenSchema,
} from "@shared/schema";
import * as bcrypt from "bcryptjs";
import { migrateToDevState } from "./seedIfEmpty";
import {
  createPayPalOrder,
  capturePayPalOrder,
  getPayPalClientId,
  refundPayPalCapture,
} from "./paypalClient";
import { db } from "./db";
import { userCredits } from "@shared/schema";
import { buildQuote, isVehicleFree, QuoteError, hostPayoutFor } from "./pricing";
import { changeTripStatus, markTripPaid, refundTrip, tripRole, TripChangeError } from "./trips";
import {
  sendBookingConfirmationEmail,
  sendSupportNotificationEmail,
  sendNewBookingNotificationToOwner,
  sendVehicleVerificationApprovedEmail,
  sendVehicleVerificationRejectedEmail,
  sendTripCompletedEmail,
  sendPasswordResetEmail,
} from "./email";
import { requireAuth, requireAdmin, signToken, verifyToken, forgetCachedUser, type AuthenticatedRequest } from "./middleware";
import { loginResponse, registerSecurityRoutes } from "./security";
import { notify, notifyAdmins } from "./notify";
import { findUserByReferralCode, registerFeatureRoutes } from "./features";
import { previewUserDelete, deleteUserWithRecords, PaidTripsError } from "./userDelete";
import { registerSalesRoutes } from "./sales";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { registerAdminRoutes, storeDocumentFile, DOCUMENT_TYPES } from "./admin";
import { audit, getSettings } from "./platform";

const APPLE_JWKS = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));

const MIN_PASSWORD_LENGTH = 8;
const MAX_MESSAGE_LENGTH = 2000;

const ALLOWED_IMAGE_MAGIC: Record<string, Buffer> = {
  jpg:  Buffer.from([0xff, 0xd8, 0xff]),
  png:  Buffer.from([0x89, 0x50, 0x4e, 0x47]),
  webp: Buffer.from([0x52, 0x49, 0x46, 0x46]),
  gif:  Buffer.from([0x47, 0x49, 0x46, 0x38]),
};

function validateImageMagicBytes(buffer: Buffer, ext: string): boolean {
  const magic = ALLOWED_IMAGE_MAGIC[ext];
  if (!magic) return false;
  return buffer.slice(0, magic.length).equals(magic);
}

const APP_BASE_URL = process.env.APP_BASE_URL || process.env.REPLIT_DEV_DOMAIN
  ? `https://${process.env.REPLIT_DEV_DOMAIN}`
  : "https://localhost:5000";

export async function registerRoutes(app: Express): Promise<Server> {
  registerSecurityRoutes(app);
  registerAdminRoutes(app);
  registerFeatureRoutes(app);
  registerSalesRoutes(app);

  // ==================== PUBLIC ROUTES ====================

  app.get("/api/vehicles", async (req: Request, res: Response) => {
    try {
      const {
        fuelType,
        transmission,
        minPrice,
        maxPrice,
        type,
        minSeats,
        features,
        lat,
        lng,
        radius,
      } = req.query;

      if (
        fuelType ||
        transmission ||
        minPrice ||
        maxPrice ||
        type ||
        minSeats ||
        features ||
        (lat && lng)
      ) {
        const filters: any = {};
        if (fuelType) filters.fuelType = fuelType as string;
        if (transmission) filters.transmission = transmission as string;
        if (minPrice) filters.minPrice = parseFloat(minPrice as string);
        if (maxPrice) filters.maxPrice = parseFloat(maxPrice as string);
        if (type) filters.type = type as string;
        if (minSeats) filters.minSeats = parseInt(minSeats as string);
        if (features) filters.features = (features as string).split(",");
        if (lat && lng) {
          filters.lat = parseFloat(lat as string);
          filters.lng = parseFloat(lng as string);
          filters.radius = radius ? parseFloat(radius as string) : 50;
        }

        const vehicles = await storage.getFilteredVehicles(filters);
        return res.json(vehicles);
      }

      const vehicles = await storage.getAvailableVehicles();
      res.json(vehicles);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch vehicles" });
    }
  });

  app.get("/api/vehicles/:id", async (req: Request, res: Response) => {
    try {
      const vehicle = await storage.getVehicle(req.params.id);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      res.json(vehicle);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch vehicle" });
    }
  });

  app.get("/api/vehicles/:id/reviews", async (req: Request, res: Response) => {
    try {
      const reviews = await storage.getReviewsByVehicle(req.params.id);
      res.json(reviews);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch reviews" });
    }
  });

  app.get(
    "/api/vehicles/:id/availability",
    async (req: Request, res: Response) => {
      try {
        const { startDate, endDate } = req.query;
        if (!startDate || !endDate) {
          return res
            .status(400)
            .json({ error: "Start and end dates are required" });
        }
        const slots = await storage.getAvailabilitySlots(
          req.params.id,
          new Date(startDate as string),
          new Date(endDate as string),
        );
        res.json(slots);
      } catch (error) {
        res.status(500).json({ error: "Failed to fetch availability" });
      }
    },
  );

  app.post(
    "/api/vehicles/:id/availability/check",
    async (req: Request, res: Response) => {
      try {
        const { startDate, endDate } = req.body;
        if (!startDate || !endDate) {
          return res
            .status(400)
            .json({ error: "Start and end dates are required" });
        }
        const isAvailable = await storage.checkAvailability(
          req.params.id,
          new Date(startDate),
          new Date(endDate),
        );
        res.json({ available: isAvailable });
      } catch (error) {
        res.status(500).json({ error: "Failed to check availability" });
      }
    },
  );

  app.post("/api/trips/quote", async (req: Request, res: Response) => {
    try {
      const { vehicleId, startDate, endDate, includeInsurance, promoCode, useCredit } = req.body ?? {};
      if (!vehicleId || !startDate || !endDate) {
        return res.status(400).json({ error: "vehicleId, startDate, and endDate are required" });
      }
      const vehicle = await storage.getVehicle(vehicleId);
      if (!vehicle) return res.status(404).json({ error: "Vehicle not found" });

      // Signed-in renters get their promo limits, referral welcome and credit balance applied.
      let userId: string | null = null;
      const auth = req.headers.authorization;
      if (auth?.startsWith("Bearer ")) {
        try { userId = verifyToken(auth.slice(7)).id; } catch { /* anonymous quote */ }
      }

      const start = new Date(startDate);
      const end = new Date(endDate);
      const quote = await buildQuote({ vehicle, start, end, includeInsurance: !!includeInsurance, promoCode, userId, useCredit: !!useCredit });
      quote.available = vehicle.isAvailable !== false && (await isVehicleFree(vehicleId, start, end));
      res.json({ ...quote, vehicle: { id: vehicle.id, name: vehicle.name, imageUrl: vehicle.imageUrl } });
    } catch (error) {
      if (error instanceof QuoteError) return res.status(error.status).json({ error: error.message });
      res.status(500).json({ error: "Failed to generate quote" });
    }
  });

  // ==================== AUTH ROUTES ====================

  app.post("/api/auth/register", async (req: Request, res: Response) => {
    try {
      const { email, name, password, referralCode } = req.body;

      if (!email || !name || !password) {
        return res.status(400).json({ error: "Email, name, and password are required" });
      }

      if (password.length < MIN_PASSWORD_LENGTH) {
        return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
      }

      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ error: "Email already registered" });
      }

      const hashedPassword = await bcrypt.hash(password, 12);
      let user = await storage.createUser({ email, name, password: hashedPassword });

      // Signed up through a friend's invite link.
      if (typeof referralCode === "string" && referralCode.trim()) {
        const referrer = await findUserByReferralCode(referralCode);
        if (referrer && referrer.id !== user.id) {
          user = (await storage.updateUser(user.id, { referredBy: referrer.id } as any)) ?? user;
        }
      }

      res.status(201).json(loginResponse(user));
    } catch (error) {
      res.status(500).json({ error: "Failed to register user" });
    }
  });

  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const user = await storage.getUserByEmail(email);
      if (!user) {
        await bcrypt.hash("dummy", 12);
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      res.json(loginResponse(user));
    } catch (error) {
      res.status(500).json({ error: "Failed to login" });
    }
  });

  app.post("/api/auth/social", async (req: Request, res: Response) => {
    try {
      const { provider, token, name: clientName } = req.body;

      if (!provider || !token) {
        return res.status(400).json({ error: "Provider and token are required" });
      }

      if (!["apple", "google"].includes(provider)) {
        return res.status(400).json({ error: "Invalid provider" });
      }

      let verifiedEmail: string | null = null;
      let verifiedName: string | null = clientName || null;

      if (provider === "google") {
        const googleRes = await fetch(
          "https://www.googleapis.com/oauth2/v3/userinfo",
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (!googleRes.ok) {
          return res.status(401).json({ error: "Invalid Google token" });
        }
        const googleUser = (await googleRes.json()) as {
          email?: string;
          name?: string;
          sub?: string;
          aud?: string;
        };
        if (!googleUser.sub || !googleUser.email) {
          return res.status(401).json({ error: "Invalid Google token claims" });
        }
        verifiedEmail = googleUser.email;
        verifiedName = verifiedName || googleUser.name || null;
      } else if (provider === "apple") {
        try {
          const { payload } = await jwtVerify(token, APPLE_JWKS, {
            issuer: "https://appleid.apple.com",
          });
          if (!payload.sub || !payload.email) {
            return res.status(401).json({ error: "Invalid Apple token claims" });
          }
          verifiedEmail = payload.email as string;
        } catch {
          return res.status(401).json({ error: "Failed to verify Apple token" });
        }
      }

      if (!verifiedEmail) {
        return res.status(400).json({ error: "Could not verify email from provider" });
      }

      let user = await storage.getUserByEmail(verifiedEmail);

      if (!user) {
        const randomPassword = await bcrypt.hash(
          crypto.randomBytes(32).toString("hex"),
          12,
        );
        user = await storage.createUser({
          email: verifiedEmail,
          name: verifiedName || verifiedEmail.split("@")[0],
          password: randomPassword,
        });
      }

      res.json(loginResponse(user));
    } catch (error) {
      res.status(500).json({ error: "Social authentication failed" });
    }
  });

  app.post("/api/auth/change-password", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const userId = req.user!.id;

      if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: "Current password and new password are required" });
      }

      if (newPassword.length < MIN_PASSWORD_LENGTH) {
        return res.status(400).json({ error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters` });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const isValidPassword = await bcrypt.compare(currentPassword, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ error: "Current password is incorrect" });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 12);
      await storage.updateUser(userId, { password: hashedPassword });

      res.json({ message: "Password changed successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to change password" });
    }
  });

  app.post("/api/auth/forgot-password", async (req: Request, res: Response) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      const user = await storage.getUserByEmail(email);
      if (user) {
        const token = crypto.randomBytes(32).toString("hex");
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
        await storage.createPasswordResetToken(user.id, token, expiresAt);
        const baseUrl = process.env.APP_BASE_URL ||
          (process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : "");
        const resetLink = `${baseUrl}/reset-password?token=${token}`;
        await sendPasswordResetEmail(user.email, user.name, resetLink);
      }

      res.json({
        message: "If an account exists with that email, a password reset link has been sent.",
      });
    } catch (error) {
      res
        .status(500)
        .json({ error: "Failed to process password reset request" });
    }
  });

  app.post("/api/auth/reset-password", async (req: Request, res: Response) => {
    try {
      const { token, newPassword } = req.body;

      if (!token || !newPassword) {
        return res.status(400).json({ error: "Token and new password are required" });
      }

      if (newPassword.length < MIN_PASSWORD_LENGTH) {
        return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
      }

      const resetToken = await storage.getPasswordResetToken(token);
      if (!resetToken) {
        return res.status(400).json({ error: "Invalid or expired reset token" });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 12);
      await storage.updateUser(resetToken.userId, { password: hashedPassword });
      await storage.markTokenUsed(token);

      res.json({ message: "Password has been reset successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to reset password" });
    }
  });

  // ==================== AUTHENTICATED USER ROUTES ====================

  app.get("/api/users/:id/trips", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (req.user!.id !== req.params.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const trips = await storage.getTripsByUser(req.params.id);
      res.json(trips);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch trips" });
    }
  });

  // Book a trip. The price is always calculated here; anything the browser sends about cost is ignored.
  app.post("/api/trips", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { vehicleId, startDate, endDate, includeInsurance, promoCode, useCredit } = req.body ?? {};
      if (!vehicleId || !startDate || !endDate) {
        return res.status(400).json({ error: "vehicleId, startDate, and endDate are required" });
      }
      const userId = req.user!.id;
      const vehicle = await storage.getVehicle(vehicleId);
      if (!vehicle || vehicle.isAvailable === false) return res.status(404).json({ error: "This car isn't available to book" });

      if (getSettings().requireDocumentsToBook) {
        const me = await storage.getUser(userId);
        const docs = await storage.getUserDocuments(userId);
        const hasLicense = me?.identityStatus === "verified" || docs.some(
          (d) => d.documentType === "drivers_license" && d.verificationStatus === "approved" &&
            (!d.expiryDate || new Date(d.expiryDate).getTime() > Date.now()),
        );
        if (!hasLicense) {
          return res.status(403).json({ error: "Verify your identity or upload your driver's license in your profile before booking.", code: "documents_required" });
        }
      }

      const start = new Date(startDate);
      const end = new Date(endDate);
      const quote = await buildQuote(
        { vehicle, start, end, includeInsurance: !!includeInsurance, promoCode, userId, useCredit: !!useCredit },
        { strictPromo: true },
      );
      if (!(await isVehicleFree(vehicleId, start, end))) {
        return res.status(409).json({ error: "Someone just booked this car for those times. Try different dates." });
      }

      const trip = await storage.createTrip({
        userId,
        vehicleId,
        startDate: start,
        endDate: end,
        status: "awaiting_payment",
        baseCost: quote.baseCost,
        insuranceCost: quote.insuranceCost,
        serviceFee: quote.serviceFee,
        discountAmount: quote.discount?.amount ?? null,
        promoCode: quote.discount?.code ?? null,
        creditApplied: Number(quote.creditApplied) > 0 ? quote.creditApplied : null,
        totalCost: quote.totalCost,
        pickupLocation: vehicle.locationAddress,
      } as any);

      if (Number(quote.creditApplied) > 0) {
        await db.insert(userCredits).values({ userId, amount: (-Number(quote.creditApplied)).toFixed(2), reason: "trip_payment", tripId: trip.id });
      }
      // Fully covered by credit: nothing to pay.
      if (Number(quote.totalCost) === 0) {
        const paid = await markTripPaid(trip.id);
        return res.status(201).json({ ...paid, paymentRequired: false });
      }
      res.status(201).json({ ...trip, paymentRequired: true });
    } catch (error) {
      if (error instanceof QuoteError) return res.status(error.status).json({ error: error.message });
      console.error("Create trip failed:", error);
      res.status(500).json({ error: "Failed to create trip" });
    }
  });

  // Status changes only. Who may do what is decided in server/trips.ts.
  app.patch("/api/trips/:id", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const trip = await storage.getTrip(req.params.id);
      if (!trip) return res.status(404).json({ error: "Trip not found" });
      const role = await tripRole(trip, req.user!);
      if (!role) return res.status(403).json({ error: "Access denied" });
      const next = String(req.body?.status ?? "");
      if (!next) return res.status(400).json({ error: "status is required" });
      const updated = await changeTripStatus(trip, next, role, { id: req.user!.id, email: req.user!.email });
      res.json(updated);
    } catch (error) {
      if (error instanceof TripChangeError) return res.status(error.status).json({ error: error.message });
      console.error("Update trip failed:", error);
      res.status(500).json({ error: "Failed to update trip" });
    }
  });

  // Current user's trips (renter), newest first, enriched with the vehicle
  app.get("/api/trips", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const trips = await storage.getTripsByUser(req.user!.id);
      const enriched = await Promise.all(
        trips.map(async (t) => ({ ...t, vehicle: (await storage.getVehicle(t.vehicleId)) || null })),
      );
      enriched.sort((a, b) => new Date(b.createdAt as any).getTime() - new Date(a.createdAt as any).getTime());
      res.json(enriched);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch trips" });
    }
  });

  // Incoming bookings for a host's vehicles (read view)
  app.get("/api/owner/:ownerId/bookings", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const me = await storage.getOwnerProfile(req.user!.id);
      if (me?.id !== req.params.ownerId && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const owned = await storage.getOwnerVehicles(req.params.ownerId);
      const vehicleIds = new Set(owned.map((o) => o.vehicleId));
      const all = await storage.getAllTrips();
      const mine = all.filter((t) => vehicleIds.has(t.vehicleId) && !["awaiting_payment", "expired"].includes(t.status));
      const enriched = await Promise.all(
        mine.map(async (t) => {
          const renter = await storage.getUser(t.userId);
          return {
            ...t,
            vehicle: (await storage.getVehicle(t.vehicleId)) || null,
            renterName: renter?.name || "Renter",
            hostPayout: hostPayoutFor(t).toFixed(2),
          };
        }),
      );
      enriched.sort((a, b) => new Date(b.createdAt as any).getTime() - new Date(a.createdAt as any).getTime());
      res.json(enriched);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch bookings" });
    }
  });

  // Self profile update (renter editing their own account)
  app.patch("/api/users/:id", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (req.params.id !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const updates: Record<string, any> = {};
      for (const k of ["name", "phone", "avatarIndex", "avatarUrl"]) {
        if (k in req.body) updates[k] = req.body[k];
      }
      const updated = await storage.updateUser(req.params.id, updates);
      if (!updated) return res.status(404).json({ error: "User not found" });
      const { password, ...safe } = updated as any;
      res.json(safe);
    } catch (error) {
      res.status(500).json({ error: "Failed to update profile" });
    }
  });

  app.get("/api/users/:id/favorites", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (req.user!.id !== req.params.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const favorites = await storage.getFavoritesByUser(req.params.id);
      res.json(favorites);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch favorites" });
    }
  });

  app.post("/api/favorites", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { userId, vehicleId } = req.body;
      if (userId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const favorite = await storage.addFavorite({ userId, vehicleId });
      res.status(201).json(favorite);
    } catch (error) {
      res.status(500).json({ error: "Failed to add favorite" });
    }
  });

  app.delete(
    "/api/favorites/:userId/:vehicleId",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        if (req.params.userId !== req.user!.id && !req.user!.isAdmin) {
          return res.status(403).json({ error: "Access denied" });
        }
        await storage.removeFavorite(req.params.userId, req.params.vehicleId);
        res.status(204).send();
      } catch (error) {
        res.status(500).json({ error: "Failed to remove favorite" });
      }
    },
  );

  app.get("/api/users/:id/reviews", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (req.user!.id !== req.params.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const reviews = await storage.getReviewsByUser(req.params.id);
      res.json(reviews);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch reviews" });
    }
  });

  app.post("/api/reviews", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const reviewData = insertReviewSchema.parse(req.body);
      if (reviewData.userId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const review = await storage.createReview(reviewData);
      res.status(201).json(review);
    } catch (error) {
      res.status(500).json({ error: "Failed to create review" });
    }
  });

  app.get(
    "/api/user/:userId/documents",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        if (req.params.userId !== req.user!.id && !req.user!.isAdmin) {
          return res.status(403).json({ error: "Access denied" });
        }
        const docs = await storage.getUserDocuments(req.params.userId);
        res.json(docs);
      } catch (error) {
        res.status(500).json({ error: "Failed to fetch user documents" });
      }
    },
  );

  app.post("/api/user/documents", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const {
        userId,
        documentType,
        documentData,
        fileName,
        mimeType,
        expiryDate,
      } = req.body;

      if (!userId || !documentType) {
        return res.status(400).json({ error: "Missing required fields: userId, documentType" });
      }

      if (userId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }

      if (!DOCUMENT_TYPES[documentType]) {
        return res.status(400).json({
          error: `Invalid documentType. Must be one of: ${Object.keys(DOCUMENT_TYPES).join(", ")}`,
        });
      }

      let documentUrl: string | null = null;
      if (documentData) {
        const stored = await storeDocumentFile(documentData, mimeType);
        if ("error" in stored) return res.status(400).json({ error: stored.error });
        documentUrl = stored.url;
      }

      const doc = await storage.createUserDocument({
        userId,
        documentType,
        documentUrl,
        documentData: null,
        fileName: fileName || null,
        mimeType: mimeType || null,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        verificationStatus: "pending",
        submittedAt: new Date(),
      });

      await notifyAdmins("operations", {
        type: "document_submitted", title: "New document to review",
        body: `A ${String(documentType).replace(/_/g, " ")} was uploaded.`, link: "/admin/documents",
      });
      res.status(201).json(doc);
    } catch (error) {
      res.status(500).json({ error: "Failed to upload document" });
    }
  });

  app.delete("/api/user/documents/:id", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const doc = await storage.getUserDocumentById(req.params.id);
      if (!doc) {
        return res.status(404).json({ error: "Document not found" });
      }
      if (doc.userId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      await storage.deleteUserDocument(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete document" });
    }
  });

  // ==================== PUSH NOTIFICATIONS ====================


  // -- Notifications --
  app.get("/api/notifications", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const items = await storage.getNotifications(req.user!.id);
      res.json(items);
    } catch { res.status(500).json({ error: "Failed to fetch notifications" }); }
  });

  app.get("/api/notifications/unread-count", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const count = await storage.getUnreadNotificationCount(req.user!.id);
      res.json({ count });
    } catch { res.status(500).json({ error: "Failed to fetch count" }); }
  });

  app.patch("/api/notifications/read-all", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      await storage.markAllNotificationsRead(req.user!.id);
      res.json({ success: true });
    } catch { res.status(500).json({ error: "Failed to mark read" }); }
  });

  app.patch("/api/notifications/:id/read", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      await storage.markNotificationRead(req.params.id, req.user!.id);
      res.json({ success: true });
    } catch { res.status(500).json({ error: "Failed to mark read" }); }
  });

  app.post(
    "/api/notifications/register",
    requireAuth,
    async (req: Request, res: Response) => {
      try {
        const tokenData = insertPushTokenSchema.parse(req.body);
        const token = await storage.registerPushToken(tokenData);
        res.status(201).json(token);
      } catch (error) {
        res.status(500).json({ error: "Failed to register push token" });
      }
    },
  );

  app.post(
    "/api/notifications/deactivate",
    requireAuth,
    async (req: Request, res: Response) => {
      try {
        const { token } = req.body;
        await storage.deactivatePushToken(token);
        res.status(204).send();
      } catch (error) {
        res.status(500).json({ error: "Failed to deactivate token" });
      }
    },
  );

  // ==================== OWNER ROUTES ====================

  app.get("/api/owner/profile", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = (req.query.userId as string) || req.user!.id;
      if (userId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const profile = await storage.getOwnerProfile(userId);
      res.json(profile || null);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch owner profile" });
    }
  });

  app.post("/api/owner/profile", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { userId, bio } = req.body;
      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }
      if (userId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }

      const existingProfile = await storage.getOwnerProfile(userId);
      if (existingProfile) {
        return res.status(400).json({ error: "Owner profile already exists" });
      }

      const profile = await storage.createOwnerProfile({ userId, bio });
      res.status(201).json(profile);
    } catch (error) {
      res.status(500).json({ error: "Failed to create owner profile" });
    }
  });

  /** The caller's own owner profile, or null. Admins may act on any profile. */
  async function callerOwnerProfile(req: AuthenticatedRequest) {
    return (await storage.getOwnerProfile(req.user!.id)) || null;
  }

  /** Loads an owner_vehicles row and checks the caller owns it (or is an admin). */
  async function loadOwnedListing(req: AuthenticatedRequest, res: Response, ownerVehicleId: string) {
    const { db } = await import("./db");
    const { ownerVehicles } = await import("@shared/schema");
    const { eq } = await import("drizzle-orm");
    const [listing] = await db.select().from(ownerVehicles).where(eq(ownerVehicles.id, ownerVehicleId));
    if (!listing) {
      res.status(404).json({ error: "Listing not found" });
      return null;
    }
    if (!req.user!.isAdmin) {
      const profile = await callerOwnerProfile(req);
      if (!profile || profile.id !== listing.ownerId) {
        res.status(403).json({ error: "Access denied" });
        return null;
      }
    }
    return listing;
  }

  async function latestVerification(vehicleId: string, ownerId: string) {
    const all = await storage.getAllVerifications();
    return all.find((v) => v.vehicleId === vehicleId && v.ownerId === ownerId) || null;
  }

  app.patch("/api/owner/profile/:id", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const mine = await callerOwnerProfile(req);
      if (!req.user!.isAdmin && mine?.id !== req.params.id) {
        return res.status(403).json({ error: "Access denied" });
      }
      // Hosts may edit their bio and payout method; status and earnings are admin-controlled.
      const { bio, payoutMethod } = req.body ?? {};
      const updates: Record<string, unknown> = {};
      if (bio !== undefined) updates.bio = bio;
      if (payoutMethod !== undefined) updates.payoutMethod = payoutMethod;
      const profile = await storage.updateOwnerProfile(req.params.id, updates as any);
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }
      res.json(profile);
    } catch (error) {
      res.status(500).json({ error: "Failed to update owner profile" });
    }
  });

  app.get(
    "/api/owner/:ownerId/vehicles",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        if (!req.user!.isAdmin) {
          const mine = await callerOwnerProfile(req);
          if (mine?.id !== req.params.ownerId) return res.status(403).json({ error: "Access denied" });
        }
        const [ownerVehicles, verifications] = await Promise.all([
          storage.getOwnerVehicles(req.params.ownerId),
          storage.getAllVerifications(),
        ]);
        const enriched = await Promise.all(
          ownerVehicles.map(async (ov) => {
            const vehicle = await storage.getVehicle(ov.vehicleId);
            const verification = verifications.find(
              (v) => v.vehicleId === ov.vehicleId && v.ownerId === ov.ownerId,
            );
            return {
              ...ov,
              vehicle: vehicle || null,
              verificationStatus: verification?.status || null,
              verificationNotes: verification?.rejectionReason || verification?.reviewNotes || null,
            };
          }),
        );
        res.json(enriched);
      } catch (error) {
        res.status(500).json({ error: "Failed to fetch owner vehicles" });
      }
    },
  );

  app.post("/api/upload/avatar", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { data, mimeType } = req.body;
      if (!data) return res.status(400).json({ error: "No image data provided" });
      const extMap: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
      const ext = extMap[mimeType] || "jpg";
      const buffer = Buffer.from(data, "base64");
      if (buffer.length > 5 * 1024 * 1024) return res.status(400).json({ error: "Image must be under 5 MB" });
      const safeName = `avatar_${req.user!.id}_${Date.now()}.${ext}`;
      const avatarsDir = path.resolve(process.cwd(), "uploads", "avatars");
      fs.mkdirSync(avatarsDir, { recursive: true });
      await fs.promises.writeFile(path.join(avatarsDir, safeName), buffer);
      const avatarUrl = `/uploads/avatars/${safeName}`;
      await storage.updateUser(req.user!.id, { avatarUrl });
      res.json({ url: avatarUrl });
    } catch (error) {
      res.status(500).json({ error: "Failed to upload avatar" });
    }
  });

  app.post("/api/upload/vehicle-image", requireAuth, async (req: Request, res: Response) => {
    try {
      const { filename, data, mimeType } = req.body;
      if (!filename || !data || !mimeType) {
        return res.status(400).json({ error: "filename, data, and mimeType are required" });
      }
      const allowedMimeTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
      if (!allowedMimeTypes.includes(mimeType)) {
        return res.status(400).json({ error: "Only image files are allowed" });
      }
      const buffer = Buffer.from(data, "base64");
      if (buffer.length > 10 * 1024 * 1024) {
        return res.status(400).json({ error: "File size exceeds 10MB limit" });
      }
      const extMap: Record<string, string> = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp" };
      const ext = extMap[mimeType];
      if (!validateImageMagicBytes(buffer, ext)) {
        return res.status(400).json({ error: "File content does not match declared type" });
      }
      const uploadsDir = path.resolve(process.cwd(), "uploads", "vehicles");
      fs.mkdirSync(uploadsDir, { recursive: true });
      const safeName = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}.${ext}`;
      const filePath = path.join(uploadsDir, safeName);
      await fs.promises.writeFile(filePath, buffer);
      res.json({ url: `/uploads/vehicles/${safeName}` });
    } catch (error) {
      res.status(500).json({ error: "Failed to upload image" });
    }
  });

  app.post("/api/owner/vehicles", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { ownerId, vehicleData } = req.body ?? {};
      const mine = await callerOwnerProfile(req);
      if (!mine || (ownerId && ownerId !== mine.id && !req.user!.isAdmin)) {
        return res.status(403).json({ error: "Become a host before listing a vehicle" });
      }
      // Hosts set a daily rate and an hourly rate for shorter trips (defaults to daily ÷ 8).
      if (vehicleData && (vehicleData.pricePerHour === undefined || vehicleData.pricePerHour === "") && vehicleData.pricePerDay) {
        vehicleData.pricePerHour = (Number(vehicleData.pricePerDay) / 8).toFixed(2);
      }
      const required = ["brand", "model", "year", "type", "pricePerDay", "pricePerHour", "imageUrl", "seats", "fuelType", "transmission", "locationAddress"];
      const missing = required.filter((k) => vehicleData?.[k] === undefined || vehicleData?.[k] === "");
      if (missing.length) {
        return res.status(400).json({ error: `Missing: ${missing.join(", ")}` });
      }
      const price = Number(vehicleData.pricePerHour);
      const daily = Number(vehicleData.pricePerDay);
      if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(daily) || daily <= 0) {
        return res.status(400).json({ error: "Hourly and daily rates must be greater than 0" });
      }
      if (price > daily) {
        return res.status(400).json({ error: "The hourly rate can't be more than the daily rate" });
      }

      const vehicle = await storage.createVehicle({
        name: vehicleData.name || `${vehicleData.brand} ${vehicleData.model}`,
        brand: String(vehicleData.brand),
        model: String(vehicleData.model),
        year: Number(vehicleData.year),
        type: String(vehicleData.type).toLowerCase(),
        pricePerHour: price.toFixed(2),
        pricePerDay: daily.toFixed(2),
        imageUrl: String(vehicleData.imageUrl),
        seats: Number(vehicleData.seats),
        fuelType: String(vehicleData.fuelType).toLowerCase(),
        transmission: String(vehicleData.transmission).toLowerCase(),
        features: Array.isArray(vehicleData.features) ? vehicleData.features : [],
        locationAddress: String(vehicleData.locationAddress),
        locationLat: vehicleData.locationLat || null,
        locationLng: vehicleData.locationLng || null,
        isAvailable: false,
      } as any);

      const ownerVehicle = await storage.createOwnerVehicle({
        ownerId: mine.id,
        vehicleId: vehicle.id,
        listingStatus: "pending",
      });

      await storage.createVerification({
        vehicleId: vehicle.id,
        ownerId: mine.id,
        status: "pending",
      });

      await notifyAdmins("operations", {
        type: "listing_submitted", title: "New listing to review",
        body: `${vehicle.name} was submitted for review.`, link: "/admin/verifications",
      });
      res.status(201).json({ vehicle, ownerVehicle });
    } catch (error) {
      console.error("create listing failed:", error);
      res.status(500).json({ error: "Failed to create vehicle listing" });
    }
  });

  app.patch("/api/owner/vehicles/:id", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const listing = await loadOwnedListing(req, res, req.params.id);
      if (!listing) return;
      const { vehicleData, listingStatus } = req.body ?? {};

      if (listingStatus !== undefined) {
        if (!["active", "paused"].includes(listingStatus)) {
          return res.status(400).json({ error: "listingStatus must be active or paused" });
        }
        if (listingStatus === "active") {
          const verification = await latestVerification(listing.vehicleId, listing.ownerId);
          if (verification?.status !== "approved") {
            return res.status(409).json({ error: "This car can go live once our team approves it" });
          }
        }
      }

      const ownerVehicle = await storage.updateOwnerVehicle(listing.id, {
        ...(listingStatus !== undefined ? { listingStatus } : {}),
      });

      if (listingStatus !== undefined) {
        await storage.updateVehicle(listing.vehicleId, { isAvailable: listingStatus === "active" });
      }

      if (vehicleData && typeof vehicleData === "object") {
        const editable = ["name", "pricePerHour", "pricePerDay", "imageUrl", "features", "locationAddress", "locationLat", "locationLng", "seats"];
        const updates: Record<string, unknown> = {};
        for (const k of editable) if (k in vehicleData) updates[k] = vehicleData[k];
        for (const k of ["pricePerHour", "pricePerDay"]) {
          if (k in updates) {
            const n = Number(updates[k]);
            if (!Number.isFinite(n) || n <= 0) return res.status(400).json({ error: "Rates must be greater than 0" });
            updates[k] = n.toFixed(2);
          }
        }
        if (Object.keys(updates).length) await storage.updateVehicle(listing.vehicleId, updates as any);

        // A rejected listing goes back into the review queue once the host edits it.
        const verification = await latestVerification(listing.vehicleId, listing.ownerId);
        if (verification?.status === "rejected") {
          await storage.updateVerification(verification.id, { status: "pending", submittedAt: new Date(), decidedAt: null } as any);
          await storage.updateOwnerVehicle(listing.id, { listingStatus: "pending" });
        }
      }

      res.json(ownerVehicle);
    } catch (error) {
      res.status(500).json({ error: "Failed to update owner vehicle" });
    }
  });

  app.delete("/api/owner/vehicles/:id", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const listing = await loadOwnedListing(req, res, req.params.id);
      if (!listing) return;
      // Unlisting keeps the vehicle row (trips may reference it) but hides it everywhere.
      await storage.updateVehicle(listing.vehicleId, { isAvailable: false });
      await storage.deleteOwnerVehicle(listing.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete owner vehicle" });
    }
  });

  app.post(
    "/api/owner/vehicles/:vehicleId/availability",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const mine = await callerOwnerProfile(req);
        const owns = mine && (await storage.getOwnerVehicles(mine.id)).some((ov) => ov.vehicleId === req.params.vehicleId);
        if (!owns && !req.user!.isAdmin) return res.status(403).json({ error: "Access denied" });
        const { startTime, endTime, isBlocked } = req.body;
        const slot = await storage.createAvailabilitySlot({
          vehicleId: req.params.vehicleId,
          startTime: new Date(startTime),
          endTime: new Date(endTime),
          isBlocked: isBlocked || false,
          source: "owner",
        });
        res.status(201).json(slot);
      } catch (error) {
        res.status(500).json({ error: "Failed to create availability slot" });
      }
    },
  );

  app.delete(
    "/api/owner/availability/:id",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        if (!req.user!.isAdmin) {
          const { db } = await import("./db");
          const { availabilitySlots } = await import("@shared/schema");
          const { eq } = await import("drizzle-orm");
          const [slot] = await db.select().from(availabilitySlots).where(eq(availabilitySlots.id, req.params.id));
          const mine = await callerOwnerProfile(req);
          const owns = slot && mine && (await storage.getOwnerVehicles(mine.id)).some((ov) => ov.vehicleId === slot.vehicleId);
          if (!owns) return res.status(403).json({ error: "Access denied" });
        }
        await storage.deleteAvailabilitySlot(req.params.id);
        res.status(204).send();
      } catch (error) {
        res.status(500).json({ error: "Failed to delete availability slot" });
      }
    },
  );

  // ==================== PAYPAL ROUTES ====================

  app.get("/api/paypal/client-id", (_req: Request, res: Response) => {
    try {
      const clientId = getPayPalClientId();
      res.json({ clientId });
    } catch (error) {
      res.status(500).json({ error: "PayPal client ID not configured" });
    }
  });

  app.post(
    "/api/paypal/create-order",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { tripId } = req.body;
        const userId = req.user!.id;

        if (!tripId) {
          return res.status(400).json({ error: "tripId is required" });
        }

        // Pull authoritative amount from DB — never trust client-provided price
        const trip = await storage.getTrip(tripId);
        if (!trip) {
          return res.status(404).json({ error: "Trip not found" });
        }
        if (trip.userId !== userId) {
          return res.status(403).json({ error: "Access denied" });
        }
        if (trip.status !== "awaiting_payment") {
          return res.status(409).json({ error: "This trip doesn't need payment" });
        }

        const amount = parseFloat(trip.totalCost);
        if (isNaN(amount) || amount <= 0) {
          return res.status(400).json({ error: "Invalid trip amount" });
        }

        const baseUrl = process.env.APP_BASE_URL || "https://rush-enterprise.com";

        const amountStr = amount.toFixed(2);
        const payout = hostPayoutFor(trip);
        const ownerPayout = payout.toFixed(2);
        const platformFee = (amount - payout).toFixed(2);

        const { id: orderId, approvalUrl } = await createPayPalOrder(
          amountStr,
          `${baseUrl}/api/paypal/return`,
          `${baseUrl}/api/paypal/cancel`,
          { tripId, userId },
        );

        const payment = await storage.createPayment({
          tripId,
          userId,
          paypalOrderId: orderId,
          amount: amountStr,
          platformFee,
          ownerPayout,
          status: "pending",
        });

        res.json({ orderId, approvalUrl, paymentId: payment.id });
      } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to create PayPal order" });
      }
    },
  );

  // PayPal redirects here after user approves — bridge to app deep link
  app.get("/api/paypal/return", (req: Request, res: Response) => {
    const orderId = (req.query.token as string) || "";
    res.redirect(`rush://payment/success?orderId=${encodeURIComponent(orderId)}`);
  });

  // PayPal redirects here if user cancels
  app.get("/api/paypal/cancel", (_req: Request, res: Response) => {
    res.redirect("rush://payment/cancel");
  });

  app.post(
    "/api/paypal/capture-order",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { orderId, paymentId, tripId } = req.body;

        if (!orderId || !paymentId || !tripId) {
          return res.status(400).json({ error: "Missing orderId, paymentId, or tripId" });
        }

        const payment = await storage.getPayment(paymentId);
        if (!payment) {
          return res.status(404).json({ error: "Payment not found" });
        }

        if (payment.userId !== req.user!.id && !req.user!.isAdmin) {
          return res.status(403).json({ error: "Access denied" });
        }
        // The order must be the one created for this payment and trip.
        if (payment.paypalOrderId !== orderId || payment.tripId !== tripId) {
          return res.status(400).json({ error: "Payment details don't match this trip" });
        }
        if (payment.status === "completed") return res.json({ success: true });

        const capture = await capturePayPalOrder(orderId);
        const cap = capture.purchase_units?.[0]?.payments?.captures?.[0];

        if (capture.status !== "COMPLETED" && cap?.status !== "COMPLETED") {
          return res.status(400).json({ error: `Payment capture status: ${capture.status}` });
        }

        await storage.updatePayment(paymentId, { status: "completed", paypalCaptureId: cap?.id ?? null } as any);
        const trip = await markTripPaid(tripId);

        res.json({ success: true, status: trip?.status });
      } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to capture payment" });
      }
    },
  );

  // ==================== MESSAGING ROUTES ====================

  app.get("/api/conversations/:userId", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { userId } = req.params;
      if (userId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }

      const convs = await storage.getConversationsByUser(userId);

      const enrichedConvs = await Promise.all(
        convs.map(async (conv) => {
          const participant1 = await storage.getUser(conv.participant1Id);
          const participant2 = await storage.getUser(conv.participant2Id);
          const vehicle = conv.vehicleId
            ? await storage.getVehicle(conv.vehicleId)
            : null;

          const otherParticipant =
            conv.participant1Id === userId ? participant2 : participant1;
          const unreadCount =
            conv.participant1Id === userId
              ? conv.participant1Unread
              : conv.participant2Unread;

          return {
            ...conv,
            participant1Name: participant1?.name || "Unknown",
            participant2Name: participant2?.name || "Unknown",
            otherParticipantName: otherParticipant?.name || "Unknown",
            otherParticipantId: otherParticipant?.id,
            otherParticipantAvatar: otherParticipant?.avatarIndex || 0,
            vehicleName: vehicle?.name || null,
            vehicleImage: vehicle?.imageUrl || null,
            unreadCount: unreadCount || 0,
          };
        }),
      );

      res.json(enrichedConvs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  });

  app.post("/api/conversations", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { participant1Id, participant2Id, vehicleId, tripId } = req.body;

      if (!participant1Id || !participant2Id) {
        return res.status(400).json({ error: "Both participant IDs are required" });
      }

      if (participant1Id === participant2Id) {
        return res.status(400).json({ error: "Cannot create a conversation with yourself" });
      }

      if (participant1Id !== req.user!.id && participant2Id !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }

      const [p1, p2] = await Promise.all([
        storage.getUser(participant1Id),
        storage.getUser(participant2Id),
      ]);
      if (!p1 || !p2) {
        return res.status(400).json({ error: "One or more participants not found" });
      }

      const existingConv = await storage.findExistingConversation(
        participant1Id,
        participant2Id,
        vehicleId,
      );
      if (existingConv) {
        return res.json(existingConv);
      }

      const conv = await storage.createConversation({
        participant1Id,
        participant2Id,
        vehicleId: vehicleId || null,
        tripId: tripId || null,
        lastMessageAt: new Date(),
      });

      res.status(201).json(conv);
    } catch (error) {
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  app.get(
    "/api/conversations/:conversationId/messages",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { conversationId } = req.params;

        const conv = await storage.getConversation(conversationId);
        if (!conv) {
          return res.status(404).json({ error: "Conversation not found" });
        }
        if (conv.participant1Id !== req.user!.id && conv.participant2Id !== req.user!.id && !req.user!.isAdmin) {
          return res.status(403).json({ error: "Access denied" });
        }

        const messages = await storage.getMessagesByConversation(conversationId);

        const enrichedMessages = await Promise.all(
          messages.map(async (msg) => {
            const sender = await storage.getUser(msg.senderId);
            return {
              ...msg,
              senderName: sender?.name || "Unknown",
              senderAvatar: sender?.avatarIndex || 0,
            };
          }),
        );

        const userId = req.user!.id;
        await storage.markMessagesAsRead(conversationId, userId);

        const updates: any = {};
        if (conv.participant1Id === userId) {
          updates.participant1Unread = 0;
        } else if (conv.participant2Id === userId) {
          updates.participant2Unread = 0;
        }
        await storage.updateConversation(conversationId, updates);

        res.json(enrichedMessages);
      } catch (error) {
        res.status(500).json({ error: "Failed to fetch messages" });
      }
    },
  );

  app.post(
    "/api/conversations/:conversationId/messages",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { conversationId } = req.params;
        const { content, messageType } = req.body;
        const senderId = req.user!.id;

        if (!content) {
          return res.status(400).json({ error: "content is required" });
        }

        if (typeof content !== "string" || content.length > MAX_MESSAGE_LENGTH) {
          return res.status(400).json({ error: `Message must be a string under ${MAX_MESSAGE_LENGTH} characters` });
        }

        const conv = await storage.getConversation(conversationId);
        if (!conv) {
          return res.status(404).json({ error: "Conversation not found" });
        }
        if (conv.participant1Id !== senderId && conv.participant2Id !== senderId && !req.user!.isAdmin) {
          return res.status(403).json({ error: "Access denied" });
        }

        const msg = await storage.createMessage({
          conversationId,
          senderId,
          content,
          messageType: messageType || "text",
        });

        const preview = content.length > 50 ? content.substring(0, 50) + "..." : content;
        const updates: any = {
          lastMessageAt: new Date(),
          lastMessagePreview: preview,
        };

        if (conv.participant1Id === senderId) {
          updates.participant2Unread = (conv.participant2Unread || 0) + 1;
        } else {
          updates.participant1Unread = (conv.participant1Unread || 0) + 1;
        }

        await storage.updateConversation(conversationId, updates);

        try {
          const recipientId = conv.participant1Id === senderId ? conv.participant2Id : conv.participant1Id;
          const senderUser = await storage.getUser(senderId);
          await notify(recipientId, { type: "new_message", title: "New message", body: (senderUser ? senderUser.name + ": " : "") + content.slice(0, 80), link: "/messages/" + conversationId });
        } catch {}

        const sender = await storage.getUser(senderId);

        res.status(201).json({
          ...msg,
          senderName: sender?.name || "Unknown",
          senderAvatar: sender?.avatarIndex || 0,
        });
      } catch (error) {
        res.status(500).json({ error: "Failed to send message" });
      }
    },
  );

  app.get(
    "/api/messages/unread/:userId",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { userId } = req.params;
        if (userId !== req.user!.id && !req.user!.isAdmin) {
          return res.status(403).json({ error: "Access denied" });
        }
        const count = await storage.getUnreadMessageCount(userId);
        res.json({ unreadCount: count });
      } catch (error) {
        res.status(500).json({ error: "Failed to get unread count" });
      }
    },
  );

  // ==================== INSURANCE ====================

  app.post("/api/insurance", requireAuth, async (req: Request, res: Response) => {
    try {
      const { ownerId, vehicleId, providerType } = req.body;

      if (!ownerId || !vehicleId || !providerType) {
        return res.status(400).json({
          error: "Missing required fields: ownerId, vehicleId, providerType",
        });
      }

      if (!["platform", "owner"].includes(providerType)) {
        return res.status(400).json({ error: "providerType must be 'platform' or 'owner'" });
      }

      const policy = await storage.createInsurancePolicy(req.body);
      res.status(201).json(policy);
    } catch (error) {
      res.status(500).json({ error: "Failed to create insurance policy" });
    }
  });

  // ==================== SUPPORT ====================
  app.post("/api/support/thread", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user!.id;
      const { message } = req.body;
      if (!message?.trim()) {
        return res.status(400).json({ error: "Message is required" });
      }

      // Find primary support/admin account
      const admins = await storage.getAllUsers();
      const supportUser = admins.find((u: any) => u.isAdmin && u.id !== userId)
        ?? await storage.getUserByEmail("admin@rush.com");

      if (!supportUser) {
        return res.status(500).json({ error: "Support account not found" });
      }
      if (supportUser.id === userId) {
        return res.status(400).json({ error: "You are the support account" });
      }

      // Get or create conversation
      let conv = await storage.findExistingConversation(userId, supportUser.id);
      if (!conv) {
        conv = await storage.createConversation({
          participant1Id: userId,
          participant2Id: supportUser.id,
          vehicleId: null,
          tripId: null,
          lastMessageAt: new Date(),
        });
      }

      // Send the message
      const msg = await storage.createMessage({
        conversationId: conv.id,
        senderId: userId,
        content: message.trim(),
        messageType: "text",
      });
      await storage.updateConversation(conv.id, { lastMessageAt: new Date(), lastMessagePreview: message.trim().slice(0, 100) });

      // Email admin
      const sender = await storage.getUser(userId);
      try {
        await sendSupportNotificationEmail(
          supportUser.email,
          sender?.name || "Unknown",
          sender?.email || "",
          message.trim()
        );
      } catch {}

      res.json({ conversationId: conv.id, messageId: msg.id });
    } catch (error) {
      res.status(500).json({ error: "Failed to send support message" });
    }
  });

  // ==================== ADMIN ROUTES ====================

  app.post(
    "/api/admin/migrate-from-dev",
    requireAdmin,
    async (req: Request, res: Response) => {
      if (process.env.ALLOW_DEV_RESET !== "true") {
        return res.status(403).json({ error: "Database reset is disabled. Set ALLOW_DEV_RESET=true on a non-production server to enable it." });
      }
      try {
        const result = await migrateToDevState();
        res.json(result);
      } catch (error) {
        res.status(500).json({ error: "Migration failed" });
      }
    },
  );

  app.post("/api/admin/upload-image", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { filename, data, mimeType } = req.body;
      if (!filename || !data || !mimeType) {
        return res.status(400).json({ error: "filename, data, and mimeType are required" });
      }

      const allowedMimeTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"];
      if (!allowedMimeTypes.includes(mimeType)) {
        return res.status(400).json({ error: "Only image files are allowed" });
      }

      const buffer = Buffer.from(data, "base64");

      if (buffer.length > 10 * 1024 * 1024) {
        return res.status(400).json({ error: "File size exceeds 10MB limit" });
      }

      const extMap: Record<string, string> = {
        "image/jpeg": "jpg",
        "image/jpg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "image/gif": "gif",
      };
      const ext = extMap[mimeType];

      if (!validateImageMagicBytes(buffer, ext)) {
        return res.status(400).json({ error: "File content does not match declared type" });
      }

      const uploadsDir = path.resolve(process.cwd(), "uploads", "vehicles");
      fs.mkdirSync(uploadsDir, { recursive: true });

      const safeName = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}.${ext}`;
      const filePath = path.join(uploadsDir, safeName);

      await fs.promises.writeFile(filePath, buffer);
      res.json({ url: `/uploads/vehicles/${safeName}` });
    } catch (error) {
      res.status(500).json({ error: "Failed to upload image" });
    }
  });

  app.get("/api/admin/users", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const users = await storage.getAllUsers();
      const usersWithoutPasswords = users.map(({ password, ...user }) => user);
      res.json(usersWithoutPasswords);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.post("/api/admin/users", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { email, name, password, isAdmin, adminRole } = req.body;

      if (!email || !name || !password) {
        return res.status(400).json({ error: "Email, name, and password are required" });
      }

      if (password.length < MIN_PASSWORD_LENGTH) {
        return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
      }

      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ error: "Email already registered" });
      }

      const hashedPassword = await bcrypt.hash(password, 12);
      const user = await storage.createUser({
        email,
        name,
        password: hashedPassword,
        isAdmin: isAdmin || false,
      });
      if (isAdmin) {
        await storage.updateUser(user.id, { adminRole: ["super", "operations", "support", "finance"].includes(adminRole) ? adminRole : "operations" } as any);
      }

      const { password: _, ...userWithoutPassword } = user;
      await audit({ id: (req as AuthenticatedRequest).user!.id, email: (req as AuthenticatedRequest).user!.email }, "user.created", `Created ${isAdmin ? "admin" : "user"} account ${email}`, { type: "user", id: user.id });
      res.status(201).json(userWithoutPassword);
    } catch (error) {
      res.status(500).json({ error: "Failed to create user" });
    }
  });

  app.patch(
    "/api/admin/users/:id/password",
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const userId = req.params.id;
        const { password } = req.body;

        if (!password || password.length < MIN_PASSWORD_LENGTH) {
          return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
        }

        const existingUser = await storage.getUser(userId);
        if (!existingUser) {
          return res.status(404).json({ error: "User not found" });
        }

        const hashedPassword = await bcrypt.hash(password, 12);
        const updatedUser = await storage.updateUser(userId, { password: hashedPassword });

        if (!updatedUser) {
          return res.status(500).json({ error: "Failed to update user password" });
        }

        const { password: _, ...userWithoutPassword } = updatedUser;
        await audit({ id: (req as AuthenticatedRequest).user!.id, email: (req as AuthenticatedRequest).user!.email }, "user.password_reset", `Reset password for ${updatedUser.email}`, { type: "user", id: userId });
        res.json(userWithoutPassword);
      } catch (error) {
        res.status(500).json({ error: "Failed to update password" });
      }
    },
  );

  app.patch("/api/admin/users/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      // Only these fields can be changed from the admin console.
      const allowed = ["name", "phone", "isAdmin", "isOwner"] as const;
      const safeUpdates: Record<string, unknown> = {};
      for (const key of allowed) if (key in (req.body ?? {})) safeUpdates[key] = req.body[key];
      if (Object.keys(safeUpdates).length === 0) {
        return res.status(400).json({ error: "Nothing to update" });
      }
      if (req.params.id === req.user!.id && safeUpdates.isAdmin === false) {
        return res.status(400).json({ error: "You can't remove your own admin access" });
      }
      if (safeUpdates.isAdmin === true) {
        const current = await storage.getUser(req.params.id);
        if (!current?.adminRole) (safeUpdates as any).adminRole = "operations";
      }
      const user = await storage.updateUser(req.params.id, safeUpdates as any);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      forgetCachedUser(user.id);
      const { password: _, ...userWithoutPassword } = user;
      const detail = "isAdmin" in safeUpdates
        ? `${safeUpdates.isAdmin ? "Granted" : "Removed"} admin access for ${user.email}`
        : `Edited ${user.email}: ${Object.keys(safeUpdates).join(", ")}`;
      await audit({ id: req.user!.id, email: req.user!.email }, "user.updated", detail, { type: "user", id: user.id });
      res.json(userWithoutPassword);
    } catch (error) {
      res.status(500).json({ error: "Failed to update user" });
    }
  });

  // What deleting this user would also remove (shown before a "delete with records").
  app.get("/api/admin/users/:id/delete-preview", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) return res.status(404).json({ error: "User not found" });
      res.json(await previewUserDelete(user.id));
    } catch (error) {
      console.error("User delete preview failed:", error);
      res.status(500).json({ error: "Failed to check this user's records" });
    }
  });

  // Plain delete, or ?withRecords=1 to remove the user together with their trips, listings and other records.
  app.delete("/api/admin/users/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (req.params.id === req.user!.id) {
        return res.status(400).json({ error: "You can't delete your own account from the admin console" });
      }
      const user = await storage.getUser(req.params.id);
      if (!user) return res.status(404).json({ error: "User not found" });
      const actor = { id: req.user!.id, email: req.user!.email };

      if (req.query.withRecords === "1") {
        // The admin must type the account's email to confirm a delete that removes other records too.
        const confirmEmail = String(req.body?.confirmEmail ?? "").trim().toLowerCase();
        if (confirmEmail !== user.email.toLowerCase()) {
          return res.status(400).json({ error: "Type the user's email address to confirm", code: "confirm_required" });
        }
        const removed = await deleteUserWithRecords(user.id);
        forgetCachedUser(user.id);
        await audit(actor, "user.deleted",
          `Deleted account ${user.email} with its records (${removed.trips} trips, ${removed.listings} listings)`,
          { type: "user", id: user.id });
        return res.json({ success: true, ...removed });
      }

      const preview = await previewUserDelete(user.id);
      if (preview.hasRecords) {
        return res.status(409).json({
          error: "This user has trips, listings or other records. Review them and delete the user together with their records.",
          code: "has_records", preview,
        });
      }
      await storage.deleteUser(user.id);
      forgetCachedUser(user.id);
      await audit(actor, "user.deleted", `Deleted account ${user.email}`, { type: "user", id: user.id });
      res.json({ success: true });
    } catch (error: any) {
      if (error instanceof PaidTripsError) {
        return res.status(409).json({ error: error.message, code: "paid_trips", paypalPayments: error.paypalPayments });
      }
      const msg: string = error?.message || error?.detail || "";
      const isFk = error?.code === "23503" || (error?.cause as any)?.code === "23503" || msg.includes("foreign key") || msg.includes("violates");
      if (isFk) {
        console.error("User delete blocked by a linked record:", error?.detail || msg);
        return res.status(409).json({ error: "Cannot delete this user — another record still points to them." });
      }
      console.error("User delete failed:", error);
      res.status(500).json({ error: "Failed to delete user" });
    }
  });

  app.get("/api/admin/trips", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const trips = await storage.getAllTrips();
      res.json(trips);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch trips" });
    }
  });

  app.get("/api/admin/calendar", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const [trips, vehicles, users] = await Promise.all([
        storage.getAllTrips(),
        storage.getAllVehicles(),
        storage.getAllUsers(),
      ]);

      const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
      const userMap = new Map(users.map((u) => [u.id, u]));

      const calendarData = trips.map((trip) => {
        const vehicle = vehicleMap.get(trip.vehicleId);
        const user = userMap.get(trip.userId);
        return {
          id: trip.id,
          vehicleId: trip.vehicleId,
          vehicleName: vehicle?.name || "Unknown Vehicle",
          vehicleImage: vehicle?.imageUrl || "",
          userId: trip.userId,
          userName: user?.name || "Unknown User",
          userEmail: user?.email || "",
          startDate: trip.startDate,
          endDate: trip.endDate,
          status: trip.status,
          totalCost: trip.totalCost,
          pickupLocation: trip.pickupLocation,
        };
      });

      res.json(calendarData);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch calendar data" });
    }
  });

  app.get("/api/admin/stats", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const [users, vehicles, trips] = await Promise.all([
        storage.getAllUsers(),
        storage.getAllVehicles(),
        storage.getAllTrips(),
      ]);

      const activeTrips = trips.filter((t) => t.status === "active").length;
      const upcomingTrips = trips.filter((t) => t.status === "upcoming").length;
      const completedTrips = trips.filter((t) => t.status === "completed").length;
      // Gross bookings: captured payments only, never unpaid or cancelled trips.
      const paid = await storage.paidAmountByTrip();
      const totalRevenue = Array.from(paid.values()).reduce((sum, n) => sum + n, 0);

      res.json({
        totalUsers: users.length,
        totalVehicles: vehicles.length,
        availableVehicles: vehicles.filter((v) => v.isAvailable).length,
        totalTrips: trips.length,
        activeTrips,
        upcomingTrips,
        completedTrips,
        totalRevenue: totalRevenue.toFixed(2),
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  app.get("/api/admin/insurance", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const policies = await storage.getInsurancePolicies();
      res.json(policies);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch insurance policies" });
    }
  });

  app.patch("/api/admin/insurance/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const policy = await storage.updateInsurancePolicy(req.params.id, req.body);
      if (!policy) {
        return res.status(404).json({ error: "Policy not found" });
      }
      res.json(policy);
    } catch (error) {
      res.status(500).json({ error: "Failed to update insurance policy" });
    }
  });

  app.get("/api/admin/analytics", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const analytics = await storage.getAnalytics();
      res.json(analytics);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });

  app.get("/api/admin/payments", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const payments = await storage.getAllPayments();
      res.json(payments);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch payments" });
    }
  });

  app.post("/api/admin/payments/:id/refund", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const payment = await storage.getPayment(req.params.id);
      if (!payment) return res.status(404).json({ error: "Payment not found" });
      if (payment.status === "refunded") return res.status(409).json({ error: "This payment was already refunded" });
      const actorInfo = { id: req.user!.id, email: req.user!.email };
      if (payment.paypalCaptureId) {
        await refundPayPalCapture(payment.paypalCaptureId);
      }
      const updated = await storage.updatePayment(payment.id, { status: "refunded" });
      const trip = payment.tripId ? await storage.getTrip(payment.tripId) : undefined;
      if (trip && !["cancelled", "declined", "completed"].includes(trip.status)) {
        await storage.updateTrip(trip.id, { status: "cancelled" } as any);
        await refundTrip({ ...trip, status: "cancelled" }, actorInfo, "Refunded by admin"); // returns any credit used
      }
      await audit(actorInfo, "payment.refunded",
        `${payment.paypalCaptureId ? "Refunded via PayPal" : "Marked as refunded (no PayPal capture on file)"}: payment ${payment.id} ($${payment.amount})`,
        { type: "payment", id: payment.id });
      res.json(updated);
    } catch (error: any) {
      res.status(502).json({ error: error?.message || "Failed to process refund" });
    }
  });

  app.post("/api/admin/trips/:id/send-confirmation", requireAdmin, async (req: Request, res: Response) => {
    try {
      const trip = await storage.getTrip(req.params.id);
      if (!trip) return res.status(404).json({ error: "Trip not found" });
      const [user, vehicle] = await Promise.all([storage.getUser(trip.userId), storage.getVehicle(trip.vehicleId)]);
      if (user && user.email && vehicle) {
        await sendBookingConfirmationEmail(user.email, user.name, vehicle.name, trip.startDate.toISOString(), trip.endDate.toISOString(), Number(trip.totalCost));
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to send email" });
    }
  });

  app.get("/api/admin/payouts", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const payouts = await storage.getAllPayouts();
      res.json(payouts);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch payouts" });
    }
  });

  // ── Manual payment (file-ledger — payments table requires real tripId FK) ──
  const MANUAL_PAYMENTS_PATH = path.join(process.cwd(), "manual-payments.json");
  function readManualPayments(): any[] {
    try { return JSON.parse(fs.readFileSync(MANUAL_PAYMENTS_PATH, "utf8")); } catch { return []; }
  }

  app.post("/api/admin/payments/manual", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { userId, amount, description } = req.body;
      if (!userId || !amount) return res.status(400).json({ error: "userId and amount required" });
      const amountStr = Number(amount).toFixed(2);
      const fee = (Number(amount) * (getSettings().hostPlatformFeePercent / 100)).toFixed(2);
      const payout = (Number(amount) - Number(fee)).toFixed(2);
      const entry = {
        id: `MANUAL-${Date.now()}`,
        tripId: null, userId,
        paypalOrderId: `MANUAL-${Date.now()}`,
        amount: amountStr, platformFee: fee, ownerPayout: payout,
        status: "completed", description,
        createdAt: new Date().toISOString(),
      };
      const ledger = readManualPayments();
      ledger.unshift(entry);
      fs.writeFileSync(MANUAL_PAYMENTS_PATH, JSON.stringify(ledger, null, 2), "utf8");
      await audit({ id: req.user!.id, email: req.user!.email }, "payment.manual_charge", `Manual charge $${amountStr} for user ${userId}: ${description}`, { type: "user", id: userId });
      res.status(201).json(entry);
    } catch { res.status(500).json({ error: "Failed to create manual payment" }); }
  });

  // Include manual payments in admin payments list
  app.get("/api/admin/payments/manual-ledger", requireAdmin, async (_req: Request, res: Response) => {
    res.json(readManualPayments());
  });

  const httpServer = createServer(app);
  return httpServer;
}

async function db_getOwnerProfileById(id: string) {
  const { db } = await import("./db");
  const { ownerProfiles } = await import("@shared/schema");
  const { eq } = await import("drizzle-orm");
  const [profile] = await db.select().from(ownerProfiles).where(eq(ownerProfiles.id, id));
  return profile || null;
}

async function getVehicleOwnerUser(vehicleId: string) {
  const { db } = await import("./db");
  const { ownerVehicles } = await import("@shared/schema");
  const { eq } = await import("drizzle-orm");

  const [ownerVehicle] = await db
    .select()
    .from(ownerVehicles)
    .where(eq(ownerVehicles.vehicleId, vehicleId));

  if (!ownerVehicle) return null;

  const ownerProfile = await db_getOwnerProfileById(ownerVehicle.ownerId);
  if (!ownerProfile) return null;

  return storage.getUser(ownerProfile.userId);
}
