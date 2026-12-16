var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// shared/schema.ts
var schema_exports = {};
__export(schema_exports, {
  auditLogs: () => auditLogs,
  availabilitySlots: () => availabilitySlots,
  availabilitySlotsRelations: () => availabilitySlotsRelations,
  conversations: () => conversations,
  conversationsRelations: () => conversationsRelations,
  damageClaims: () => damageClaims,
  favorites: () => favorites,
  favoritesRelations: () => favoritesRelations,
  insertAvailabilitySlotSchema: () => insertAvailabilitySlotSchema,
  insertConversationSchema: () => insertConversationSchema,
  insertFavoriteSchema: () => insertFavoriteSchema,
  insertInsurancePolicySchema: () => insertInsurancePolicySchema,
  insertMessageSchema: () => insertMessageSchema,
  insertNotificationSchema: () => insertNotificationSchema,
  insertOwnerProfileSchema: () => insertOwnerProfileSchema,
  insertOwnerVehicleSchema: () => insertOwnerVehicleSchema,
  insertPasswordResetTokenSchema: () => insertPasswordResetTokenSchema,
  insertPaymentSchema: () => insertPaymentSchema,
  insertPayoutSchema: () => insertPayoutSchema,
  insertPushTokenSchema: () => insertPushTokenSchema,
  insertReviewSchema: () => insertReviewSchema,
  insertTripSchema: () => insertTripSchema,
  insertUserDocumentSchema: () => insertUserDocumentSchema,
  insertUserSchema: () => insertUserSchema,
  insertVehicleSchema: () => insertVehicleSchema,
  insertVehicleVerificationSchema: () => insertVehicleVerificationSchema,
  insurancePolicies: () => insurancePolicies,
  insurancePoliciesRelations: () => insurancePoliciesRelations,
  messages: () => messages,
  messagesRelations: () => messagesRelations,
  notifications: () => notifications,
  ownerProfiles: () => ownerProfiles,
  ownerProfilesRelations: () => ownerProfilesRelations,
  ownerVehicles: () => ownerVehicles,
  ownerVehiclesRelations: () => ownerVehiclesRelations,
  passwordResetTokens: () => passwordResetTokens,
  passwordResetTokensRelations: () => passwordResetTokensRelations,
  payments: () => payments,
  paymentsRelations: () => paymentsRelations,
  payouts: () => payouts,
  payoutsRelations: () => payoutsRelations,
  platformSettings: () => platformSettings,
  promoCodes: () => promoCodes,
  pushSubscriptions: () => pushSubscriptions,
  pushTokens: () => pushTokens,
  pushTokensRelations: () => pushTokensRelations,
  reviews: () => reviews,
  reviewsRelations: () => reviewsRelations,
  serviceAreas: () => serviceAreas,
  tripInspections: () => tripInspections,
  trips: () => trips,
  tripsRelations: () => tripsRelations,
  userCredits: () => userCredits,
  userDocuments: () => userDocuments,
  userDocumentsRelations: () => userDocumentsRelations,
  users: () => users,
  usersRelations: () => usersRelations,
  vehicleVerifications: () => vehicleVerifications,
  vehicleVerificationsRelations: () => vehicleVerificationsRelations,
  vehicles: () => vehicles,
  vehiclesRelations: () => vehiclesRelations
});
import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
var users, usersRelations, vehicles, vehiclesRelations, trips, tripsRelations, favorites, favoritesRelations, reviews, reviewsRelations, pushTokens, pushTokensRelations, availabilitySlots, availabilitySlotsRelations, ownerProfiles, ownerProfilesRelations, ownerVehicles, ownerVehiclesRelations, vehicleVerifications, vehicleVerificationsRelations, insurancePolicies, insurancePoliciesRelations, payments, paymentsRelations, payouts, payoutsRelations, userDocuments, userDocumentsRelations, insertUserSchema, insertVehicleSchema, insertTripSchema, insertFavoriteSchema, insertReviewSchema, insertPushTokenSchema, insertAvailabilitySlotSchema, insertOwnerProfileSchema, insertOwnerVehicleSchema, insertVehicleVerificationSchema, insertInsurancePolicySchema, insertPaymentSchema, insertPayoutSchema, insertUserDocumentSchema, conversations, conversationsRelations, messages, messagesRelations, insertConversationSchema, insertMessageSchema, passwordResetTokens, passwordResetTokensRelations, insertPasswordResetTokenSchema, notifications, insertNotificationSchema, serviceAreas, platformSettings, auditLogs, pushSubscriptions, tripInspections, damageClaims, promoCodes, userCredits;
var init_schema = __esm({
  "shared/schema.ts"() {
    "use strict";
    users = pgTable("users", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      email: text("email").notNull().unique(),
      name: text("name").notNull(),
      password: text("password").notNull(),
      phone: text("phone"),
      avatarIndex: integer("avatar_index").default(0),
      avatarUrl: text("avatar_url"),
      rating: decimal("rating", { precision: 2, scale: 1 }).default("5.0"),
      tripsCompleted: integer("trips_completed").default(0),
      isAdmin: boolean("is_admin").default(false),
      isOwner: boolean("is_owner").default(false),
      notificationPrefs: jsonb("notification_prefs").$type().default({ push: true, email: true, sms: false }),
      defaultLocation: jsonb("default_location").$type(),
      /** Admin permission level: super | operations | support | finance. Only meaningful when isAdmin. */
      adminRole: text("admin_role"),
      /** Two-step login (authenticator app). The secret is stored encrypted. */
      totpSecret: text("totp_secret"),
      totpEnabled: boolean("totp_enabled").default(false),
      totpRecoveryCodes: jsonb("totp_recovery_codes").$type(),
      referralCode: text("referral_code").unique(),
      referredBy: varchar("referred_by"),
      /** Automated ID check (Stripe Identity): none | pending | verified | failed */
      identityStatus: text("identity_status").default("none"),
      identitySessionId: text("identity_session_id"),
      identityVerifiedAt: timestamp("identity_verified_at"),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    usersRelations = relations(users, ({ many }) => ({
      trips: many(trips),
      favorites: many(favorites)
    }));
    vehicles = pgTable("vehicles", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      name: text("name").notNull(),
      brand: text("brand").notNull(),
      model: text("model").notNull(),
      year: integer("year").notNull(),
      type: text("type").notNull(),
      pricePerHour: decimal("price_per_hour", { precision: 10, scale: 2 }).notNull(),
      /** Most a renter pays for any 24 hours. Short trips are charged by the hour up to this cap. */
      pricePerDay: decimal("price_per_day", { precision: 10, scale: 2 }),
      imageUrl: text("image_url").notNull(),
      rating: decimal("rating", { precision: 2, scale: 1 }).default("4.5"),
      reviewCount: integer("review_count").default(0),
      seats: integer("seats").notNull(),
      fuelType: text("fuel_type").notNull(),
      transmission: text("transmission").notNull(),
      features: jsonb("features").$type().default([]),
      locationAddress: text("location_address").notNull(),
      locationLat: decimal("location_lat", { precision: 10, scale: 7 }),
      locationLng: decimal("location_lng", { precision: 10, scale: 7 }),
      isAvailable: boolean("is_available").default(true),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    vehiclesRelations = relations(vehicles, ({ many }) => ({
      trips: many(trips),
      favorites: many(favorites)
    }));
    trips = pgTable("trips", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      userId: varchar("user_id").notNull().references(() => users.id),
      vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id),
      startDate: timestamp("start_date").notNull(),
      endDate: timestamp("end_date").notNull(),
      status: text("status").notNull().default("upcoming"),
      totalCost: decimal("total_cost", { precision: 10, scale: 2 }).notNull(),
      baseCost: decimal("base_cost", { precision: 10, scale: 2 }),
      insuranceCost: decimal("insurance_cost", { precision: 10, scale: 2 }),
      serviceFee: decimal("service_fee", { precision: 10, scale: 2 }),
      discountAmount: decimal("discount_amount", { precision: 10, scale: 2 }),
      promoCode: text("promo_code"),
      creditApplied: decimal("credit_applied", { precision: 10, scale: 2 }),
      checkedInAt: timestamp("checked_in_at"),
      checkedOutAt: timestamp("checked_out_at"),
      reminderSentAt: timestamp("reminder_sent_at"),
      pickupLocation: text("pickup_location").notNull(),
      hasReview: boolean("has_review").default(false),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    tripsRelations = relations(trips, ({ one }) => ({
      user: one(users, {
        fields: [trips.userId],
        references: [users.id]
      }),
      vehicle: one(vehicles, {
        fields: [trips.vehicleId],
        references: [vehicles.id]
      })
    }));
    favorites = pgTable("favorites", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      userId: varchar("user_id").notNull().references(() => users.id),
      vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id),
      createdAt: timestamp("created_at").defaultNow()
    });
    favoritesRelations = relations(favorites, ({ one }) => ({
      user: one(users, {
        fields: [favorites.userId],
        references: [users.id]
      }),
      vehicle: one(vehicles, {
        fields: [favorites.vehicleId],
        references: [vehicles.id]
      })
    }));
    reviews = pgTable("reviews", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      userId: varchar("user_id").notNull().references(() => users.id),
      vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id),
      tripId: varchar("trip_id").references(() => trips.id),
      rating: integer("rating").notNull(),
      title: text("title"),
      comment: text("comment"),
      ownerResponse: text("owner_response"),
      helpfulCount: integer("helpful_count").default(0),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    reviewsRelations = relations(reviews, ({ one }) => ({
      user: one(users, {
        fields: [reviews.userId],
        references: [users.id]
      }),
      vehicle: one(vehicles, {
        fields: [reviews.vehicleId],
        references: [vehicles.id]
      }),
      trip: one(trips, {
        fields: [reviews.tripId],
        references: [trips.id]
      })
    }));
    pushTokens = pgTable("push_tokens", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      userId: varchar("user_id").notNull().references(() => users.id),
      token: text("token").notNull(),
      platform: text("platform").notNull(),
      isActive: boolean("is_active").default(true),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    pushTokensRelations = relations(pushTokens, ({ one }) => ({
      user: one(users, {
        fields: [pushTokens.userId],
        references: [users.id]
      })
    }));
    availabilitySlots = pgTable("availability_slots", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id),
      startTime: timestamp("start_time").notNull(),
      endTime: timestamp("end_time").notNull(),
      isBlocked: boolean("is_blocked").default(false),
      source: text("source").default("owner"),
      createdAt: timestamp("created_at").defaultNow()
    });
    availabilitySlotsRelations = relations(availabilitySlots, ({ one }) => ({
      vehicle: one(vehicles, {
        fields: [availabilitySlots.vehicleId],
        references: [vehicles.id]
      })
    }));
    ownerProfiles = pgTable("owner_profiles", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      userId: varchar("user_id").notNull().references(() => users.id).unique(),
      bio: text("bio"),
      verificationStatus: text("verification_status").default("pending"),
      responseRate: decimal("response_rate", { precision: 5, scale: 2 }).default("100.00"),
      totalEarnings: decimal("total_earnings", { precision: 12, scale: 2 }).default("0.00"),
      payoutMethod: jsonb("payout_method").$type(),
      documents: jsonb("documents").$type(),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    ownerProfilesRelations = relations(ownerProfiles, ({ one, many }) => ({
      user: one(users, {
        fields: [ownerProfiles.userId],
        references: [users.id]
      }),
      ownerVehicles: many(ownerVehicles)
    }));
    ownerVehicles = pgTable("owner_vehicles", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      ownerId: varchar("owner_id").notNull().references(() => ownerProfiles.id),
      vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id),
      listingStatus: text("listing_status").default("pending"),
      instantBook: boolean("instant_book").default(false),
      minTripDuration: integer("min_trip_duration").default(1),
      maxTripDuration: integer("max_trip_duration").default(30),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    ownerVehiclesRelations = relations(ownerVehicles, ({ one }) => ({
      owner: one(ownerProfiles, {
        fields: [ownerVehicles.ownerId],
        references: [ownerProfiles.id]
      }),
      vehicle: one(vehicles, {
        fields: [ownerVehicles.vehicleId],
        references: [vehicles.id]
      })
    }));
    vehicleVerifications = pgTable("vehicle_verifications", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id),
      ownerId: varchar("owner_id").notNull().references(() => ownerProfiles.id),
      status: text("status").notNull().default("pending"),
      reviewerId: varchar("reviewer_id").references(() => users.id),
      reviewNotes: text("review_notes"),
      submittedDocuments: jsonb("submitted_documents").$type(),
      submittedAt: timestamp("submitted_at").defaultNow(),
      decidedAt: timestamp("decided_at"),
      rejectionReason: text("rejection_reason"),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    vehicleVerificationsRelations = relations(vehicleVerifications, ({ one }) => ({
      vehicle: one(vehicles, {
        fields: [vehicleVerifications.vehicleId],
        references: [vehicles.id]
      }),
      owner: one(ownerProfiles, {
        fields: [vehicleVerifications.ownerId],
        references: [ownerProfiles.id]
      }),
      reviewer: one(users, {
        fields: [vehicleVerifications.reviewerId],
        references: [users.id]
      })
    }));
    insurancePolicies = pgTable("insurance_policies", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      ownerId: varchar("owner_id").references(() => ownerProfiles.id),
      userId: varchar("user_id").references(() => users.id),
      providerType: text("provider_type").notNull().default("owner"),
      providerName: text("provider_name"),
      policyNumber: text("policy_number"),
      coverageType: text("coverage_type"),
      effectiveDate: timestamp("effective_date"),
      expiryDate: timestamp("expiry_date"),
      documentUrl: text("document_url"),
      premiumCost: decimal("premium_cost", { precision: 10, scale: 2 }),
      verificationStatus: text("verification_status").default("pending"),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    insurancePoliciesRelations = relations(insurancePolicies, ({ one }) => ({
      owner: one(ownerProfiles, {
        fields: [insurancePolicies.ownerId],
        references: [ownerProfiles.id]
      }),
      user: one(users, {
        fields: [insurancePolicies.userId],
        references: [users.id]
      })
    }));
    payments = pgTable("payments", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      tripId: varchar("trip_id").notNull().references(() => trips.id),
      userId: varchar("user_id").notNull().references(() => users.id),
      paypalOrderId: text("paypal_order_id"),
      paypalCaptureId: text("paypal_capture_id"),
      amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
      platformFee: decimal("platform_fee", { precision: 10, scale: 2 }),
      ownerPayout: decimal("owner_payout", { precision: 10, scale: 2 }),
      status: text("status").notNull().default("pending"),
      receiptUrl: text("receipt_url"),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    paymentsRelations = relations(payments, ({ one }) => ({
      trip: one(trips, {
        fields: [payments.tripId],
        references: [trips.id]
      }),
      user: one(users, {
        fields: [payments.userId],
        references: [users.id]
      })
    }));
    payouts = pgTable("payouts", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      ownerId: varchar("owner_id").notNull().references(() => ownerProfiles.id),
      paymentId: varchar("payment_id").references(() => payments.id),
      paypalPayoutId: text("paypal_payout_id"),
      amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
      status: text("status").notNull().default("pending"),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    payoutsRelations = relations(payouts, ({ one }) => ({
      owner: one(ownerProfiles, {
        fields: [payouts.ownerId],
        references: [ownerProfiles.id]
      }),
      payment: one(payments, {
        fields: [payouts.paymentId],
        references: [payments.id]
      })
    }));
    userDocuments = pgTable("user_documents", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      userId: varchar("user_id").notNull().references(() => users.id),
      documentType: text("document_type").notNull(),
      documentUrl: text("document_url"),
      documentData: text("document_data"),
      fileName: text("file_name"),
      mimeType: text("mime_type"),
      verificationStatus: text("verification_status").default("pending"),
      reviewerId: varchar("reviewer_id").references(() => users.id),
      reviewNotes: text("review_notes"),
      expiryDate: timestamp("expiry_date"),
      submittedAt: timestamp("submitted_at").defaultNow(),
      reviewedAt: timestamp("reviewed_at"),
      expiryReminder30At: timestamp("expiry_reminder_30_at"),
      expiryReminder7At: timestamp("expiry_reminder_7_at"),
      expiredNoticeAt: timestamp("expired_notice_at"),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    userDocumentsRelations = relations(userDocuments, ({ one }) => ({
      user: one(users, {
        fields: [userDocuments.userId],
        references: [users.id]
      }),
      reviewer: one(users, {
        fields: [userDocuments.reviewerId],
        references: [users.id]
      })
    }));
    insertUserSchema = createInsertSchema(users).pick({
      email: true,
      name: true,
      password: true,
      phone: true,
      isAdmin: true
    });
    insertVehicleSchema = createInsertSchema(vehicles).omit({
      id: true,
      createdAt: true,
      updatedAt: true
    });
    insertTripSchema = createInsertSchema(trips).omit({
      id: true,
      createdAt: true,
      updatedAt: true
    });
    insertFavoriteSchema = createInsertSchema(favorites).omit({
      id: true,
      createdAt: true
    });
    insertReviewSchema = createInsertSchema(reviews).omit({
      id: true,
      createdAt: true,
      updatedAt: true
    });
    insertPushTokenSchema = createInsertSchema(pushTokens).omit({
      id: true,
      createdAt: true,
      updatedAt: true
    });
    insertAvailabilitySlotSchema = createInsertSchema(availabilitySlots).omit({
      id: true,
      createdAt: true
    });
    insertOwnerProfileSchema = createInsertSchema(ownerProfiles).omit({
      id: true,
      createdAt: true,
      updatedAt: true
    });
    insertOwnerVehicleSchema = createInsertSchema(ownerVehicles).omit({
      id: true,
      createdAt: true,
      updatedAt: true
    });
    insertVehicleVerificationSchema = createInsertSchema(vehicleVerifications).omit({
      id: true,
      createdAt: true,
      updatedAt: true
    });
    insertInsurancePolicySchema = createInsertSchema(insurancePolicies).omit({
      id: true,
      createdAt: true,
      updatedAt: true
    });
    insertPaymentSchema = createInsertSchema(payments).omit({
      id: true,
      createdAt: true,
      updatedAt: true
    });
    insertPayoutSchema = createInsertSchema(payouts).omit({
      id: true,
      createdAt: true,
      updatedAt: true
    });
    insertUserDocumentSchema = createInsertSchema(userDocuments).omit({
      id: true,
      createdAt: true,
      updatedAt: true
    });
    conversations = pgTable("conversations", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      participant1Id: varchar("participant1_id").notNull().references(() => users.id),
      participant2Id: varchar("participant2_id").notNull().references(() => users.id),
      vehicleId: varchar("vehicle_id").references(() => vehicles.id),
      tripId: varchar("trip_id").references(() => trips.id),
      lastMessageAt: timestamp("last_message_at").defaultNow(),
      lastMessagePreview: text("last_message_preview"),
      participant1Unread: integer("participant1_unread").default(0),
      participant2Unread: integer("participant2_unread").default(0),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    conversationsRelations = relations(conversations, ({ one, many }) => ({
      participant1: one(users, {
        fields: [conversations.participant1Id],
        references: [users.id],
        relationName: "participant1"
      }),
      participant2: one(users, {
        fields: [conversations.participant2Id],
        references: [users.id],
        relationName: "participant2"
      }),
      vehicle: one(vehicles, {
        fields: [conversations.vehicleId],
        references: [vehicles.id]
      }),
      trip: one(trips, {
        fields: [conversations.tripId],
        references: [trips.id]
      }),
      messages: many(messages)
    }));
    messages = pgTable("messages", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      conversationId: varchar("conversation_id").notNull().references(() => conversations.id),
      senderId: varchar("sender_id").notNull().references(() => users.id),
      content: text("content").notNull(),
      messageType: text("message_type").default("text"),
      // text, image, system
      isRead: boolean("is_read").default(false),
      createdAt: timestamp("created_at").defaultNow()
    });
    messagesRelations = relations(messages, ({ one }) => ({
      conversation: one(conversations, {
        fields: [messages.conversationId],
        references: [conversations.id]
      }),
      sender: one(users, {
        fields: [messages.senderId],
        references: [users.id]
      })
    }));
    insertConversationSchema = createInsertSchema(conversations).omit({
      id: true,
      createdAt: true,
      updatedAt: true
    });
    insertMessageSchema = createInsertSchema(messages).omit({
      id: true,
      createdAt: true
    });
    passwordResetTokens = pgTable("password_reset_tokens", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      userId: varchar("user_id").notNull().references(() => users.id),
      token: text("token").notNull().unique(),
      expiresAt: timestamp("expires_at").notNull(),
      used: boolean("used").default(false),
      createdAt: timestamp("created_at").defaultNow()
    });
    passwordResetTokensRelations = relations(passwordResetTokens, ({ one }) => ({
      user: one(users, {
        fields: [passwordResetTokens.userId],
        references: [users.id]
      })
    }));
    insertPasswordResetTokenSchema = createInsertSchema(passwordResetTokens).omit({
      id: true,
      createdAt: true
    });
    notifications = pgTable("notifications", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
      type: text("type").notNull(),
      title: text("title").notNull(),
      body: text("body").notNull(),
      link: text("link"),
      isRead: boolean("is_read").default(false),
      createdAt: timestamp("created_at").defaultNow()
    });
    insertNotificationSchema = createInsertSchema(notifications);
    serviceAreas = pgTable("service_areas", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      city: text("city").notNull(),
      state: text("state").notNull(),
      stateCode: varchar("state_code", { length: 2 }).notNull(),
      isActive: boolean("is_active").notNull().default(true),
      centerLat: decimal("center_lat", { precision: 10, scale: 7 }),
      centerLng: decimal("center_lng", { precision: 10, scale: 7 }),
      radiusMiles: integer("radius_miles").default(25),
      notes: text("notes"),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    platformSettings = pgTable("platform_settings", {
      key: text("key").primaryKey(),
      value: jsonb("value"),
      updatedBy: varchar("updated_by"),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    auditLogs = pgTable("audit_logs", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      actorId: varchar("actor_id"),
      actorEmail: text("actor_email"),
      action: text("action").notNull(),
      entityType: text("entity_type"),
      entityId: varchar("entity_id"),
      detail: text("detail"),
      metadata: jsonb("metadata").$type(),
      createdAt: timestamp("created_at").defaultNow()
    });
    pushSubscriptions = pgTable("push_subscriptions", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
      endpoint: text("endpoint").notNull().unique(),
      p256dh: text("p256dh").notNull(),
      auth: text("auth").notNull(),
      userAgent: text("user_agent"),
      createdAt: timestamp("created_at").defaultNow()
    });
    tripInspections = pgTable("trip_inspections", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      tripId: varchar("trip_id").notNull().references(() => trips.id, { onDelete: "cascade" }),
      phase: text("phase").notNull(),
      // check_in | check_out
      submittedBy: varchar("submitted_by").notNull().references(() => users.id),
      submitterRole: text("submitter_role").notNull(),
      // renter | host | admin
      photos: jsonb("photos").$type().notNull().default([]),
      odometer: integer("odometer"),
      fuelLevel: integer("fuel_level"),
      // percent 0-100 (battery for EVs)
      notes: text("notes"),
      createdAt: timestamp("created_at").defaultNow()
    });
    damageClaims = pgTable("damage_claims", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      tripId: varchar("trip_id").notNull().references(() => trips.id),
      vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id),
      filedBy: varchar("filed_by").notNull().references(() => users.id),
      againstUserId: varchar("against_user_id").references(() => users.id),
      category: text("category").notNull().default("damage"),
      // damage | cleaning | fuel | late_return | other
      description: text("description").notNull(),
      amountRequested: decimal("amount_requested", { precision: 10, scale: 2 }).notNull(),
      amountApproved: decimal("amount_approved", { precision: 10, scale: 2 }),
      photos: jsonb("photos").$type().notNull().default([]),
      status: text("status").notNull().default("open"),
      // open | under_review | approved | denied | paid | closed
      events: jsonb("events").$type().notNull().default([]),
      reviewedBy: varchar("reviewed_by"),
      resolvedAt: timestamp("resolved_at"),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    promoCodes = pgTable("promo_codes", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      code: text("code").notNull().unique(),
      description: text("description"),
      discountType: text("discount_type").notNull(),
      // percent | fixed
      amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
      maxDiscount: decimal("max_discount", { precision: 10, scale: 2 }),
      minTripTotal: decimal("min_trip_total", { precision: 10, scale: 2 }),
      startsAt: timestamp("starts_at"),
      endsAt: timestamp("ends_at"),
      maxRedemptions: integer("max_redemptions"),
      perUserLimit: integer("per_user_limit").default(1),
      firstTripOnly: boolean("first_trip_only").default(false),
      isActive: boolean("is_active").notNull().default(true),
      createdBy: varchar("created_by"),
      createdAt: timestamp("created_at").defaultNow(),
      updatedAt: timestamp("updated_at").defaultNow()
    });
    userCredits = pgTable("user_credits", {
      id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
      userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
      amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
      // + earned, - spent
      reason: text("reason").notNull(),
      // referral_reward | referral_welcome | trip_payment | trip_refund | admin_adjustment
      tripId: varchar("trip_id"),
      note: text("note"),
      createdBy: varchar("created_by"),
      createdAt: timestamp("created_at").defaultNow()
    });
  }
});

// server/db.ts
var db_exports = {};
__export(db_exports, {
  db: () => db,
  pool: () => pool
});
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
var Pool, pool, db;
var init_db = __esm({
  "server/db.ts"() {
    "use strict";
    init_schema();
    ({ Pool } = pg);
    if (!process.env.DATABASE_URL) {
      throw new Error(
        "DATABASE_URL must be set. Did you forget to provision a database?"
      );
    }
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    db = drizzle(pool, { schema: schema_exports });
  }
});

// server/index.ts
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

// server/routes.ts
import { createServer } from "node:http";
import * as crypto6 from "node:crypto";
import * as fs5 from "node:fs";
import * as path5 from "node:path";

// server/storage.ts
init_schema();
init_db();
import { eq, desc, and, gte, lte, or, sql as sql2, notInArray } from "drizzle-orm";
var DatabaseStorage = class {
  async getUser(id) {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || void 0;
  }
  async getUserByEmail(email) {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || void 0;
  }
  async createUser(insertUser) {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }
  async getAllUsers() {
    return db.select().from(users).orderBy(desc(users.createdAt));
  }
  async updateUser(id, updates) {
    const [result] = await db.update(users).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(users.id, id)).returning();
    return result || void 0;
  }
  async deleteUser(id) {
    const result = await db.delete(users).where(eq(users.id, id));
    return true;
  }
  async getVehicle(id) {
    const [vehicle] = await db.select().from(vehicles).where(eq(vehicles.id, id));
    return vehicle || void 0;
  }
  async getAllVehicles() {
    return db.select().from(vehicles).orderBy(desc(vehicles.createdAt));
  }
  async getAvailableVehicles() {
    return db.select().from(vehicles).where(eq(vehicles.isAvailable, true)).orderBy(desc(vehicles.createdAt));
  }
  async createVehicle(insertVehicle) {
    const [vehicle] = await db.insert(vehicles).values(insertVehicle).returning();
    return vehicle;
  }
  async updateVehicle(id, updates) {
    const [vehicle] = await db.update(vehicles).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(vehicles.id, id)).returning();
    return vehicle || void 0;
  }
  async deleteVehicle(id) {
    await db.delete(vehicles).where(eq(vehicles.id, id));
    return true;
  }
  async getTrip(id) {
    const [trip] = await db.select().from(trips).where(eq(trips.id, id));
    return trip || void 0;
  }
  async getTripsByUser(userId) {
    return db.select().from(trips).where(eq(trips.userId, userId)).orderBy(desc(trips.createdAt));
  }
  async getAllTrips() {
    return db.select().from(trips).orderBy(desc(trips.createdAt));
  }
  async createTrip(insertTrip) {
    const [trip] = await db.insert(trips).values(insertTrip).returning();
    return trip;
  }
  async updateTrip(id, updates) {
    const [trip] = await db.update(trips).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(trips.id, id)).returning();
    return trip || void 0;
  }
  async getFavoritesByUser(userId) {
    return db.select().from(favorites).where(eq(favorites.userId, userId));
  }
  async addFavorite(insertFavorite) {
    const [favorite] = await db.insert(favorites).values(insertFavorite).returning();
    return favorite;
  }
  async removeFavorite(userId, vehicleId) {
    await db.delete(favorites).where(
      and(eq(favorites.userId, userId), eq(favorites.vehicleId, vehicleId))
    );
    return true;
  }
  async getReviewsByVehicle(vehicleId) {
    return db.select().from(reviews).where(eq(reviews.vehicleId, vehicleId)).orderBy(desc(reviews.createdAt));
  }
  async getReviewsByUser(userId) {
    return db.select().from(reviews).where(eq(reviews.userId, userId)).orderBy(desc(reviews.createdAt));
  }
  async createReview(insertReview) {
    const [review] = await db.insert(reviews).values(insertReview).returning();
    if (insertReview.tripId) {
      await db.update(trips).set({ hasReview: true }).where(eq(trips.id, insertReview.tripId));
    }
    const vehicleReviews = await this.getReviewsByVehicle(insertReview.vehicleId);
    const avgRating = vehicleReviews.reduce((sum, r) => sum + r.rating, 0) / vehicleReviews.length;
    await db.update(vehicles).set({
      rating: avgRating.toFixed(1),
      reviewCount: vehicleReviews.length
    }).where(eq(vehicles.id, insertReview.vehicleId));
    return review;
  }
  async updateReview(id, updates) {
    const [review] = await db.update(reviews).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(reviews.id, id)).returning();
    return review || void 0;
  }
  async getPushTokensByUser(userId) {
    return db.select().from(pushTokens).where(and(eq(pushTokens.userId, userId), eq(pushTokens.isActive, true)));
  }
  async registerPushToken(insertToken) {
    const existing = await db.select().from(pushTokens).where(eq(pushTokens.token, insertToken.token));
    if (existing.length > 0) {
      const [updated] = await db.update(pushTokens).set({ isActive: true, updatedAt: /* @__PURE__ */ new Date() }).where(eq(pushTokens.token, insertToken.token)).returning();
      return updated;
    }
    const [token] = await db.insert(pushTokens).values(insertToken).returning();
    return token;
  }
  async deactivatePushToken(token) {
    await db.update(pushTokens).set({ isActive: false, updatedAt: /* @__PURE__ */ new Date() }).where(eq(pushTokens.token, token));
    return true;
  }
  async getAvailabilitySlots(vehicleId, startDate, endDate) {
    return db.select().from(availabilitySlots).where(
      and(
        eq(availabilitySlots.vehicleId, vehicleId),
        or(
          and(gte(availabilitySlots.startTime, startDate), lte(availabilitySlots.startTime, endDate)),
          and(gte(availabilitySlots.endTime, startDate), lte(availabilitySlots.endTime, endDate)),
          and(lte(availabilitySlots.startTime, startDate), gte(availabilitySlots.endTime, endDate))
        )
      )
    );
  }
  async createAvailabilitySlot(insertSlot) {
    const [slot] = await db.insert(availabilitySlots).values(insertSlot).returning();
    return slot;
  }
  async deleteAvailabilitySlot(id) {
    await db.delete(availabilitySlots).where(eq(availabilitySlots.id, id));
    return true;
  }
  async checkAvailability(vehicleId, startDate, endDate) {
    const conflictingTrips = await db.select().from(trips).where(
      and(
        eq(trips.vehicleId, vehicleId),
        or(eq(trips.status, "upcoming"), eq(trips.status, "active")),
        or(
          and(gte(trips.startDate, startDate), lte(trips.startDate, endDate)),
          and(gte(trips.endDate, startDate), lte(trips.endDate, endDate)),
          and(lte(trips.startDate, startDate), gte(trips.endDate, endDate))
        )
      )
    );
    const blockedSlots = await db.select().from(availabilitySlots).where(
      and(
        eq(availabilitySlots.vehicleId, vehicleId),
        eq(availabilitySlots.isBlocked, true),
        or(
          and(gte(availabilitySlots.startTime, startDate), lte(availabilitySlots.startTime, endDate)),
          and(gte(availabilitySlots.endTime, startDate), lte(availabilitySlots.endTime, endDate)),
          and(lte(availabilitySlots.startTime, startDate), gte(availabilitySlots.endTime, endDate))
        )
      )
    );
    return conflictingTrips.length === 0 && blockedSlots.length === 0;
  }
  async getOwnerProfile(userId) {
    const [profile] = await db.select().from(ownerProfiles).where(eq(ownerProfiles.userId, userId));
    return profile || void 0;
  }
  async createOwnerProfile(insertProfile) {
    const [profile] = await db.insert(ownerProfiles).values(insertProfile).returning();
    await db.update(users).set({ isOwner: true }).where(eq(users.id, insertProfile.userId));
    return profile;
  }
  async updateOwnerProfile(id, updates) {
    const [profile] = await db.update(ownerProfiles).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(ownerProfiles.id, id)).returning();
    return profile || void 0;
  }
  async getOwnerVehicles(ownerId) {
    return db.select().from(ownerVehicles).where(eq(ownerVehicles.ownerId, ownerId));
  }
  async createOwnerVehicle(insertOwnerVehicle) {
    const [ownerVehicle] = await db.insert(ownerVehicles).values(insertOwnerVehicle).returning();
    return ownerVehicle;
  }
  async updateOwnerVehicle(id, updates) {
    const [ownerVehicle] = await db.update(ownerVehicles).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(ownerVehicles.id, id)).returning();
    return ownerVehicle || void 0;
  }
  async deleteOwnerVehicle(id) {
    await db.delete(ownerVehicles).where(eq(ownerVehicles.id, id));
    return true;
  }
  async getFilteredVehicles(filters) {
    let query = db.select().from(vehicles).where(eq(vehicles.isAvailable, true));
    const conditions = [eq(vehicles.isAvailable, true)];
    if (filters.fuelType) {
      conditions.push(eq(vehicles.fuelType, filters.fuelType));
    }
    if (filters.transmission) {
      conditions.push(eq(vehicles.transmission, filters.transmission));
    }
    if (filters.type) {
      conditions.push(eq(vehicles.type, filters.type));
    }
    if (filters.minPrice) {
      conditions.push(sql2`COALESCE(${vehicles.pricePerDay}, ${vehicles.pricePerHour} * 8) >= ${filters.minPrice}`);
    }
    if (filters.maxPrice) {
      conditions.push(sql2`COALESCE(${vehicles.pricePerDay}, ${vehicles.pricePerHour} * 8) <= ${filters.maxPrice}`);
    }
    if (filters.minSeats) {
      conditions.push(gte(vehicles.seats, filters.minSeats));
    }
    const allVehicles = await db.select().from(vehicles).where(and(...conditions)).orderBy(desc(vehicles.createdAt));
    let result = allVehicles;
    if (filters.features && filters.features.length > 0) {
      result = result.filter((v) => {
        const vehicleFeatures = v.features || [];
        return filters.features.every((f) => vehicleFeatures.includes(f));
      });
    }
    if (filters.lat && filters.lng && filters.radius) {
      result = result.filter((v) => {
        if (!v.locationLat || !v.locationLng) return true;
        const lat1 = filters.lat;
        const lon1 = filters.lng;
        const lat2 = parseFloat(v.locationLat);
        const lon2 = parseFloat(v.locationLng);
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const distance = R * c;
        return distance <= filters.radius;
      });
    }
    return result;
  }
  async getPendingVerifications() {
    return db.select().from(vehicleVerifications).where(eq(vehicleVerifications.status, "pending")).orderBy(desc(vehicleVerifications.submittedAt));
  }
  async getAllVerifications() {
    return db.select().from(vehicleVerifications).orderBy(desc(vehicleVerifications.createdAt));
  }
  async getVerification(id) {
    const [verification] = await db.select().from(vehicleVerifications).where(eq(vehicleVerifications.id, id));
    return verification || void 0;
  }
  async createVerification(data) {
    const [verification] = await db.insert(vehicleVerifications).values(data).returning();
    return verification;
  }
  async updateVerification(id, updates) {
    const [verification] = await db.update(vehicleVerifications).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(vehicleVerifications.id, id)).returning();
    return verification || void 0;
  }
  async getInsurancePolicies() {
    return db.select().from(insurancePolicies).orderBy(desc(insurancePolicies.createdAt));
  }
  async getInsurancePolicy(id) {
    const [policy] = await db.select().from(insurancePolicies).where(eq(insurancePolicies.id, id));
    return policy || void 0;
  }
  async getInsurancePoliciesByOwner(ownerId) {
    return db.select().from(insurancePolicies).where(eq(insurancePolicies.ownerId, ownerId));
  }
  async createInsurancePolicy(data) {
    const [policy] = await db.insert(insurancePolicies).values(data).returning();
    return policy;
  }
  async updateInsurancePolicy(id, updates) {
    const [policy] = await db.update(insurancePolicies).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(insurancePolicies.id, id)).returning();
    return policy || void 0;
  }
  async getAllPayments() {
    return db.select().from(payments).orderBy(desc(payments.createdAt));
  }
  async getPayment(id) {
    const [payment] = await db.select().from(payments).where(eq(payments.id, id));
    return payment || void 0;
  }
  async getPaymentByTrip(tripId) {
    const [payment] = await db.select().from(payments).where(eq(payments.tripId, tripId));
    return payment || void 0;
  }
  async createPayment(data) {
    const [payment] = await db.insert(payments).values(data).returning();
    return payment;
  }
  async updatePayment(id, updates) {
    const [payment] = await db.update(payments).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(payments.id, id)).returning();
    return payment || void 0;
  }
  async getAllPayouts() {
    return db.select().from(payouts).orderBy(desc(payouts.createdAt));
  }
  async createPayout(data) {
    const [payout] = await db.insert(payouts).values(data).returning();
    return payout;
  }
  async updatePayout(id, updates) {
    const [payout] = await db.update(payouts).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(payouts.id, id)).returning();
    return payout || void 0;
  }
  /**
   * Money actually taken per trip: completed (captured, not refunded) payments,
   * leaving out trips that were cancelled, declined or expired. This is the one
   * definition of "gross bookings", so unpaid or cancelled bookings never count.
   */
  async paidAmountByTrip() {
    const rows2 = await db.select({ tripId: payments.tripId, amount: payments.amount }).from(payments).innerJoin(trips, eq(trips.id, payments.tripId)).where(and(
      eq(payments.status, "completed"),
      notInArray(trips.status, ["cancelled", "declined", "expired"])
    ));
    const paid = /* @__PURE__ */ new Map();
    for (const r of rows2) paid.set(r.tripId, (paid.get(r.tripId) ?? 0) + parseFloat(r.amount || "0"));
    return paid;
  }
  async getAnalytics() {
    const allTrips = await this.getAllTrips();
    const allPayments = await this.getAllPayments();
    const pendingVerifs = await this.getPendingVerifications();
    const owners = await db.select().from(ownerProfiles);
    const paid = await this.paidAmountByTrip();
    const totalRevenue = Array.from(paid.values()).reduce((sum, n) => sum + n, 0);
    const platformFees = allPayments.reduce((sum, p) => sum + parseFloat(p.platformFee || "0"), 0);
    const tripsByStatus = [
      { status: "upcoming", count: allTrips.filter((t) => t.status === "upcoming").length },
      { status: "active", count: allTrips.filter((t) => t.status === "active").length },
      { status: "completed", count: allTrips.filter((t) => t.status === "completed").length },
      { status: "cancelled", count: allTrips.filter((t) => t.status === "cancelled").length }
    ];
    const revenueByMonth = [];
    const monthMap = /* @__PURE__ */ new Map();
    allTrips.forEach((trip) => {
      const month = new Date(trip.createdAt).toISOString().slice(0, 7);
      monthMap.set(month, (monthMap.get(month) || 0) + (paid.get(trip.id) ?? 0));
    });
    monthMap.forEach((revenue, month) => {
      revenueByMonth.push({ month, revenue });
    });
    revenueByMonth.sort((a, b) => a.month.localeCompare(b.month));
    const vehicleTrips = /* @__PURE__ */ new Map();
    for (const trip of allTrips) {
      const existing = vehicleTrips.get(trip.vehicleId) || { count: 0, revenue: 0, name: "" };
      existing.count++;
      existing.revenue += paid.get(trip.id) ?? 0;
      vehicleTrips.set(trip.vehicleId, existing);
    }
    const allVehicles = await this.getAllVehicles();
    const vehicleNames = new Map(allVehicles.map((v) => [v.id, v.name]));
    const topVehicles = Array.from(vehicleTrips.entries()).map(([id, data]) => ({ id, name: vehicleNames.get(id) || "Unknown", trips: data.count, revenue: data.revenue })).sort((a, b) => b.revenue - a.revenue).slice(0, 10);
    return {
      totalRevenue,
      totalTrips: allTrips.length,
      completedTrips: allTrips.filter((t) => t.status === "completed").length,
      activeTrips: allTrips.filter((t) => t.status === "active").length,
      pendingVerifications: pendingVerifs.length,
      totalOwners: owners.length,
      totalPayments: allPayments.length,
      platformFees,
      revenueByMonth,
      tripsByStatus,
      topVehicles
    };
  }
  async getUserDocuments(userId) {
    return db.select().from(userDocuments).where(eq(userDocuments.userId, userId)).orderBy(desc(userDocuments.createdAt));
  }
  async getUserDocumentById(id) {
    const [doc] = await db.select().from(userDocuments).where(eq(userDocuments.id, id));
    return doc || void 0;
  }
  async getAllUserDocuments() {
    return db.select().from(userDocuments).orderBy(desc(userDocuments.submittedAt));
  }
  async getPendingUserDocuments() {
    return db.select().from(userDocuments).where(eq(userDocuments.verificationStatus, "pending")).orderBy(desc(userDocuments.submittedAt));
  }
  async createUserDocument(data) {
    const [doc] = await db.insert(userDocuments).values(data).returning();
    return doc;
  }
  async updateUserDocument(id, updates) {
    const [doc] = await db.update(userDocuments).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(userDocuments.id, id)).returning();
    return doc || void 0;
  }
  async deleteUserDocument(id) {
    const result = await db.delete(userDocuments).where(eq(userDocuments.id, id));
    return true;
  }
  // Messaging methods
  async getConversationsByUser(userId) {
    return db.select().from(conversations).where(or(
      eq(conversations.participant1Id, userId),
      eq(conversations.participant2Id, userId)
    )).orderBy(desc(conversations.lastMessageAt));
  }
  async getConversation(id) {
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, id));
    return conv || void 0;
  }
  async findExistingConversation(participant1Id, participant2Id, vehicleId) {
    const [conv] = await db.select().from(conversations).where(and(
      or(
        and(eq(conversations.participant1Id, participant1Id), eq(conversations.participant2Id, participant2Id)),
        and(eq(conversations.participant1Id, participant2Id), eq(conversations.participant2Id, participant1Id))
      ),
      vehicleId ? eq(conversations.vehicleId, vehicleId) : sql2`true`
    ));
    return conv || void 0;
  }
  async createConversation(data) {
    const [conv] = await db.insert(conversations).values(data).returning();
    return conv;
  }
  async updateConversation(id, updates) {
    const [conv] = await db.update(conversations).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(conversations.id, id)).returning();
    return conv || void 0;
  }
  async getMessagesByConversation(conversationId) {
    return db.select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(messages.createdAt);
  }
  async createMessage(data) {
    const [msg] = await db.insert(messages).values(data).returning();
    return msg;
  }
  async markMessagesAsRead(conversationId, userId) {
    await db.update(messages).set({ isRead: true }).where(and(
      eq(messages.conversationId, conversationId),
      sql2`${messages.senderId} != ${userId}`
    ));
  }
  async getUnreadMessageCount(userId) {
    const convs = await this.getConversationsByUser(userId);
    let count2 = 0;
    for (const conv of convs) {
      if (conv.participant1Id === userId) {
        count2 += conv.participant1Unread || 0;
      } else {
        count2 += conv.participant2Unread || 0;
      }
    }
    return count2;
  }
  async createPasswordResetToken(userId, token, expiresAt) {
    const [result] = await db.insert(passwordResetTokens).values({ userId, token, expiresAt }).returning();
    return result;
  }
  async getPasswordResetToken(token) {
    const [result] = await db.select().from(passwordResetTokens).where(and(
      eq(passwordResetTokens.token, token),
      eq(passwordResetTokens.used, false),
      gte(passwordResetTokens.expiresAt, /* @__PURE__ */ new Date())
    ));
    return result || void 0;
  }
  async markTokenUsed(token) {
    await db.update(passwordResetTokens).set({ used: true }).where(eq(passwordResetTokens.token, token));
  }
  async createNotification(data) {
    const [result] = await db.insert(notifications).values(data).returning();
    return result;
  }
  async getNotifications(userId, limit = 50) {
    return db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt)).limit(limit);
  }
  async getUnreadNotificationCount(userId) {
    const result = await db.select({ count: sql2`count(*)` }).from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
    return Number(result[0]?.count ?? 0);
  }
  async markNotificationRead(id, userId) {
    await db.update(notifications).set({ isRead: true }).where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
  }
  async markAllNotificationsRead(userId) {
    await db.update(notifications).set({ isRead: true }).where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  }
};
var storage = new DatabaseStorage();

// server/routes.ts
init_schema();
import * as bcrypt from "bcryptjs";

// server/seedIfEmpty.ts
init_db();
init_schema();
import { sql as sql3 } from "drizzle-orm";
var DEV_VEHICLES = [
  {
    id: "e2811f8e-ffe4-43a9-9f25-89cebd1a2a0c",
    name: "Tesla Model 3",
    brand: "Tesla",
    model: "Model 3",
    year: 2024,
    type: "sedan",
    pricePerHour: "2.25",
    pricePerDay: "18.00",
    imageUrl: "https://images.unsplash.com/photo-1560958089-b8a1929cea89?w=800",
    rating: "4.9",
    reviewCount: 127,
    seats: 5,
    fuelType: "electric",
    transmission: "automatic",
    features: ["Autopilot", "Premium Sound", "Heated Seats", "Navigation"],
    locationAddress: "123 Market St, San Francisco, CA",
    locationLat: "37.7937",
    locationLng: "-122.3965",
    isAvailable: true
  },
  {
    id: "b5a7228a-3c30-464e-a81a-6c7b7102658d",
    name: "BMW X5",
    brand: "BMW",
    model: "X5",
    year: 2023,
    type: "suv",
    pricePerHour: "3.50",
    pricePerDay: "28.00",
    imageUrl: "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=800",
    rating: "4.7",
    reviewCount: 89,
    seats: 7,
    fuelType: "gas",
    transmission: "automatic",
    features: ["Leather Seats", "Panoramic Roof", "Apple CarPlay", "Parking Sensors"],
    locationAddress: "456 Mission St, San Francisco, CA",
    locationLat: "37.7879",
    locationLng: "-122.4007",
    isAvailable: true
  },
  {
    id: "8946bfb9-8efd-4a08-9854-841f44846aba",
    name: "Porsche 911",
    brand: "Porsche",
    model: "911",
    year: 2024,
    type: "sports",
    pricePerHour: "8.12",
    pricePerDay: "65.00",
    imageUrl: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=800",
    rating: "5.0",
    reviewCount: 45,
    seats: 2,
    fuelType: "gas",
    transmission: "manual",
    features: ["Sport Exhaust", "Track Mode", "Carbon Fiber Interior", "Launch Control"],
    locationAddress: "789 Folsom St, San Francisco, CA",
    locationLat: "37.7847",
    locationLng: "-122.3927",
    isAvailable: true
  },
  {
    id: "c06be65e-bb59-418d-af78-7d491fa0bdad",
    name: "Toyota Camry",
    brand: "Toyota",
    model: "Camry",
    year: 2023,
    type: "sedan",
    pricePerHour: "1.50",
    pricePerDay: "12.00",
    imageUrl: "https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?w=800",
    rating: "4.6",
    reviewCount: 203,
    seats: 5,
    fuelType: "hybrid",
    transmission: "automatic",
    features: ["Fuel Efficient", "Bluetooth", "Backup Camera", "USB Charging"],
    locationAddress: "321 Howard St, San Francisco, CA",
    locationLat: "37.7889",
    locationLng: "-122.3952",
    isAvailable: true
  },
  {
    id: "37a4e7fc-eff2-40d1-b97e-8a27dbd4ccd3",
    name: "Mercedes-Benz GLE",
    brand: "Mercedes-Benz",
    model: "GLE",
    year: 2024,
    type: "suv",
    pricePerHour: "5.25",
    pricePerDay: "42.00",
    imageUrl: "https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=800",
    rating: "4.9",
    reviewCount: 58,
    seats: 5,
    fuelType: "gas",
    transmission: "automatic",
    features: ["Air Suspension", "Burmester Sound", "MBUX", "360 Camera"],
    locationAddress: "888 Brannan St, San Francisco, CA",
    locationLat: "37.7718",
    locationLng: "-122.4031",
    isAvailable: true
  },
  {
    id: "54facea2-3d6f-4828-97d5-b1a82b06af1d",
    name: "Chevrolet Corvette",
    brand: "Chevrolet",
    model: "Corvette",
    year: 2024,
    type: "sports",
    pricePerHour: "9.38",
    pricePerDay: "75.00",
    imageUrl: "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=800",
    rating: "5.0",
    reviewCount: 32,
    seats: 2,
    fuelType: "gas",
    transmission: "automatic",
    features: ["Mid-Engine", "Magnetic Ride", "Performance Data Recorder", "Z51 Package"],
    locationAddress: "100 Embarcadero, San Francisco, CA",
    locationLat: "37.7941",
    locationLng: "-122.3931",
    isAvailable: true
  },
  {
    id: "fd3c1a22-5b44-4e7a-8d59-2c6f90a1b3e8",
    name: "Ford Mustang GT",
    brand: "Ford",
    model: "Mustang GT",
    year: 2024,
    type: "sports",
    pricePerHour: "4.38",
    pricePerDay: "35.00",
    imageUrl: "https://images.unsplash.com/photo-1584345604476-8ec5f82d5b21?w=800",
    rating: "4.8",
    reviewCount: 76,
    seats: 4,
    fuelType: "gas",
    transmission: "manual",
    features: ["V8 Engine", "Active Exhaust", "Track Apps", "Premium Audio"],
    locationAddress: "555 California St, San Francisco, CA",
    locationLat: "37.7922",
    locationLng: "-122.4036",
    isAvailable: true
  },
  {
    id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    name: "Honda CR-V",
    brand: "Honda",
    model: "CR-V",
    year: 2023,
    type: "suv",
    pricePerHour: "1.88",
    pricePerDay: "15.00",
    imageUrl: "https://images.unsplash.com/photo-1568844293986-8c3a4c5c5bd7?w=800",
    rating: "4.5",
    reviewCount: 156,
    seats: 5,
    fuelType: "hybrid",
    transmission: "automatic",
    features: ["Honda Sensing", "Apple CarPlay", "Wireless Charging", "Roof Rails"],
    locationAddress: "999 Van Ness Ave, San Francisco, CA",
    locationLat: "37.7858",
    locationLng: "-122.4224",
    isAvailable: true
  },
  {
    id: "ed89c42a-3432-42c6-9230-d8bbafa1ad69",
    name: "Ram ProMaster",
    brand: "Dodge",
    model: "Ram ProMaster",
    year: 2025,
    type: "van",
    pricePerHour: "2.25",
    pricePerDay: "18.00",
    imageUrl: "https://www.stellantisfleet.com/content/dam/fca-fleet/na/fleet/en_us/ramtrucks/2025/promaster/GALLERY_3.jpg.fleetimage.1440.jpg",
    rating: "4.5",
    reviewCount: 0,
    seats: 8,
    fuelType: "gas",
    transmission: "automatic",
    features: ["Heated Steering Wheel", "Heated Front Seats", "Second-Row Sunshades"],
    locationAddress: "Philadelphia, PA",
    locationLat: null,
    locationLng: null,
    isAvailable: true
  },
  {
    id: "504999d1-4ebd-4884-a966-c16d6c7cc2c0",
    name: "Chrysler Pacifica",
    brand: "Chrysler",
    model: "Pacifica",
    year: 2025,
    type: "van",
    pricePerHour: "1.88",
    pricePerDay: "15.00",
    imageUrl: "https://images.unsplash.com/photo-1502877338535-766e1452684a?w=800",
    rating: "4.5",
    reviewCount: 0,
    seats: 5,
    fuelType: "gas",
    transmission: "automatic",
    features: ["GPS", "Bluetooth", "Backup Camera", "Heated Seats", "Sunroof", "USB Charging", "Apple CarPlay", "Android Auto"],
    locationAddress: "1500 Market St, Philadelphia, PA",
    locationLat: null,
    locationLng: null,
    isAvailable: false
  },
  {
    id: "b11c5568-9fee-497c-be69-248baeff135c",
    name: "Ford F150",
    brand: "Ford",
    model: "F150",
    year: 2023,
    type: "truck",
    pricePerHour: "1.88",
    pricePerDay: "15.00",
    imageUrl: "https://images.unsplash.com/photo-1502877338535-766e1452684a?w=800",
    rating: "4.5",
    reviewCount: 0,
    seats: 5,
    fuelType: "gas",
    transmission: "automatic",
    features: ["Bluetooth", "GPS", "Android Auto", "Apple CarPlay"],
    locationAddress: "1420 Main Street, Dallas, TX",
    locationLat: null,
    locationLng: null,
    isAvailable: false
  }
];
var DEV_USERS = [
  {
    id: "7a5dffab-1f02-4c3d-9311-13671c1ef7a1",
    email: "admin@rush.com",
    name: "Admin User",
    password: "$2b$10$JyzHXCF266eKGg9rXuyvl..jHZNRIGbRbjOYUYDyUmux7Jl/zN/Ae",
    isAdmin: true,
    isOwner: false,
    rating: "5.0",
    tripsCompleted: 0,
    avatarIndex: 0
  },
  {
    id: "539ca065-9345-4e4b-929d-73111052fb60",
    email: "jarrelasparks@gmail.com",
    name: "Jarrela Sparks",
    password: "$2b$10$kkKrC0Dmz.GpNNzgwaAAdeoedAqJPG6UVAy8Z7LIJgGU11o7cVR8S",
    isAdmin: false,
    isOwner: true,
    rating: "5.0",
    tripsCompleted: 0,
    avatarIndex: 0
  },
  {
    id: "055775e6-f39e-43f7-aa05-e9d7ec949752",
    email: "dgreen610@gmail.com",
    name: "Darrin Smith",
    password: "$2b$10$pto8qSzVBJMBSdCJwWKGT.EV1WFMS/ZMYhtLaNIU5Xciq3npzzRBC",
    isAdmin: false,
    isOwner: true,
    rating: "5.0",
    tripsCompleted: 0,
    avatarIndex: 0
  },
  {
    id: "6971cbcb-1a17-4fc3-bf20-1a4929ad16c8",
    email: "nshotwell9@gmail.com",
    name: "Nice Sparks",
    password: "$2b$10$KyCgqWSjfOUobEzRcQMnI.8HxETiJoRg7lbl92vOrX9Znw7NbpHiS",
    isAdmin: false,
    isOwner: true,
    rating: "5.0",
    tripsCompleted: 0,
    avatarIndex: 0
  },
  {
    id: "50589ef2-300f-4e36-810e-5e0d36d43bbf",
    email: "tsparks@deployp2v.com",
    name: "T. Sparks",
    password: "$2b$10$hUsaWoPH89xAp35LYaE7wONIteWecjzt6N7WM4uo7ompfkZuONhAy",
    isAdmin: false,
    isOwner: true,
    rating: "5.0",
    tripsCompleted: 0,
    avatarIndex: 0
  },
  {
    id: "783de35c-f579-4bb9-82e1-5649c3cb669c",
    email: "newadmin@rush.com",
    name: "New Admin",
    password: "$2b$10$M4HmAB9ERXmLBEOqWgk4juzO72gD5n7Ewb2fBQI/WiGYRC271JSBi",
    isAdmin: true,
    isOwner: false,
    rating: "5.0",
    tripsCompleted: 0,
    avatarIndex: 0
  }
];
var DEV_OWNER_PROFILES = [
  {
    id: "d0335301-4aab-433c-acba-da858ba24754",
    userId: "539ca065-9345-4e4b-929d-73111052fb60",
    verificationStatus: "pending",
    responseRate: "100.00",
    totalEarnings: "0.00"
  },
  {
    id: "244c44e0-e12b-4aea-a538-0a8aca996b2b",
    userId: "055775e6-f39e-43f7-aa05-e9d7ec949752",
    verificationStatus: "pending",
    responseRate: "100.00",
    totalEarnings: "0.00"
  },
  {
    id: "90f90df2-5400-43e4-9f9d-295a68d2d808",
    userId: "6971cbcb-1a17-4fc3-bf20-1a4929ad16c8",
    verificationStatus: "pending",
    responseRate: "100.00",
    totalEarnings: "0.00"
  },
  {
    id: "cb9a148f-fade-464d-979b-e3839622f957",
    userId: "50589ef2-300f-4e36-810e-5e0d36d43bbf",
    verificationStatus: "pending",
    responseRate: "100.00",
    totalEarnings: "0.00"
  }
];
var DEV_OWNER_VEHICLES = [
  {
    id: "60291809-3e1f-47ba-ad7d-9838d68d2890",
    ownerId: "244c44e0-e12b-4aea-a538-0a8aca996b2b",
    vehicleId: "504999d1-4ebd-4884-a966-c16d6c7cc2c0",
    listingStatus: "pending",
    instantBook: false,
    minTripDuration: 1,
    maxTripDuration: 30
  },
  {
    id: "3e66cb90-1d7a-43ff-84db-aeba2482c317",
    ownerId: "cb9a148f-fade-464d-979b-e3839622f957",
    vehicleId: "b11c5568-9fee-497c-be69-248baeff135c",
    listingStatus: "pending",
    instantBook: false,
    minTripDuration: 1,
    maxTripDuration: 30
  }
];
var DEV_VEHICLE_VERIFICATIONS = [
  {
    id: "c0715e81-76af-4857-9a03-a764d33b5b42",
    vehicleId: "b11c5568-9fee-497c-be69-248baeff135c",
    ownerId: "cb9a148f-fade-464d-979b-e3839622f957",
    status: "pending"
  }
];
async function seedIfEmpty() {
  console.log("Checking if database needs seeding...");
  try {
    await db.insert(vehicles).values(DEV_VEHICLES).onConflictDoNothing();
    console.log("Vehicles seeded (skipped existing)");
    await db.insert(users).values(DEV_USERS).onConflictDoNothing();
    console.log("Users seeded (skipped existing)");
    await db.insert(ownerProfiles).values(DEV_OWNER_PROFILES).onConflictDoNothing();
    console.log("Owner profiles seeded (skipped existing)");
    await db.insert(ownerVehicles).values(DEV_OWNER_VEHICLES).onConflictDoNothing();
    console.log("Owner vehicles seeded (skipped existing)");
    await db.insert(vehicleVerifications).values(DEV_VEHICLE_VERIFICATIONS).onConflictDoNothing();
    console.log("Vehicle verifications seeded (skipped existing)");
    console.log("Database seeding check complete");
  } catch (error) {
    console.error("Error during database seeding:", error);
  }
}
async function migrateToDevState() {
  try {
    console.log("Starting full migration from dev state...");
    await db.execute(sql3`TRUNCATE TABLE vehicle_verifications CASCADE`);
    await db.execute(sql3`TRUNCATE TABLE owner_vehicles CASCADE`);
    await db.execute(sql3`TRUNCATE TABLE owner_profiles CASCADE`);
    await db.execute(sql3`TRUNCATE TABLE reviews CASCADE`);
    await db.execute(sql3`TRUNCATE TABLE push_tokens CASCADE`);
    await db.execute(sql3`TRUNCATE TABLE messages CASCADE`);
    await db.execute(sql3`TRUNCATE TABLE conversations CASCADE`);
    await db.execute(sql3`TRUNCATE TABLE availability_slots CASCADE`);
    await db.execute(sql3`TRUNCATE TABLE trips CASCADE`);
    await db.execute(sql3`TRUNCATE TABLE favorites CASCADE`);
    await db.execute(sql3`TRUNCATE TABLE vehicles CASCADE`);
    await db.execute(sql3`TRUNCATE TABLE users CASCADE`);
    console.log("All tables cleared");
    await db.insert(users).values(DEV_USERS);
    console.log(`Inserted ${DEV_USERS.length} users`);
    await db.insert(vehicles).values(DEV_VEHICLES);
    console.log(`Inserted ${DEV_VEHICLES.length} vehicles`);
    await db.insert(ownerProfiles).values(DEV_OWNER_PROFILES);
    console.log(`Inserted ${DEV_OWNER_PROFILES.length} owner profiles`);
    await db.insert(ownerVehicles).values(DEV_OWNER_VEHICLES);
    console.log(`Inserted ${DEV_OWNER_VEHICLES.length} owner vehicles`);
    await db.insert(vehicleVerifications).values(DEV_VEHICLE_VERIFICATIONS);
    console.log(`Inserted ${DEV_VEHICLE_VERIFICATIONS.length} vehicle verifications`);
    console.log("Migration complete!");
    return { success: true, message: "Migration completed successfully. All dev data has been copied to this environment." };
  } catch (error) {
    console.error("Migration error:", error);
    return { success: false, message: `Migration failed: ${error.message}` };
  }
}

// server/paypalClient.ts
var PAYPAL_BASE_URL = process.env.PAYPAL_MODE === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
async function getAccessToken() {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET must be set");
  }
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const response = await fetch(`${PAYPAL_BASE_URL}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials"
  });
  if (!response.ok) {
    throw new Error(`PayPal auth failed: ${response.statusText}`);
  }
  const data = await response.json();
  return data.access_token;
}
async function createPayPalOrder(amountUSD, returnUrl, cancelUrl, metadata) {
  const accessToken = await getAccessToken();
  const response = await fetch(`${PAYPAL_BASE_URL}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          amount: { currency_code: "USD", value: amountUSD },
          custom_id: JSON.stringify(metadata)
        }
      ],
      application_context: {
        return_url: returnUrl,
        cancel_url: cancelUrl,
        brand_name: "Rush Car Rentals",
        user_action: "PAY_NOW"
      }
    })
  });
  if (!response.ok) {
    const err = await response.text();
    throw new Error(`PayPal create order failed: ${err}`);
  }
  const order = await response.json();
  const approvalLink = order.links.find((l) => l.rel === "approve");
  if (!approvalLink) {
    throw new Error("PayPal approval URL not found in order response");
  }
  return { id: order.id, approvalUrl: approvalLink.href };
}
async function capturePayPalOrder(orderId) {
  const accessToken = await getAccessToken();
  const response = await fetch(
    `${PAYPAL_BASE_URL}/v2/checkout/orders/${orderId}/capture`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`
      }
    }
  );
  if (!response.ok) {
    const err = await response.text();
    throw new Error(`PayPal capture failed: ${err}`);
  }
  return response.json();
}
function getPayPalClientId() {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  if (!clientId) throw new Error("PAYPAL_CLIENT_ID is not set");
  return clientId;
}
async function refundPayPalCapture(captureId, amountUSD) {
  const accessToken = await getAccessToken();
  const response = await fetch(`${PAYPAL_BASE_URL}/v2/payments/captures/${captureId}/refund`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify(amountUSD ? { amount: { currency_code: "USD", value: amountUSD } } : {})
  });
  if (!response.ok) {
    const err = await response.text();
    throw new Error(`PayPal refund failed: ${err}`);
  }
  return response.json();
}

// server/routes.ts
init_db();
init_schema();

// server/pricing.ts
init_db();
init_schema();
import { and as and2, eq as eq2, inArray, notInArray as notInArray2, sql as sql6 } from "drizzle-orm";

// server/platform.ts
init_db();
init_schema();
import * as fs from "node:fs";
import * as path from "node:path";
import { sql as sql5 } from "drizzle-orm";

// server/migrations.ts
init_db();
import { sql as sql4 } from "drizzle-orm";
async function once(flag, run) {
  const rows2 = await db.execute(sql4`SELECT 1 FROM platform_settings WHERE key = ${"migration:" + flag}`);
  if (rows2.rows?.length) return;
  await run();
  await db.execute(sql4`INSERT INTO platform_settings (key, value, updated_by) VALUES (${"migration:" + flag}, 'true'::jsonb, 'migration') ON CONFLICT (key) DO NOTHING`);
  console.log(`Migration applied: ${flag}`);
}
async function runMigrations() {
  const columns = [
    sql4`ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_role text`,
    sql4`ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret text`,
    sql4`ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled boolean DEFAULT false`,
    sql4`ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_recovery_codes jsonb`,
    sql4`ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_code text`,
    sql4`ALTER TABLE users ADD COLUMN IF NOT EXISTS referred_by varchar`,
    sql4`ALTER TABLE users ADD COLUMN IF NOT EXISTS identity_status text DEFAULT 'none'`,
    sql4`ALTER TABLE users ADD COLUMN IF NOT EXISTS identity_session_id text`,
    sql4`ALTER TABLE users ADD COLUMN IF NOT EXISTS identity_verified_at timestamp`,
    sql4`CREATE UNIQUE INDEX IF NOT EXISTS users_referral_code_unique ON users (referral_code)`,
    sql4`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS price_per_day numeric(10,2)`,
    sql4`ALTER TABLE payments ADD COLUMN IF NOT EXISTS paypal_capture_id text`,
    sql4`ALTER TABLE trips ADD COLUMN IF NOT EXISTS credit_applied numeric(10,2)`,
    sql4`ALTER TABLE trips ADD COLUMN IF NOT EXISTS checked_in_at timestamp`,
    sql4`ALTER TABLE trips ADD COLUMN IF NOT EXISTS checked_out_at timestamp`,
    sql4`ALTER TABLE trips ADD COLUMN IF NOT EXISTS reminder_sent_at timestamp`,
    sql4`ALTER TABLE user_documents ADD COLUMN IF NOT EXISTS expiry_reminder_30_at timestamp`,
    sql4`ALTER TABLE user_documents ADD COLUMN IF NOT EXISTS expiry_reminder_7_at timestamp`,
    sql4`ALTER TABLE user_documents ADD COLUMN IF NOT EXISTS expired_notice_at timestamp`
  ];
  for (const q of columns) await db.execute(q);
  await db.execute(sql4`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      endpoint text NOT NULL UNIQUE,
      p256dh text NOT NULL,
      auth text NOT NULL,
      user_agent text,
      created_at timestamp DEFAULT now()
    )`);
  await db.execute(sql4`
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
  await db.execute(sql4`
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
  await db.execute(sql4`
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
  await db.execute(sql4`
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
  await db.execute(sql4`UPDATE users SET admin_role = 'super' WHERE is_admin = true AND admin_role IS NULL`);
  await once("pricing_v2_hourly_daily", async () => {
    await db.execute(sql4`
      UPDATE vehicles
      SET price_per_day = price_per_hour,
          price_per_hour = ROUND(price_per_hour / 8.0, 2)
      WHERE price_per_day IS NULL`);
  });
}

// server/platform.ts
var DEFAULT_SETTINGS = {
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
  referralReferrerCredit: 20,
  referralNewUserDiscount: 15,
  identityEnabled: false,
  stripeSecretKey: "",
  stripeWebhookSecret: ""
};
var SECRET_SETTINGS = ["smtpPass", "stripeSecretKey", "stripeWebhookSecret"];
var RULES = {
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
  referralReferrerCredit: { kind: "number", min: 0, max: 500 },
  referralNewUserDiscount: { kind: "number", min: 0, max: 500 },
  identityEnabled: { kind: "boolean" },
  stripeSecretKey: { kind: "string", max: 300 },
  stripeWebhookSecret: { kind: "string", max: 300 }
};
var cache = { ...DEFAULT_SETTINGS };
function validateSettings(input) {
  const values = {};
  for (const [key, raw] of Object.entries(input)) {
    const rule = RULES[key];
    if (!rule) continue;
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
  return { values };
}
async function loadSettings() {
  const rows2 = await db.select().from(platformSettings);
  const next = { ...DEFAULT_SETTINGS };
  for (const row of rows2) {
    if (row.key in DEFAULT_SETTINGS) next[row.key] = row.value;
  }
  cache = next;
  return next;
}
function getSettings() {
  return cache;
}
async function saveSettings(values, updatedBy) {
  for (const [key, value] of Object.entries(values)) {
    await db.insert(platformSettings).values({ key, value, updatedBy, updatedAt: /* @__PURE__ */ new Date() }).onConflictDoUpdate({ target: platformSettings.key, set: { value, updatedBy, updatedAt: /* @__PURE__ */ new Date() } });
  }
  return loadSettings();
}
function publicSettings(s = cache) {
  const { smtpPass, stripeSecretKey, stripeWebhookSecret, ...rest } = s;
  return {
    ...rest,
    smtpPassSet: Boolean(smtpPass),
    stripeSecretKeySet: Boolean(stripeSecretKey),
    stripeWebhookSecretSet: Boolean(stripeWebhookSecret)
  };
}
async function getInternal(key) {
  const rows2 = await db.execute(sql5`SELECT value FROM platform_settings WHERE key = ${"internal:" + key}`);
  return rows2.rows?.[0]?.value;
}
async function setInternal(key, value) {
  await db.insert(platformSettings).values({ key: "internal:" + key, value, updatedBy: "system" }).onConflictDoUpdate({ target: platformSettings.key, set: { value, updatedAt: /* @__PURE__ */ new Date() } });
}
async function audit(actor3, action, detail, entity, metadata) {
  try {
    await db.insert(auditLogs).values({
      actorId: actor3?.id ?? null,
      actorEmail: actor3?.email ?? null,
      action,
      detail,
      entityType: entity?.type ?? null,
      entityId: entity?.id ?? null,
      metadata: metadata ?? null
    });
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}
async function ensurePlatformSchema() {
  await db.execute(sql5`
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
  await db.execute(sql5`
    CREATE TABLE IF NOT EXISTS platform_settings (
      key text PRIMARY KEY,
      value jsonb,
      updated_by varchar,
      updated_at timestamp DEFAULT now()
    )`);
  await db.execute(sql5`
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
async function importLegacyFiles() {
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
            notes: a.note || null
          });
        }
      }
      const existingSettings = await db.select({ key: platformSettings.key }).from(platformSettings).limit(1);
      if (existingSettings.length === 0) {
        const mapped = { ...rest };
        if (platformFeePercent != null) mapped.hostPlatformFeePercent = platformFeePercent;
        const result = validateSettings(mapped);
        if ("values" in result) {
          for (const [key, value] of Object.entries(result.values)) {
            await db.insert(platformSettings).values({ key, value, updatedBy: "legacy-import" }).onConflictDoNothing();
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
            createdAt: e.ts ? new Date(e.ts) : /* @__PURE__ */ new Date()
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

// server/pricing.ts
var round2 = (n) => Math.round(n * 100) / 100;
var DEAD_STATUSES = ["cancelled", "declined", "expired"];
function vehicleRates(v) {
  const hourly = Number(v.pricePerHour) || 0;
  const daily = v.pricePerDay != null && Number(v.pricePerDay) > 0 ? Number(v.pricePerDay) : round2(hourly * 8);
  return { hourly, daily };
}
function tripBaseCost(hourly, daily, hours) {
  const fullDays = Math.floor(hours / 24);
  const extraHours = hours - fullDays * 24;
  return round2(fullDays * daily + Math.min(extraHours * hourly, daily));
}
var QuoteError = class extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
};
async function creditBalance(userId) {
  const [row] = await db.select({ total: sql6`COALESCE(SUM(${userCredits.amount}), 0)` }).from(userCredits).where(eq2(userCredits.userId, userId));
  return round2(Number(row?.total ?? 0));
}
async function liveTripCount(userId) {
  const [row] = await db.select({ n: sql6`count(*)::int` }).from(trips).where(and2(eq2(trips.userId, userId), notInArray2(trips.status, [...DEAD_STATUSES, "awaiting_payment"])));
  return row?.n ?? 0;
}
async function evaluatePromo(rawCode, userId, baseCost, excludeTripId) {
  const code = rawCode.trim().toUpperCase();
  const [promo] = await db.select().from(promoCodes).where(eq2(promoCodes.code, code));
  if (!promo || !promo.isActive) return { error: "That promo code isn't valid" };
  const now = Date.now();
  if (promo.startsAt && new Date(promo.startsAt).getTime() > now) return { error: "That promo code isn't active yet" };
  if (promo.endsAt && new Date(promo.endsAt).getTime() < now) return { error: "That promo code has expired" };
  if (promo.minTripTotal && baseCost < Number(promo.minTripTotal)) {
    return { error: `That code needs a trip of at least $${Number(promo.minTripTotal).toFixed(2)}` };
  }
  const used = and2(
    eq2(trips.promoCode, code),
    notInArray2(trips.status, DEAD_STATUSES),
    excludeTripId ? sql6`${trips.id} <> ${excludeTripId}` : sql6`true`
  );
  if (promo.maxRedemptions != null) {
    const [r] = await db.select({ n: sql6`count(*)::int` }).from(trips).where(used);
    if ((r?.n ?? 0) >= promo.maxRedemptions) return { error: "That promo code has been fully used" };
  }
  if (userId) {
    if (promo.perUserLimit != null) {
      const [r] = await db.select({ n: sql6`count(*)::int` }).from(trips).where(and2(used, eq2(trips.userId, userId)));
      if ((r?.n ?? 0) >= promo.perUserLimit) return { error: "You've already used this promo code" };
    }
    if (promo.firstTripOnly && await liveTripCount(userId) > 0) return { error: "That code is for your first trip only" };
  }
  return { discount: { code, label: promo.description || `Promo ${code}`, amount: promoAmount(promo, baseCost) } };
}
function promoAmount(p, baseCost) {
  let amount = p.discountType === "percent" ? baseCost * Number(p.amount) / 100 : Number(p.amount);
  if (p.maxDiscount != null) amount = Math.min(amount, Number(p.maxDiscount));
  return round2(Math.min(amount, baseCost));
}
async function referralWelcome(userId, baseCost) {
  const amount = getSettings().referralNewUserDiscount;
  if (!amount) return null;
  const [u] = await db.select({ referredBy: users.referredBy }).from(users).where(eq2(users.id, userId));
  if (!u?.referredBy) return null;
  if (await liveTripCount(userId) > 0) return null;
  return { code: "REFERRAL", label: "Friend referral welcome", amount: round2(Math.min(amount, baseCost)) };
}
async function buildQuote(input, opts = {}) {
  const { vehicle, start, end, includeInsurance, userId } = input;
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) throw new QuoteError("Choose a return time after the pickup time");
  if (start.getTime() < Date.now() - 15 * 60 * 1e3) throw new QuoteError("Pickup time is in the past");
  const s = getSettings();
  const hours = Math.ceil((end.getTime() - start.getTime()) / 36e5);
  const days = Math.max(1, Math.ceil(hours / 24));
  if (hours < s.minBookingHours) throw new QuoteError(`Trips must be at least ${s.minBookingHours} hours`);
  if (days > s.maxBookingDays) throw new QuoteError(`Trips can be at most ${s.maxBookingDays} days`);
  const { hourly, daily } = vehicleRates(vehicle);
  const baseCost = tripBaseCost(hourly, daily, hours);
  let discount = null;
  let promoError;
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
    hours,
    days,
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
    promoError
  };
}
async function isVehicleFree(vehicleId, start, end, excludeTripId) {
  const rows2 = await db.select({ id: trips.id }).from(trips).where(and2(
    eq2(trips.vehicleId, vehicleId),
    inArray(trips.status, ["awaiting_payment", "pending", "upcoming", "confirmed", "active"]),
    sql6`${trips.startDate} < ${end} AND ${trips.endDate} > ${start}`,
    excludeTripId ? sql6`${trips.id} <> ${excludeTripId}` : sql6`true`
  )).limit(1);
  return rows2.length === 0;
}
function hostPayoutFor(trip) {
  const base = Number(trip.baseCost ?? trip.totalCost);
  return round2(base * (1 - getSettings().hostPlatformFeePercent / 100));
}

// server/trips.ts
init_db();
init_schema();
import { and as and4, eq as eq4, lt, sql as sql7 } from "drizzle-orm";

// server/notify.ts
init_db();
init_schema();
import webpush from "web-push";
import { and as and3, eq as eq3, inArray as inArray2, isNotNull } from "drizzle-orm";

// server/email.ts
import * as nodemailer from "nodemailer";
function getSmtpConfig() {
  const cfg = getSettings();
  if (cfg.smtpHost && cfg.smtpUser && cfg.smtpPass) return cfg;
  return null;
}
async function send(to, subject, html) {
  const cfg = getSmtpConfig();
  if (!cfg) {
    console.log(`[EMAIL STUB] To: ${to} | Subject: ${subject}`);
    return;
  }
  const transporter = nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort || 587,
    secure: (cfg.smtpPort || 587) === 465,
    auth: { user: cfg.smtpUser, pass: cfg.smtpPass }
  });
  await transporter.sendMail({
    from: cfg.smtpFrom || cfg.smtpUser,
    to,
    subject,
    html
  });
}
function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
var BASE_URL = () => (process.env.APP_BASE_URL || "https://rush-enterprise.com").replace(/\/$/, "");
function bookingCard(fields) {
  return fields.map((f) => `<tr><td style="padding:6px 12px;color:#94a3b8;font-size:13px;">${f.label}</td><td style="padding:6px 12px;font-size:13px;font-weight:600;">${esc(f.value)}</td></tr>`).join("");
}
function fmt(iso) {
  return new Date(iso).toLocaleString(void 0, { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
function wrap(title, body) {
  return `<!DOCTYPE html><html><body style="margin:0;background:#07090f;font-family:'Outfit',sans-serif;color:#f8fafc;">
<div style="max-width:540px;margin:32px auto;background:#0d1117;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,0.1);">
<div style="background:linear-gradient(135deg,#22d3ee,#fbbf24);padding:24px;text-align:center;">
<div style="font-size:22px;font-weight:900;color:#07090f;letter-spacing:-0.5px;">Rush</div>
</div>
<div style="padding:28px 32px;">
<h2 style="margin:0 0 16px;font-size:18px;font-weight:800;">${esc(title)}</h2>
${body}
</div>
<div style="padding:16px 32px;border-top:1px solid rgba(255,255,255,0.07);font-size:12px;color:#475569;text-align:center;">
\xA9 ${(/* @__PURE__ */ new Date()).getFullYear()} Rush Car Sharing \xB7 <a href="https://rush-enterprise.com" style="color:#22d3ee;">rush-enterprise.com</a>
</div>
</div></body></html>`;
}
async function sendBookingConfirmationEmail(to, name, vehicleName, startDate, endDate, totalCost) {
  await send(to, `Booking confirmed \u2014 ${vehicleName}`, wrap(
    "Your booking is confirmed!",
    `<p style="color:#94a3b8;margin:0 0 16px;">Hi ${esc(name)}, your reservation has been confirmed.</p>
<table style="width:100%;border-collapse:collapse;background:rgba(255,255,255,0.03);border-radius:12px;overflow:hidden;margin-bottom:16px;">
${bookingCard([
      { label: "Vehicle", value: vehicleName },
      { label: "Pick-up", value: fmt(startDate) },
      { label: "Return", value: fmt(endDate) },
      { label: "Total", value: `$${totalCost.toFixed(2)}` }
    ])}</table>
<p style="color:#94a3b8;font-size:13px;margin:0;">Questions? Reply to this email or visit your <a href="${BASE_URL()}/trips" style="color:#22d3ee;">trips dashboard</a>.</p>`
  ));
}
async function sendNewBookingNotificationToOwner(to, ownerName, vehicleName, renterName, startDate, endDate, hostPayout) {
  await send(to, `New booking request \u2014 ${vehicleName}`, wrap(
    "You have a new booking request",
    `<p style="color:#94a3b8;margin:0 0 16px;">Hi ${esc(ownerName)}, ${esc(renterName)} just booked your ${esc(vehicleName)}.</p>
<table style="width:100%;border-collapse:collapse;background:rgba(255,255,255,0.03);border-radius:12px;overflow:hidden;margin-bottom:16px;">
${bookingCard([
      { label: "Renter", value: renterName },
      { label: "Pick-up", value: fmt(startDate) },
      { label: "Return", value: fmt(endDate) },
      { label: "Your payout", value: `$${hostPayout.toFixed(2)}` }
    ])}</table>
<p style="color:#94a3b8;font-size:13px;">Accept or decline it in <a href="${BASE_URL()}/host/bookings" style="color:#22d3ee;">your bookings</a>.</p>`
  ));
}
async function sendVehicleVerificationApprovedEmail(to, ownerName, vehicleName) {
  await send(to, `Vehicle approved \u2014 ${vehicleName}`, wrap(
    "Your vehicle is live!",
    `<p style="color:#94a3b8;margin:0 0 16px;">Hi ${esc(ownerName)}, <strong style="color:#f8fafc;">${esc(vehicleName)}</strong> has been approved and is now live on Rush.</p>
<p style="color:#94a3b8;font-size:13px;">View your listing in your <a href="${BASE_URL()}/host/dashboard" style="color:#22d3ee;">host dashboard</a>.</p>`
  ));
}
async function sendVehicleVerificationRejectedEmail(to, ownerName, vehicleName, reason) {
  await send(to, `Vehicle update required \u2014 ${vehicleName}`, wrap(
    "Action required on your listing",
    `<p style="color:#94a3b8;margin:0 0 16px;">Hi ${esc(ownerName)}, your vehicle <strong style="color:#f8fafc;">${esc(vehicleName)}</strong> requires attention.</p>
${reason ? `<div style="background:rgba(239,68,68,0.1);border-left:3px solid #ef4444;padding:12px 16px;border-radius:8px;margin-bottom:16px;font-size:13px;">${esc(reason)}</div>` : ""}
<p style="color:#94a3b8;font-size:13px;">Update your listing in your <a href="${BASE_URL()}/host/dashboard" style="color:#22d3ee;">host dashboard</a> and resubmit.</p>`
  ));
}
async function sendTripCompletedEmail(to, name, vehicleName, totalCost) {
  await send(to, `Trip complete \u2014 ${vehicleName}`, wrap(
    "Thanks for riding with Rush!",
    `<p style="color:#94a3b8;margin:0 0 16px;">Hi ${esc(name)}, your trip in the <strong style="color:#f8fafc;">${esc(vehicleName)}</strong> is complete.</p>
<p style="color:#94a3b8;margin:0 0 16px;">Total charged: <strong style="color:#22d3ee;">$${totalCost.toFixed(2)}</strong></p>
<p style="color:#94a3b8;font-size:13px;">Leave a review in your <a href="${BASE_URL()}/trips" style="color:#22d3ee;">trips dashboard</a>.</p>`
  ));
}
async function sendPasswordResetEmail(to, name, resetUrl) {
  await send(to, "Reset your Rush password", wrap(
    "Password reset request",
    `<p style="color:#94a3b8;margin:0 0 16px;">Hi ${esc(name)}, we received a request to reset your password.</p>
<div style="text-align:center;margin:24px 0;">
<a href="${esc(resetUrl)}" style="background:#22d3ee;color:#07090f;font-weight:700;padding:12px 28px;border-radius:10px;text-decoration:none;display:inline-block;">Reset password</a>
</div>
<p style="color:#94a3b8;font-size:12px;text-align:center;">Link expires in 1 hour. If you didn't request this, ignore this email.</p>`
  ));
}
async function sendSupportNotificationEmail(adminEmail, userName2, userEmail, message) {
  await send(adminEmail, `Support message from ${userName2}`, wrap(
    "New support message",
    `<p style="color:#94a3b8;margin:0 0 16px;">A user has sent a support message.</p>
<table style="width:100%;border-collapse:collapse;background:rgba(255,255,255,0.03);border-radius:12px;overflow:hidden;margin-bottom:16px;">
${bookingCard([
      { label: "From", value: userName2 },
      { label: "Email", value: userEmail }
    ])}</table>
<div style="background:rgba(255,255,255,0.05);border-radius:12px;padding:16px;margin-bottom:16px;">
  <p style="color:#f8fafc;font-size:14px;margin:0;white-space:pre-wrap;">${message.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>
</div>
<p style="color:#94a3b8;font-size:13px;">Reply via the <a href="${BASE_URL()}/messages" style="color:#22d3ee;">messages inbox</a> or reply to this email.</p>`
  ));
}
async function sendTestEmail(to) {
  if (!getSmtpConfig()) {
    throw new Error("SMTP is not configured. Fill in host, username and password first.");
  }
  await send(
    to,
    "Rush \u2014 test email",
    `<div style="font-family:system-ui,sans-serif;padding:24px"><h2>Email is working</h2><p>This test was sent from the Rush admin console.</p></div>`
  );
}
async function sendNotificationEmail(to, name, title, body, link) {
  const url = link ? link.startsWith("http") ? link : `${BASE_URL()}${link}` : `${BASE_URL()}/notifications`;
  await send(to, title, wrap(
    title,
    `<p style="color:#94a3b8;margin:0 0 16px;">Hi ${esc(name)},</p>
<p style="color:#e2e8f0;margin:0 0 20px;font-size:14px;line-height:1.6;">${esc(body)}</p>
<div style="text-align:center;margin:24px 0;">
<a href="${esc(url)}" style="background:#22d3ee;color:#07090f;font-weight:700;padding:12px 28px;border-radius:10px;text-decoration:none;display:inline-block;">Open Rush</a>
</div>
<p style="color:#475569;font-size:12px;text-align:center;">You can change which emails you get in your profile.</p>`
  ));
}
function emailConfigured() {
  return getSmtpConfig() !== null;
}

// server/notify.ts
var vapid = null;
async function initPush() {
  let keys = await getInternal("vapid");
  if (!keys?.publicKey || !keys?.privateKey) {
    keys = webpush.generateVAPIDKeys();
    await setInternal("vapid", keys);
    console.log("Generated push notification keys");
  }
  vapid = keys;
  const contact = process.env.APP_BASE_URL?.startsWith("https://") ? process.env.APP_BASE_URL : "mailto:support@rush-enterprise.com";
  webpush.setVapidDetails(contact, keys.publicKey, keys.privateKey);
}
function pushPublicKey() {
  return vapid?.publicKey ?? null;
}
async function saveSubscription(userId, sub, userAgent) {
  await db.insert(pushSubscriptions).values({ userId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, userAgent: userAgent?.slice(0, 300) }).onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId, p256dh: sub.keys.p256dh, auth: sub.keys.auth } });
}
async function removeSubscription(endpoint, userId) {
  await db.delete(pushSubscriptions).where(and3(eq3(pushSubscriptions.endpoint, endpoint), eq3(pushSubscriptions.userId, userId)));
}
async function pushTo(userIds, msg) {
  if (!vapid || userIds.length === 0) return;
  const subs = await db.select().from(pushSubscriptions).where(inArray2(pushSubscriptions.userId, userIds));
  const payload = JSON.stringify({ title: msg.title, body: msg.body, url: msg.link || "/", tag: msg.type });
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24 });
    } catch (err) {
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        await db.delete(pushSubscriptions).where(eq3(pushSubscriptions.id, s.id)).catch(() => {
        });
      } else {
        console.error("Push failed:", err?.statusCode || err?.message || err);
      }
    }
  }));
}
async function notify(userId, msg) {
  try {
    await storage.createNotification({ userId, type: msg.type, title: msg.title, body: msg.body, link: msg.link });
  } catch (err) {
    console.error("Failed to store notification:", err);
  }
  const [u] = await db.select({ email: users.email, name: users.name, prefs: users.notificationPrefs }).from(users).where(eq3(users.id, userId)).catch(() => []);
  if (u?.prefs?.push !== false) await pushTo([userId], msg).catch(() => {
  });
  if (msg.email && u?.email && u.prefs?.email !== false) {
    sendNotificationEmail(u.email, u.name, msg.title, msg.body, msg.link).catch((err) => console.error("Notification email failed:", err?.message || err));
  }
}
async function notifyAdmins(permission, msg) {
  try {
    const admins = await db.select({ id: users.id, role: users.adminRole }).from(users).where(and3(eq3(users.isAdmin, true), isNotNull(users.id)));
    const ids = admins.filter((a) => !a.role || a.role === "super" || a.role === permission).map((a) => a.id);
    await Promise.all(ids.map((id) => notify(id, msg)));
  } catch (err) {
    console.error("Failed to notify admins:", err);
  }
}

// server/trips.ts
var TRIP_STATUS_LABEL = {
  awaiting_payment: "Awaiting payment",
  pending: "Waiting for host",
  upcoming: "Confirmed",
  confirmed: "Confirmed",
  active: "On trip",
  completed: "Completed",
  cancelled: "Cancelled",
  declined: "Declined",
  expired: "Expired"
};
async function getVehicleHost(vehicleId) {
  const [row] = await db.select({ user: users, ownerVehicle: ownerVehicles }).from(ownerVehicles).innerJoin(ownerProfiles, eq4(ownerProfiles.id, ownerVehicles.ownerId)).innerJoin(users, eq4(users.id, ownerProfiles.userId)).where(eq4(ownerVehicles.vehicleId, vehicleId));
  return row ?? null;
}
async function tripRole(trip, user) {
  if (trip.userId === user.id) return "renter";
  const host = await getVehicleHost(trip.vehicleId);
  if (host?.user.id === user.id) return "host";
  if (user.isAdmin) return "admin";
  return null;
}
async function markTripPaid(tripId) {
  const trip = await storage.getTrip(tripId);
  if (!trip || trip.status !== "awaiting_payment") return trip;
  const host = await getVehicleHost(trip.vehicleId);
  const instant = Boolean(host?.ownerVehicle.instantBook);
  const updated = await storage.updateTrip(tripId, { status: instant ? "upcoming" : "pending" });
  const vehicle = await storage.getVehicle(trip.vehicleId);
  const renter = await storage.getUser(trip.userId);
  const vName = vehicle?.name || "your car";
  if (renter) {
    await notify(renter.id, instant ? { type: "booking_accepted", title: "Trip confirmed", body: `Your trip in the ${vName} is confirmed.`, link: "/trips" } : { type: "booking_requested", title: "Request sent", body: `We've sent your request for the ${vName} to the host. You'll hear back soon.`, link: "/trips" });
    if (instant && renter.email) {
      sendBookingConfirmationEmail(renter.email, renter.name, vName, trip.startDate.toISOString(), trip.endDate.toISOString(), Number(trip.totalCost)).catch(() => {
      });
    }
  }
  if (host) {
    await notify(host.user.id, {
      type: "booking_request",
      title: instant ? "New booking" : "New booking request",
      body: `${renter?.name || "A renter"} ${instant ? "booked" : "wants to book"} your ${vName}.`,
      link: "/host/bookings"
    });
    if (host.user.email) {
      sendNewBookingNotificationToOwner(
        host.user.email,
        host.user.name,
        vName,
        renter?.name || "A renter",
        trip.startDate.toISOString(),
        trip.endDate.toISOString(),
        hostPayoutFor(trip)
      ).catch(() => {
      });
    }
  }
  return updated;
}
async function refundTrip(trip, actor3, reason = "Trip cancelled") {
  let error;
  let refunded = false;
  const paid = await db.select().from(payments).where(and4(eq4(payments.tripId, trip.id), eq4(payments.status, "completed")));
  for (const p of paid) {
    try {
      if (p.paypalCaptureId) await refundPayPalCapture(p.paypalCaptureId);
      await storage.updatePayment(p.id, { status: "refunded" });
      refunded = true;
      await audit(actor3, "payment.refunded", `${reason}: refunded $${p.amount} for trip ${trip.id}`, { type: "payment", id: p.id });
    } catch (err) {
      error = err?.message || "PayPal refund failed";
      await notifyAdmins("finance", {
        type: "refund_failed",
        title: "Refund needs attention",
        body: `Automatic refund of $${p.amount} for a cancelled trip failed. Refund it from Payments.`,
        link: "/admin/payments",
        email: true
      });
    }
  }
  const credit = Number(trip.creditApplied ?? 0);
  if (credit > 0) {
    const [already] = await db.select({ id: userCredits.id }).from(userCredits).where(and4(eq4(userCredits.tripId, trip.id), eq4(userCredits.reason, "trip_refund")));
    if (!already) {
      await db.insert(userCredits).values({ userId: trip.userId, amount: credit.toFixed(2), reason: "trip_refund", tripId: trip.id, note: reason });
      refunded = true;
    }
  }
  return { refunded, error };
}
async function rewardReferrer(renterId) {
  const amount = getSettings().referralReferrerCredit;
  if (!amount) return;
  const [renter] = await db.select().from(users).where(eq4(users.id, renterId));
  if (!renter?.referredBy) return;
  const [already] = await db.select({ id: userCredits.id }).from(userCredits).where(and4(eq4(userCredits.userId, renter.referredBy), eq4(userCredits.reason, "referral_reward"), eq4(userCredits.note, renterId)));
  if (already) return;
  await db.insert(userCredits).values({ userId: renter.referredBy, amount: amount.toFixed(2), reason: "referral_reward", note: renterId });
  await notify(renter.referredBy, {
    type: "referral_reward",
    title: `You earned $${amount.toFixed(0)} in Rush credit`,
    body: `${renter.name} finished their first trip. Your credit is applied at checkout.`,
    link: "/profile",
    email: true
  });
}
var ALLOWED = {
  renter: { awaiting_payment: ["cancelled"], pending: ["cancelled"], upcoming: ["cancelled"], confirmed: ["cancelled"] },
  host: { pending: ["upcoming", "declined"], upcoming: ["cancelled"], confirmed: ["cancelled"], active: ["completed"] },
  admin: {
    awaiting_payment: ["cancelled", "expired"],
    pending: ["upcoming", "declined", "cancelled"],
    upcoming: ["active", "cancelled", "completed"],
    confirmed: ["active", "cancelled", "completed"],
    active: ["completed", "cancelled"]
  }
};
var TripChangeError = class extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
};
async function changeTripStatus(trip, next, role, actor3, opts = {}) {
  if (next === "accepted") next = "upcoming";
  const allowed = ALLOWED[role][trip.status] ?? [];
  if (!opts.system && !allowed.includes(next)) {
    throw new TripChangeError(`A ${TRIP_STATUS_LABEL[trip.status]?.toLowerCase() || trip.status} trip can't be changed to ${TRIP_STATUS_LABEL[next]?.toLowerCase() || next}`, 409);
  }
  if (!opts.system && role !== "admin" && next === "cancelled" && trip.startDate.getTime() <= Date.now()) {
    throw new TripChangeError("This trip has already started. Contact support to change it.", 409);
  }
  const patch = { status: next };
  if (next === "active") patch.checkedInAt = /* @__PURE__ */ new Date();
  if (next === "completed") patch.checkedOutAt = /* @__PURE__ */ new Date();
  const updated = await storage.updateTrip(trip.id, patch);
  const vehicle = await storage.getVehicle(trip.vehicleId);
  const vName = vehicle?.name || "the car";
  const host = await getVehicleHost(trip.vehicleId);
  const renter = await storage.getUser(trip.userId);
  if (next === "cancelled" || next === "declined") {
    const r = await refundTrip(trip, actor3, next === "declined" ? "Host declined" : "Trip cancelled");
    const refundNote = r.refunded ? " You've been refunded in full." : "";
    if (role !== "renter") {
      await notify(trip.userId, {
        type: next === "declined" ? "booking_declined" : "booking_cancelled",
        title: next === "declined" ? "Booking declined" : "Trip cancelled",
        body: `Your trip in the ${vName} was ${next}.${refundNote}`,
        link: "/trips",
        email: true
      });
    }
    if (role !== "host" && host && trip.status !== "awaiting_payment") {
      await notify(host.user.id, {
        type: "booking_cancelled",
        title: "Booking cancelled",
        body: `${renter?.name || "The renter"}'s trip in your ${vName} was cancelled.`,
        link: "/host/bookings"
      });
    }
  } else if (next === "upcoming") {
    await notify(trip.userId, { type: "booking_accepted", title: "Booking confirmed", body: `The host accepted your trip in the ${vName}.`, link: "/trips", email: false });
    if (renter?.email) {
      sendBookingConfirmationEmail(renter.email, renter.name, vName, trip.startDate.toISOString(), trip.endDate.toISOString(), Number(trip.totalCost)).catch(() => {
      });
    }
  } else if (next === "completed") {
    await notify(trip.userId, { type: "trip_completed", title: "Trip completed", body: `Thanks for driving the ${vName}. Leave a review!`, link: "/trips" });
    if (renter?.email) sendTripCompletedEmail(renter.email, renter.name, vName, Number(trip.totalCost)).catch(() => {
    });
    if (renter) {
      await db.update(users).set({ tripsCompleted: sql7`COALESCE(${users.tripsCompleted}, 0) + 1` }).where(eq4(users.id, renter.id));
      await rewardReferrer(renter.id).catch((e) => console.error("Referral reward failed:", e));
    }
  }
  if (role === "admin" && !opts.system) {
    await audit(actor3, "trip.status", `Changed trip ${trip.id} (${vName}) from ${trip.status} to ${next}`, { type: "trip", id: trip.id });
  }
  return updated;
}
async function expireUnpaidTrips() {
  const cutoff = new Date(Date.now() - 30 * 60 * 1e3);
  const stale = await db.select().from(trips).where(and4(eq4(trips.status, "awaiting_payment"), lt(trips.createdAt, cutoff)));
  for (const t of stale) {
    await storage.updateTrip(t.id, { status: "expired" });
    await refundTrip(t, void 0, "Payment not completed");
  }
  return stale.length;
}

// server/middleware.ts
init_db();
init_schema();
import jwt from "jsonwebtoken";
import { eq as eq5 } from "drizzle-orm";
var JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.warn("WARNING: JWT_SECRET env var not set \u2014 using insecure fallback. Set JWT_SECRET in production.");
}
var SECRET = JWT_SECRET || "insecure-dev-secret-change-me";
function verifyToken(token) {
  const payload = jwt.verify(token, SECRET);
  if (payload.purpose) throw new Error("Not a session token");
  return payload;
}
function signToken(payload, opts = {}) {
  return jwt.sign({ id: payload.id, isAdmin: payload.isAdmin, email: payload.email, mfa: !!opts.mfa }, SECRET, { expiresIn: "30d" });
}
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required" });
  }
  try {
    req.user = verifyToken(authHeader.slice(7));
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}
var ADMIN_ROLES = {
  super: { label: "Super admin", description: "Everything, including settings, admin accounts and the audit log" },
  operations: { label: "Operations", description: "Vehicles, listing reviews, documents, service areas, trips and claims" },
  support: { label: "Support", description: "Users, trips, support messages and damage claims" },
  finance: { label: "Finance", description: "Payments, refunds, payouts, reports, promo codes and credits" }
};
var ANY_READ = ["operations", "support", "finance"];
var RULES2 = [
  { re: /^\/api\/admin\/(overview|stats|analytics|me|mfa|push)(\/|$)/, read: ["any"], write: ["any"] },
  { re: /^\/api\/admin\/users\/[^/]+\/credits/, read: ["finance", "support"], write: ["finance", "support"] },
  { re: /^\/api\/admin\/users(\/|$)/, read: ANY_READ, write: [] },
  { re: /^\/api\/admin\/(vehicles|verifications|user-documents|service-areas|upload-image|calendar|insurance|identity)(\/|$)/, read: ["operations", "support"], write: ["operations"] },
  { re: /^\/api\/admin\/trips(\/|$)/, read: ANY_READ, write: ["operations", "support"] },
  { re: /^\/api\/admin\/claims(\/|$)/, read: ANY_READ, write: ["operations", "support"] },
  { re: /^\/api\/admin\/support(\/|$)/, read: ["support", "operations"], write: ["support", "operations"] },
  { re: /^\/api\/admin\/(payments|payouts|reports|promo-codes)(\/|$)/, read: ["finance"], write: ["finance"] }
];
function adminCan(role, path7, method) {
  const r = role || "super";
  if (r === "super") return true;
  const rule = RULES2.find((x) => x.re.test(path7));
  if (!rule) return false;
  const perms = method === "GET" ? rule.read : rule.write;
  return perms.includes("any") || perms.includes(r);
}
var MFA_SETUP_PATHS = /^\/api\/admin\/(me|mfa)(\/|$)/;
var userCache = /* @__PURE__ */ new Map();
function forgetCachedUser(id) {
  userCache.delete(id);
}
async function loadAdmin(id) {
  const hit = userCache.get(id);
  if (hit && Date.now() - hit.at < 1e4) return hit;
  const [u] = await db.select({ isAdmin: users.isAdmin, role: users.adminRole, totpEnabled: users.totpEnabled }).from(users).where(eq5(users.id, id));
  const val = { at: Date.now(), isAdmin: !!u?.isAdmin, role: u?.role ?? null, totpEnabled: !!u?.totpEnabled };
  userCache.set(id, val);
  return val;
}
function requireAdmin(req, res, next) {
  requireAuth(req, res, async () => {
    try {
      const me = await loadAdmin(req.user.id);
      if (!me.isAdmin) return res.status(403).json({ error: "Admin access required" });
      req.user.isAdmin = true;
      req.user.adminRole = me.role ?? "super";
      const path7 = req.originalUrl.split("?")[0];
      if (me.totpEnabled && !req.user.mfa) {
        return res.status(401).json({ error: "Sign in again with your authenticator code", code: "mfa_required" });
      }
      if (!me.totpEnabled && getSettings().requireAdminTwoFactor && !MFA_SETUP_PATHS.test(path7)) {
        return res.status(403).json({ error: "Set up two-step login to use the admin console", code: "mfa_setup_required" });
      }
      if (!adminCan(me.role, path7, req.method)) {
        return res.status(403).json({ error: `Your role (${ADMIN_ROLES[me.role ?? "super"].label}) can't do this`, code: "role_forbidden" });
      }
      next();
    } catch (err) {
      console.error("Admin check failed:", err);
      res.status(500).json({ error: "Could not check your access" });
    }
  });
}
async function isActiveAdmin(req, area) {
  if (!req.user) return false;
  const me = await loadAdmin(req.user.id);
  if (!me.isAdmin) return false;
  if (me.totpEnabled && !req.user.mfa) return false;
  if (!me.totpEnabled && getSettings().requireAdminTwoFactor) return false;
  return adminCan(me.role, `/api/admin/${area}`, "GET");
}

// server/security.ts
init_db();
init_schema();
import * as crypto from "node:crypto";
import jwt2 from "jsonwebtoken";
import { eq as eq6 } from "drizzle-orm";
var B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32Encode(buf) {
  let bits = 0, value = 0, out = "";
  for (const byte of buf) {
    value = value << 8 | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[value >>> bits - 5 & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[value << 5 - bits & 31];
  return out;
}
function base32Decode(str) {
  const clean = str.replace(/=+$/, "").replace(/\s/g, "").toUpperCase();
  let bits = 0, value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx < 0) continue;
    value = value << 5 | idx;
    bits += 5;
    if (bits >= 8) {
      out.push(value >>> bits - 8 & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}
function hotp(secret, counter) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac("sha1", secret).update(msg).digest();
  const off = h[h.length - 1] & 15;
  const code = (h[off] & 127) << 24 | h[off + 1] << 16 | h[off + 2] << 8 | h[off + 3];
  return String(code % 1e6).padStart(6, "0");
}
function verifyTotp(base32Secret, code) {
  const c = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return false;
  const secret = base32Decode(base32Secret);
  const step = Math.floor(Date.now() / 3e4);
  return [-1, 0, 1].some((d) => crypto.timingSafeEqual(Buffer.from(hotp(secret, step + d)), Buffer.from(c)));
}
var KEY = crypto.createHash("sha256").update(SECRET + ":totp").digest();
function encrypt(plain) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", KEY, iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}
function decrypt(stored) {
  const [iv, tag, enc] = stored.split(".").map((p) => Buffer.from(p, "base64"));
  const d = crypto.createDecipheriv("aes-256-gcm", KEY, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}
var hashCode = (c) => crypto.createHash("sha256").update(c.replace(/[\s-]/g, "").toLowerCase()).digest("hex");
var attempts = /* @__PURE__ */ new Map();
function tooManyAttempts(key) {
  const a = attempts.get(key);
  return !!a && a.n >= 5 && a.until > Date.now();
}
function recordFailure(key) {
  const a = attempts.get(key);
  const fresh = !a || a.until < Date.now();
  attempts.set(key, { n: fresh ? 1 : a.n + 1, until: Date.now() + 10 * 6e4 });
}
function publicUser(u) {
  const { password, totpSecret, totpRecoveryCodes, identitySessionId, ...rest } = u;
  return rest;
}
function loginResponse(user) {
  if (user.isAdmin && user.totpEnabled) {
    const mfaToken = jwt2.sign({ id: user.id, isAdmin: true, email: user.email, purpose: "mfa" }, SECRET, { expiresIn: "10m" });
    return { mfaRequired: true, mfaToken, email: user.email };
  }
  return { user: publicUser(user), token: signToken({ id: user.id, isAdmin: !!user.isAdmin, email: user.email }) };
}
async function checkSecondFactor(user, code) {
  if (!user.totpSecret) return false;
  if (verifyTotp(decrypt(user.totpSecret), code)) return true;
  const h = hashCode(code);
  const codes = user.totpRecoveryCodes ?? [];
  if (codes.includes(h)) {
    await db.update(users).set({ totpRecoveryCodes: codes.filter((c) => c !== h) }).where(eq6(users.id, user.id));
    await audit({ id: user.id, email: user.email }, "security.recovery_code_used", `Signed in with a recovery code (${codes.length - 1} left)`, { type: "user", id: user.id });
    return true;
  }
  return false;
}
function newRecoveryCodes() {
  const plain = Array.from({ length: 8 }, () => {
    const r = crypto.randomBytes(5).toString("hex");
    return `${r.slice(0, 5)}-${r.slice(5)}`;
  });
  return { plain, hashed: plain.map(hashCode) };
}
function registerSecurityRoutes(app2) {
  app2.post("/api/auth/mfa/verify", async (req, res) => {
    const { mfaToken, code } = req.body ?? {};
    let payload;
    try {
      payload = jwt2.verify(String(mfaToken || ""), SECRET);
      if (payload.purpose !== "mfa") throw new Error();
    } catch {
      return res.status(401).json({ error: "Your sign-in timed out. Enter your password again." });
    }
    if (tooManyAttempts(payload.id)) return res.status(429).json({ error: "Too many wrong codes. Wait 10 minutes and try again." });
    const [user] = await db.select().from(users).where(eq6(users.id, payload.id));
    if (!user || !user.totpEnabled) return res.status(401).json({ error: "Two-step login isn't set up for this account" });
    if (!await checkSecondFactor(user, String(code || ""))) {
      recordFailure(payload.id);
      return res.status(401).json({ error: "That code isn't right. Check your authenticator app." });
    }
    attempts.delete(payload.id);
    res.json({ user: publicUser(user), token: signToken({ id: user.id, isAdmin: !!user.isAdmin, email: user.email }, { mfa: true }) });
  });
  app2.get("/api/admin/me", requireAdmin, async (req, res) => {
    const [u] = await db.select().from(users).where(eq6(users.id, req.user.id));
    const role = u?.adminRole || "super";
    const areas = [
      "users",
      "vehicles",
      "trips",
      "verifications",
      "user-documents",
      "support",
      "claims",
      "payments",
      "reports",
      "promo-codes",
      "service-areas",
      "config",
      "audit-log"
    ];
    res.json({
      id: u.id,
      email: u.email,
      name: u.name,
      role,
      roleLabel: ADMIN_ROLES[role].label,
      totpEnabled: !!u.totpEnabled,
      mfaRequired: getSettings().requireAdminTwoFactor,
      recoveryCodesLeft: u.totpRecoveryCodes?.length ?? 0,
      can: Object.fromEntries(areas.map((a) => [a, adminCan(role, `/api/admin/${a}`, "GET")])),
      roles: ADMIN_ROLES
    });
  });
  app2.post("/api/admin/mfa/setup", requireAdmin, async (req, res) => {
    const [u] = await db.select().from(users).where(eq6(users.id, req.user.id));
    if (u.totpEnabled) return res.status(409).json({ error: "Two-step login is already on" });
    const secret = base32Encode(crypto.randomBytes(20));
    await db.update(users).set({ totpSecret: encrypt(secret) }).where(eq6(users.id, u.id));
    const label = encodeURIComponent(`Rush Admin:${u.email}`);
    res.json({ secret, otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent("Rush Admin")}&algorithm=SHA1&digits=6&period=30` });
  });
  app2.post("/api/admin/mfa/enable", requireAdmin, async (req, res) => {
    const [u] = await db.select().from(users).where(eq6(users.id, req.user.id));
    if (u.totpEnabled) return res.status(409).json({ error: "Two-step login is already on" });
    if (!u.totpSecret) return res.status(400).json({ error: "Start setup first" });
    if (tooManyAttempts(u.id)) return res.status(429).json({ error: "Too many wrong codes. Wait 10 minutes and try again." });
    if (!verifyTotp(decrypt(u.totpSecret), String(req.body?.code || ""))) {
      recordFailure(u.id);
      return res.status(400).json({ error: "That code isn't right. Check the time on your phone and try the newest code." });
    }
    const codes = newRecoveryCodes();
    await db.update(users).set({ totpEnabled: true, totpRecoveryCodes: codes.hashed }).where(eq6(users.id, u.id));
    forgetCachedUser(u.id);
    await audit({ id: u.id, email: u.email }, "security.mfa_enabled", "Turned on two-step login", { type: "user", id: u.id });
    res.json({ recoveryCodes: codes.plain, token: signToken({ id: u.id, isAdmin: true, email: u.email }, { mfa: true }) });
  });
  app2.post("/api/admin/mfa/recovery-codes", requireAdmin, async (req, res) => {
    const [u] = await db.select().from(users).where(eq6(users.id, req.user.id));
    if (!u.totpEnabled || !verifyTotp(decrypt(u.totpSecret), String(req.body?.code || ""))) {
      return res.status(400).json({ error: "Enter a current code from your authenticator app" });
    }
    const codes = newRecoveryCodes();
    await db.update(users).set({ totpRecoveryCodes: codes.hashed }).where(eq6(users.id, u.id));
    await audit({ id: u.id, email: u.email }, "security.recovery_codes", "Generated new recovery codes", { type: "user", id: u.id });
    res.json({ recoveryCodes: codes.plain });
  });
  app2.post("/api/admin/users/:id/reset-mfa", requireAdmin, async (req, res) => {
    const [u] = await db.select().from(users).where(eq6(users.id, req.params.id));
    if (!u) return res.status(404).json({ error: "User not found" });
    await db.update(users).set({ totpEnabled: false, totpSecret: null, totpRecoveryCodes: null }).where(eq6(users.id, u.id));
    forgetCachedUser(u.id);
    await audit({ id: req.user.id, email: req.user.email }, "security.mfa_reset", `Reset two-step login for ${u.email}`, { type: "user", id: u.id });
    res.json({ success: true });
  });
  app2.patch("/api/admin/users/:id/role", requireAdmin, async (req, res) => {
    const role = String(req.body?.role || "");
    if (!(role in ADMIN_ROLES)) return res.status(400).json({ error: `role must be one of ${Object.keys(ADMIN_ROLES).join(", ")}` });
    if (req.params.id === req.user.id && role !== "super") return res.status(400).json({ error: "You can't lower your own role" });
    const [u] = await db.update(users).set({ adminRole: role, isAdmin: true }).where(eq6(users.id, req.params.id)).returning();
    if (!u) return res.status(404).json({ error: "User not found" });
    forgetCachedUser(u.id);
    await audit({ id: req.user.id, email: req.user.email }, "user.role", `Set ${u.email} to ${ADMIN_ROLES[role].label}`, { type: "user", id: u.id });
    res.json(publicUser(u));
  });
  app2.get("/api/auth/security", requireAuth, async (req, res) => {
    const [u] = await db.select().from(users).where(eq6(users.id, req.user.id));
    res.json({ totpEnabled: !!u?.totpEnabled, isAdmin: !!u?.isAdmin });
  });
}

// server/features.ts
init_db();
init_schema();
import * as crypto4 from "node:crypto";
import { z as z2 } from "zod";
import { and as and7, desc as desc3, eq as eq10, ilike, notInArray as notInArray3, sql as sql9 } from "drizzle-orm";

// server/inspections.ts
init_db();
init_schema();
import * as crypto2 from "node:crypto";
import * as fs2 from "node:fs";
import * as path2 from "node:path";
import { z } from "zod";
import { desc as desc2, eq as eq7, inArray as inArray3, or as or2 } from "drizzle-orm";
var INSPECTIONS_DIR = path2.resolve(process.cwd(), "uploads", "inspections");
var PHOTO_MIME = {
  "image/jpeg": { ext: "jpg", magic: Buffer.from([255, 216, 255]) },
  "image/png": { ext: "png", magic: Buffer.from([137, 80, 78, 71]) },
  "image/webp": { ext: "webp", magic: Buffer.from([82, 73, 70, 70]) }
};
var MAX_PHOTO = 8 * 1024 * 1024;
var REQUIRED_ANGLES = ["Front", "Back", "Driver side", "Passenger side"];
var tripDir = (tripId) => path2.join(INSPECTIONS_DIR, tripId.replace(/[^a-zA-Z0-9-]/g, ""));
var fileOk = (f) => /^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(f);
async function access(req, tripId) {
  const trip = await storage.getTrip(tripId);
  if (!trip) return { trip: null, role: null };
  let role = await tripRole(trip, { id: req.user.id, isAdmin: false });
  if (!role && await isActiveAdmin(req, "trips")) role = "admin";
  return { trip, role };
}
function zodMessage(err) {
  const i = err.issues[0];
  return `${i?.path.join(".") || "input"}: ${i?.message ?? "invalid value"}`;
}
var photoList = z.array(z.object({ file: z.string().refine(fileOk, "invalid photo"), label: z.string().trim().max(60).default("") })).max(24);
var inspectionSchema = z.object({
  phase: z.enum(["check_in", "check_out"]),
  photos: photoList.min(4, "add at least 4 photos (front, back and both sides)"),
  odometer: z.coerce.number().int().min(0).max(2e6).optional().nullable(),
  fuelLevel: z.coerce.number().int().min(0).max(100),
  notes: z.string().trim().max(2e3).optional().nullable()
});
var claimSchema = z.object({
  category: z.enum(["damage", "cleaning", "fuel", "late_return", "other"]),
  description: z.string().trim().min(10, "describe what happened (at least 10 characters)").max(4e3),
  amountRequested: z.coerce.number().positive("must be more than 0").max(5e4),
  photos: photoList.default([])
});
var CLAIM_STATUSES = ["open", "under_review", "approved", "denied", "paid", "closed"];
async function userName(id) {
  const [u] = await db.select({ name: users.name }).from(users).where(eq7(users.id, id));
  return u?.name || "Someone";
}
async function enrichClaim(c) {
  const [trip] = await db.select().from(trips).where(eq7(trips.id, c.tripId));
  const [vehicle] = await db.select({ id: vehicles.id, name: vehicles.name, imageUrl: vehicles.imageUrl }).from(vehicles).where(eq7(vehicles.id, c.vehicleId));
  const people = await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(inArray3(users.id, [c.filedBy, c.againstUserId].filter(Boolean)));
  const find = (id) => people.find((p) => p.id === id) ?? null;
  return {
    ...c,
    trip: trip ? { id: trip.id, startDate: trip.startDate, endDate: trip.endDate, status: trip.status, totalCost: trip.totalCost } : null,
    vehicle: vehicle ?? null,
    filer: find(c.filedBy),
    against: find(c.againstUserId)
  };
}
function registerInspectionRoutes(app2) {
  app2.post("/api/trips/:id/photos", requireAuth, async (req, res) => {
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
    fs2.mkdirSync(dir, { recursive: true });
    const file = `${Date.now()}_${crypto2.randomBytes(6).toString("hex")}.${spec.ext}`;
    await fs2.promises.writeFile(path2.join(dir, file), buf);
    res.status(201).json({ file });
  });
  app2.get("/api/trips/:id/photos/:file", requireAuth, async (req, res) => {
    const { trip, role } = await access(req, req.params.id);
    if (!trip) return res.status(404).json({ error: "Trip not found" });
    if (!role) return res.status(403).json({ error: "Access denied" });
    if (!fileOk(req.params.file)) return res.status(400).json({ error: "Bad file name" });
    const full = path2.join(tripDir(trip.id), req.params.file);
    if (!fs2.existsSync(full)) return res.status(404).json({ error: "Photo not found" });
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.sendFile(full);
  });
  app2.get("/api/trips/:id/handover", requireAuth, async (req, res) => {
    const { trip, role } = await access(req, req.params.id);
    if (!trip) return res.status(404).json({ error: "Trip not found" });
    if (!role) return res.status(403).json({ error: "Access denied" });
    const inspections = await db.select().from(tripInspections).where(eq7(tripInspections.tripId, trip.id)).orderBy(tripInspections.createdAt);
    const claims = await db.select().from(damageClaims).where(eq7(damageClaims.tripId, trip.id)).orderBy(desc2(damageClaims.createdAt));
    const vehicle = await storage.getVehicle(trip.vehicleId);
    const host = await getVehicleHost(trip.vehicleId);
    const now = Date.now();
    const windowEnd = (trip.checkedOutAt ?? trip.endDate).getTime() + getSettings().claimWindowHours * 36e5;
    res.json({
      trip,
      role,
      vehicle: vehicle ? { id: vehicle.id, name: vehicle.name, imageUrl: vehicle.imageUrl, fuelType: vehicle.fuelType, locationAddress: vehicle.locationAddress } : null,
      hostName: host?.user.name ?? null,
      inspections: await Promise.all(inspections.map(async (i) => ({ ...i, submitterName: await userName(i.submittedBy) }))),
      claims,
      requiredAngles: REQUIRED_ANGLES,
      canCheckIn: ["upcoming", "confirmed"].includes(trip.status) && now >= trip.startDate.getTime() - 2 * 36e5 && role !== null,
      canCheckOut: trip.status === "active",
      canFileClaim: (role === "host" || role === "admin") && ["completed", "active"].includes(trip.status) && now <= windowEnd,
      claimWindowEndsAt: new Date(windowEnd).toISOString()
    });
  });
  app2.post("/api/trips/:id/inspections", requireAuth, async (req, res) => {
    try {
      const { trip, role } = await access(req, req.params.id);
      if (!trip) return res.status(404).json({ error: "Trip not found" });
      if (!role) return res.status(403).json({ error: "Access denied" });
      const parsed = inspectionSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: zodMessage(parsed.error) });
      const d = parsed.data;
      for (const p of d.photos) {
        if (!fs2.existsSync(path2.join(tripDir(trip.id), p.file))) return res.status(400).json({ error: "A photo is missing. Upload it again." });
      }
      if (d.phase === "check_in") {
        if (!["upcoming", "confirmed", "active"].includes(trip.status)) return res.status(409).json({ error: "This trip isn't ready for check-in" });
        if (Date.now() < trip.startDate.getTime() - 2 * 36e5) return res.status(409).json({ error: "Check-in opens 2 hours before pickup" });
      } else if (trip.status !== "active") {
        return res.status(409).json({ error: "Check out after the trip has started" });
      }
      const [row] = await db.insert(tripInspections).values({
        tripId: trip.id,
        phase: d.phase,
        submittedBy: req.user.id,
        submitterRole: role,
        photos: d.photos,
        odometer: d.odometer ?? null,
        fuelLevel: d.fuelLevel,
        notes: d.notes || null
      }).returning();
      const actor3 = { id: req.user.id, email: req.user.email };
      let updated = trip;
      if (d.phase === "check_in" && trip.status !== "active") {
        updated = await changeTripStatus(trip, "active", "admin", actor3, { system: true });
      } else if (d.phase === "check_out") {
        updated = await changeTripStatus(trip, "completed", "admin", actor3, { system: true });
      }
      const host = await getVehicleHost(trip.vehicleId);
      const other = role === "renter" ? host?.user.id : trip.userId;
      const vName = (await storage.getVehicle(trip.vehicleId))?.name || "the car";
      if (other && other !== req.user.id) {
        await notify(other, {
          type: d.phase,
          title: d.phase === "check_in" ? "Trip started" : "Car returned",
          body: d.phase === "check_in" ? `Check-in photos for the ${vName} are in. The trip has started.` : `Check-out photos for the ${vName} are in. Review them within ${getSettings().claimWindowHours} hours if anything's wrong.`,
          link: `/trips/${trip.id}/handover`
        });
      }
      res.status(201).json({ inspection: row, trip: updated });
    } catch (err) {
      console.error("Inspection failed:", err);
      res.status(500).json({ error: "Could not save the inspection" });
    }
  });
  app2.post("/api/trips/:id/claims", requireAuth, async (req, res) => {
    const { trip, role } = await access(req, req.params.id);
    if (!trip) return res.status(404).json({ error: "Trip not found" });
    if (role !== "host" && role !== "admin") return res.status(403).json({ error: "Only the host can file a claim for this trip" });
    if (!["completed", "active"].includes(trip.status)) return res.status(409).json({ error: "Claims can be filed once the trip has started" });
    const windowEnd = (trip.checkedOutAt ?? trip.endDate).getTime() + getSettings().claimWindowHours * 36e5;
    if (role === "host" && Date.now() > windowEnd) {
      return res.status(409).json({ error: `Claims must be filed within ${getSettings().claimWindowHours} hours of the trip ending. Contact support.` });
    }
    const parsed = claimSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: zodMessage(parsed.error) });
    const d = parsed.data;
    const name = await userName(req.user.id);
    const event = { at: (/* @__PURE__ */ new Date()).toISOString(), byId: req.user.id, byName: name, role, kind: "filed", text: d.description };
    const [claim] = await db.insert(damageClaims).values({
      tripId: trip.id,
      vehicleId: trip.vehicleId,
      filedBy: req.user.id,
      againstUserId: trip.userId,
      category: d.category,
      description: d.description,
      amountRequested: d.amountRequested.toFixed(2),
      photos: d.photos,
      events: [event]
    }).returning();
    await notify(trip.userId, {
      type: "claim_filed",
      title: "A claim was filed for your trip",
      body: `The host reported ${d.category.replace("_", " ")} and asked for $${d.amountRequested.toFixed(2)}. You can respond with your side.`,
      link: `/claims/${claim.id}`,
      email: true
    });
    await notifyAdmins("operations", { type: "claim_filed", title: "New damage claim", body: `${name} filed a $${d.amountRequested.toFixed(2)} ${d.category.replace("_", " ")} claim.`, link: `/admin/claims?open=${claim.id}` });
    res.status(201).json(claim);
  });
  app2.get("/api/claims", requireAuth, async (req, res) => {
    const rows2 = await db.select().from(damageClaims).where(or2(eq7(damageClaims.filedBy, req.user.id), eq7(damageClaims.againstUserId, req.user.id))).orderBy(desc2(damageClaims.createdAt));
    res.json(await Promise.all(rows2.map(enrichClaim)));
  });
  app2.get("/api/claims/:id", requireAuth, async (req, res) => {
    const [c] = await db.select().from(damageClaims).where(eq7(damageClaims.id, req.params.id));
    if (!c) return res.status(404).json({ error: "Claim not found" });
    const mine = c.filedBy === req.user.id || c.againstUserId === req.user.id;
    if (!mine && !await isActiveAdmin(req, "claims")) return res.status(403).json({ error: "Access denied" });
    res.json(await enrichClaim(c));
  });
  app2.post("/api/claims/:id/respond", requireAuth, async (req, res) => {
    const [c] = await db.select().from(damageClaims).where(eq7(damageClaims.id, req.params.id));
    if (!c) return res.status(404).json({ error: "Claim not found" });
    const role = c.filedBy === req.user.id ? "host" : c.againstUserId === req.user.id ? "renter" : null;
    if (!role) return res.status(403).json({ error: "Access denied" });
    if (["denied", "paid", "closed"].includes(c.status)) return res.status(409).json({ error: "This claim is closed" });
    const text2 = String(req.body?.text ?? "").trim();
    if (text2.length < 2 || text2.length > 4e3) return res.status(400).json({ error: "Write a response (up to 4000 characters)" });
    const extra = photoList.safeParse(req.body?.photos ?? []);
    if (!extra.success) return res.status(400).json({ error: "Photos are invalid" });
    const event = { at: (/* @__PURE__ */ new Date()).toISOString(), byId: req.user.id, byName: await userName(req.user.id), role, kind: "response", text: text2 };
    const [updated] = await db.update(damageClaims).set({
      events: [...c.events, event],
      photos: [...c.photos, ...extra.data],
      status: c.status === "open" ? "under_review" : c.status,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq7(damageClaims.id, c.id)).returning();
    const other = role === "host" ? c.againstUserId : c.filedBy;
    if (other) await notify(other, { type: "claim_update", title: "New reply on a claim", body: `${event.byName} added to the claim.`, link: `/claims/${c.id}` });
    await notifyAdmins("operations", { type: "claim_update", title: "Claim updated", body: `${event.byName} replied on a claim.`, link: `/admin/claims?open=${c.id}` });
    res.json(await enrichClaim(updated));
  });
  app2.get("/api/admin/claims", requireAdmin, async (req, res) => {
    const status = String(req.query.status || "");
    const rows2 = await db.select().from(damageClaims).where(status === "active" ? inArray3(damageClaims.status, ["open", "under_review", "approved"]) : status ? eq7(damageClaims.status, status) : void 0).orderBy(desc2(damageClaims.createdAt));
    res.json(await Promise.all(rows2.map(enrichClaim)));
  });
  app2.get("/api/admin/claims/:id", requireAdmin, async (req, res) => {
    const [c] = await db.select().from(damageClaims).where(eq7(damageClaims.id, req.params.id));
    if (!c) return res.status(404).json({ error: "Claim not found" });
    const inspections = await db.select().from(tripInspections).where(eq7(tripInspections.tripId, c.tripId)).orderBy(tripInspections.createdAt);
    res.json({ ...await enrichClaim(c), inspections });
  });
  const decision = z.object({
    status: z.enum(CLAIM_STATUSES),
    amountApproved: z.coerce.number().min(0).max(5e4).optional().nullable(),
    note: z.string().trim().max(4e3).optional().default(""),
    notifyParties: z.boolean().optional().default(true)
  });
  app2.patch("/api/admin/claims/:id", requireAdmin, async (req, res) => {
    const [c] = await db.select().from(damageClaims).where(eq7(damageClaims.id, req.params.id));
    if (!c) return res.status(404).json({ error: "Claim not found" });
    const parsed = decision.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: zodMessage(parsed.error) });
    const d = parsed.data;
    if (d.status === "approved" && (d.amountApproved == null || d.amountApproved <= 0)) {
      return res.status(400).json({ error: "Enter the approved amount" });
    }
    if (d.status === "denied" && !d.note) return res.status(400).json({ error: "Explain why the claim is denied" });
    const name = await userName(req.user.id);
    const event = {
      at: (/* @__PURE__ */ new Date()).toISOString(),
      byId: req.user.id,
      byName: name,
      role: "admin",
      kind: `status:${d.status}`,
      text: d.note || `Marked as ${d.status.replace("_", " ")}${d.amountApproved ? ` ($${d.amountApproved.toFixed(2)})` : ""}`
    };
    const resolved = ["approved", "denied", "paid", "closed"].includes(d.status);
    const [updated] = await db.update(damageClaims).set({
      status: d.status,
      amountApproved: d.amountApproved != null ? d.amountApproved.toFixed(2) : c.amountApproved,
      events: [...c.events, event],
      reviewedBy: req.user.id,
      resolvedAt: resolved ? /* @__PURE__ */ new Date() : null,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq7(damageClaims.id, c.id)).returning();
    await audit(
      { id: req.user.id, email: req.user.email },
      `claim.${d.status}`,
      `Claim ${c.id}: ${c.status} \u2192 ${d.status}${d.amountApproved ? ` ($${d.amountApproved.toFixed(2)})` : ""}`,
      { type: "claim", id: c.id }
    );
    if (d.notifyParties) {
      const body = d.status === "approved" ? `The claim was approved for $${d.amountApproved.toFixed(2)}.` : d.status === "denied" ? "The claim was denied." : `The claim is now ${d.status.replace("_", " ")}.`;
      for (const id of [c.filedBy, c.againstUserId].filter(Boolean)) {
        await notify(id, { type: "claim_update", title: "Claim update", body: `${body}${d.note ? ` Note: ${d.note}` : ""}`, link: `/claims/${c.id}`, email: resolved });
      }
    }
    res.json(await enrichClaim(updated));
  });
}

// server/reports.ts
init_db();
init_schema();
import { and as and6, eq as eq8, gte as gte2, inArray as inArray4, lte as lte2, sql as sql8 } from "drizzle-orm";
var r2 = (n) => Math.round(n * 100) / 100;
var BOOKED = ["pending", "upcoming", "confirmed", "active", "completed"];
function range(q) {
  const to = q.to ? new Date(String(q.to)) : /* @__PURE__ */ new Date();
  const from = q.from ? new Date(String(q.from)) : new Date(to.getTime() - 30 * 864e5);
  if (isNaN(from.getTime()) || isNaN(to.getTime()) || to <= from) throw new Error("Choose a valid date range");
  if (q.to && /^\d{4}-\d{2}-\d{2}$/.test(String(q.to))) to.setUTCHours(23, 59, 59, 999);
  return { from, to };
}
async function lookups() {
  const vs = await db.select().from(vehicles);
  const hostRows = await db.select({ vehicleId: ownerVehicles.vehicleId, ownerId: ownerProfiles.id, userId: users.id, name: users.name, email: users.email }).from(ownerVehicles).innerJoin(ownerProfiles, eq8(ownerProfiles.id, ownerVehicles.ownerId)).innerJoin(users, eq8(users.id, ownerProfiles.userId));
  const areas = await db.select().from(serviceAreas);
  const hostOf = new Map(hostRows.map((h) => [h.vehicleId, h]));
  const cityOf = (address) => {
    const a = areas.find((x) => address.toLowerCase().includes(x.city.toLowerCase()));
    return a ? `${a.city}, ${a.stateCode}` : "Other";
  };
  return { vs, hostOf, cityOf, vehicleById: new Map(vs.map((v) => [v.id, v])) };
}
async function buildReport(from, to) {
  const { vs, hostOf, cityOf, vehicleById } = await lookups();
  const rangeHours = (to.getTime() - from.getTime()) / 36e5;
  const pays = await db.select().from(payments).where(and6(gte2(payments.createdAt, from), lte2(payments.createdAt, to), inArray4(payments.status, ["completed", "refunded"])));
  const tripIds = Array.from(new Set(pays.map((p) => p.tripId)));
  const payTrips = tripIds.length ? await db.select().from(trips).where(inArray4(trips.id, tripIds)) : [];
  const tripById = new Map(payTrips.map((t) => [t.id, t]));
  const overlapping = await db.select().from(trips).where(and6(
    inArray4(trips.status, BOOKED),
    sql8`${trips.startDate} < ${to} AND ${trips.endDate} > ${from}`
  ));
  const createdInRange = await db.select({ status: trips.status, n: sql8`count(*)::int` }).from(trips).where(and6(gte2(trips.createdAt, from), lte2(trips.createdAt, to))).groupBy(trips.status);
  let gross = 0, refunds = 0, hostShare = 0, insurance = 0, discounts = 0, serviceFees = 0;
  const byDay = /* @__PURE__ */ new Map();
  const perVehicle = /* @__PURE__ */ new Map();
  for (const p of pays) {
    const amt = Number(p.amount);
    const t = tripById.get(p.tripId);
    if (p.status === "refunded") {
      refunds += amt;
      continue;
    }
    gross += amt;
    const hp = p.ownerPayout != null ? Number(p.ownerPayout) : t ? hostPayoutFor(t) : 0;
    hostShare += hp;
    if (t) {
      insurance += Number(t.insuranceCost ?? 0);
      serviceFees += Number(t.serviceFee ?? 0);
      const pv = perVehicle.get(t.vehicleId) ?? { revenue: 0, hostEarnings: 0, trips: 0 };
      pv.revenue += amt;
      pv.hostEarnings += hp;
      pv.trips += 1;
      perVehicle.set(t.vehicleId, pv);
    }
    const day = (p.createdAt ?? /* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const d = byDay.get(day) ?? { date: day, bookings: 0, revenue: 0 };
    d.bookings += 1;
    d.revenue += amt;
    byDay.set(day, d);
  }
  const madeInRange = await db.select().from(trips).where(and6(gte2(trips.createdAt, from), lte2(trips.createdAt, to), inArray4(trips.status, BOOKED)));
  discounts = madeInRange.reduce((s, t) => s + Number(t.discountAmount ?? 0), 0);
  const creditsUsed = r2(madeInRange.reduce((s, t) => s + Number(t.creditApplied ?? 0), 0));
  const hoursByVehicle = /* @__PURE__ */ new Map();
  for (const t of overlapping) {
    const s = Math.max(t.startDate.getTime(), from.getTime());
    const e = Math.min(t.endDate.getTime(), to.getTime());
    hoursByVehicle.set(t.vehicleId, (hoursByVehicle.get(t.vehicleId) ?? 0) + Math.max(0, (e - s) / 36e5));
  }
  const vehiclesOut = vs.map((v) => {
    const pv = perVehicle.get(v.id) ?? { revenue: 0, hostEarnings: 0, trips: 0 };
    const hours = hoursByVehicle.get(v.id) ?? 0;
    const host = hostOf.get(v.id);
    return {
      vehicleId: v.id,
      vehicle: v.name,
      city: cityOf(v.locationAddress),
      host: host?.name ?? "Rush fleet",
      live: !!v.isAvailable,
      trips: pv.trips,
      bookedHours: Math.round(hours),
      utilization: r2(hours / rangeHours * 100),
      revenue: r2(pv.revenue),
      hostEarnings: r2(pv.hostEarnings)
    };
  }).sort((a, b) => b.revenue - a.revenue || b.utilization - a.utilization);
  const cities = /* @__PURE__ */ new Map();
  for (const v of vehiclesOut) {
    const c = cities.get(v.city) ?? { city: v.city, cars: 0, liveCars: 0, trips: 0, bookedHours: 0, revenue: 0, hostEarnings: 0 };
    c.cars += 1;
    if (v.live) c.liveCars += 1;
    c.trips += v.trips;
    c.bookedHours += v.bookedHours;
    c.revenue += v.revenue;
    c.hostEarnings += v.hostEarnings;
    cities.set(v.city, c);
  }
  const citiesOut = Array.from(cities.values()).map((c) => ({
    ...c,
    revenue: r2(c.revenue),
    hostEarnings: r2(c.hostEarnings),
    utilization: c.cars ? r2(c.bookedHours / (rangeHours * c.cars) * 100) : 0
  })).sort((a, b) => b.revenue - a.revenue);
  const hosts = await hostBalances(vehicleById, hostOf);
  const days = [];
  for (let d = new Date(from); d <= to; d = new Date(d.getTime() + 864e5)) {
    const key = d.toISOString().slice(0, 10);
    const v = byDay.get(key);
    days.push({ date: key, bookings: v?.bookings ?? 0, revenue: r2(v?.revenue ?? 0) });
  }
  return {
    from: from.toISOString(),
    to: to.toISOString(),
    summary: {
      grossBookings: r2(gross),
      refunds: r2(refunds),
      netRevenue: r2(gross - refunds),
      hostEarnings: r2(hostShare),
      platformRevenue: r2(gross - hostShare),
      serviceFees: r2(serviceFees),
      insurance: r2(insurance),
      discounts: r2(discounts),
      creditsUsed,
      paidTrips: pays.filter((p) => p.status === "completed").length,
      tripsByStatus: Object.fromEntries(createdInRange.map((r) => [r.status, r.n])),
      fleetUtilization: vs.length ? r2(Array.from(hoursByVehicle.values()).reduce((a, b) => a + b, 0) / (rangeHours * vs.length) * 100) : 0,
      payoutsOwed: r2(hosts.reduce((s, h) => s + h.owed, 0))
    },
    days,
    cities: citiesOut,
    vehicles: vehiclesOut,
    hosts
  };
}
async function hostBalances(vehicleById, hostOf) {
  const done = await db.select({ trip: trips, pay: payments }).from(trips).leftJoin(payments, and6(eq8(payments.tripId, trips.id), eq8(payments.status, "completed"))).where(eq8(trips.status, "completed"));
  const paid = await db.select({ ownerId: payouts.ownerId, total: sql8`COALESCE(SUM(${payouts.amount}), 0)` }).from(payouts).where(eq8(payouts.status, "paid")).groupBy(payouts.ownerId);
  const paidBy = new Map(paid.map((p) => [p.ownerId, Number(p.total)]));
  const out = /* @__PURE__ */ new Map();
  for (const { trip, pay } of done) {
    const h = hostOf.get(trip.vehicleId);
    if (!h) continue;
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
function csv(rows2) {
  if (!rows2.length) return "";
  const cols = Object.keys(rows2[0]);
  const cell = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows2.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n");
}
function registerReportRoutes(app2) {
  app2.get("/api/admin/reports", requireAdmin, async (req, res) => {
    try {
      const { from, to } = range(req.query);
      res.json(await buildReport(from, to));
    } catch (err) {
      res.status(400).json({ error: err?.message || "Could not build the report" });
    }
  });
  app2.get("/api/admin/reports/export", requireAdmin, async (req, res) => {
    try {
      const { from, to } = range(req.query);
      const type = String(req.query.type || "vehicles");
      const rep = await buildReport(from, to);
      let rows2;
      if (type === "vehicles") rows2 = rep.vehicles.map(({ vehicleId, ...r }) => r);
      else if (type === "cities") rows2 = rep.cities;
      else if (type === "hosts") rows2 = rep.hosts.map(({ ownerId, userId, ...r }) => r);
      else if (type === "daily") rows2 = rep.days;
      else if (type === "payments") {
        const pays = await db.select().from(payments).where(and6(gte2(payments.createdAt, from), lte2(payments.createdAt, to)));
        rows2 = pays.map((p) => ({ date: p.createdAt?.toISOString(), payment: p.id, trip: p.tripId, status: p.status, amount: p.amount, hostPayout: p.ownerPayout, platformFee: p.platformFee, paypalOrder: p.paypalOrderId }));
      } else return res.status(400).json({ error: "Unknown export" });
      const name = `rush-${type}-${from.toISOString().slice(0, 10)}-to-${to.toISOString().slice(0, 10)}.csv`;
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
      res.send(csv(rows2));
    } catch (err) {
      res.status(400).json({ error: err?.message || "Could not export" });
    }
  });
  app2.post("/api/admin/payouts", requireAdmin, async (req, res) => {
    const ownerId = String(req.body?.ownerId || "");
    const amount = Number(req.body?.amount);
    const reference = String(req.body?.reference ?? "").trim().slice(0, 200);
    if (!ownerId || !Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: "Choose a host and enter an amount" });
    const [owner] = await db.select({ id: ownerProfiles.id, userId: ownerProfiles.userId }).from(ownerProfiles).where(eq8(ownerProfiles.id, ownerId));
    if (!owner) return res.status(404).json({ error: "Host not found" });
    const [row] = await db.insert(payouts).values({ ownerId, amount: amount.toFixed(2), status: "paid", paypalPayoutId: reference || null }).returning();
    const [u] = await db.select({ email: users.email }).from(users).where(eq8(users.id, owner.userId));
    await audit({ id: req.user.id, email: req.user.email }, "payout.recorded", `Recorded $${amount.toFixed(2)} payout to ${u?.email ?? ownerId}${reference ? ` (ref ${reference})` : ""}`, { type: "payout", id: row.id });
    res.status(201).json(row);
  });
}

// server/identity.ts
init_db();
init_schema();
import * as crypto3 from "node:crypto";
import { eq as eq9 } from "drizzle-orm";
var STRIPE = "https://api.stripe.com/v1";
function stripeReady() {
  const s = getSettings();
  return s.identityEnabled && !!s.stripeSecretKey;
}
async function stripe(method, path7, form) {
  const res = await fetch(`${STRIPE}${path7}`, {
    method,
    headers: {
      Authorization: `Bearer ${getSettings().stripeSecretKey}`,
      ...form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}
    },
    body: form ? new URLSearchParams(form).toString() : void 0
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || `Stripe error ${res.status}`);
  return body;
}
async function applySession(userId, s) {
  const status = s.status === "verified" ? "verified" : s.status === "requires_input" ? s.last_error ? "failed" : "pending" : s.status === "processing" ? "pending" : s.status === "canceled" ? "none" : "pending";
  const [before] = await db.select({ status: users.identityStatus, email: users.email }).from(users).where(eq9(users.id, userId));
  if (!before || before.status === status) return status;
  await db.update(users).set({
    identityStatus: status,
    identityVerifiedAt: status === "verified" ? /* @__PURE__ */ new Date() : null
  }).where(eq9(users.id, userId));
  if (status === "verified") {
    await notify(userId, { type: "identity_verified", title: "You're verified", body: "Your ID check passed. You can book any car on Rush.", link: "/profile", email: true });
  } else if (status === "failed") {
    await notify(userId, {
      type: "identity_failed",
      title: "ID check didn't go through",
      body: `${s.last_error?.reason || "We couldn't verify your ID."} You can try again from your profile.`,
      link: "/profile",
      email: true
    });
  }
  await audit({ id: userId, email: before.email }, `identity.${status}`, `ID check ${status}`, { type: "user", id: userId });
  return status;
}
function validSignature(raw, header, secret) {
  const parts = Object.fromEntries(header.split(",").map((kv) => kv.split("=")));
  const t = parts.t;
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || !sigs.length || Math.abs(Date.now() / 1e3 - Number(t)) > 300) return false;
  const expected = crypto3.createHmac("sha256", secret).update(`${t}.${raw.toString("utf8")}`).digest("hex");
  return sigs.some((s) => s.length === expected.length && crypto3.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}
function registerIdentityRoutes(app2) {
  app2.get("/api/identity/status", requireAuth, async (req, res) => {
    const [u] = await db.select({ status: users.identityStatus, sessionId: users.identitySessionId, verifiedAt: users.identityVerifiedAt }).from(users).where(eq9(users.id, req.user.id));
    let status = u?.status || "none";
    if (status === "pending" && u?.sessionId && stripeReady()) {
      try {
        status = await applySession(req.user.id, await stripe("GET", `/identity/verification_sessions/${u.sessionId}`));
      } catch {
      }
    }
    res.json({ status, verifiedAt: u?.verifiedAt ?? null, available: stripeReady() });
  });
  app2.post("/api/identity/session", requireAuth, async (req, res) => {
    if (!stripeReady()) return res.status(503).json({ error: "Automatic ID checks aren't available yet. Upload your driver's license instead." });
    const [u] = await db.select({ status: users.identityStatus, email: users.email }).from(users).where(eq9(users.id, req.user.id));
    if (u?.status === "verified") return res.status(409).json({ error: "You're already verified" });
    try {
      const base = (process.env.APP_BASE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
      const session = await stripe("POST", "/identity/verification_sessions", {
        type: "document",
        "options[document][require_matching_selfie]": "true",
        "options[document][require_live_capture]": "true",
        "options[document][allowed_types][]": "driving_license",
        "metadata[user_id]": req.user.id,
        ...u?.email ? { "provided_details[email]": u.email } : {},
        return_url: `${base}/profile?identity=done`
      });
      await db.update(users).set({ identitySessionId: session.id, identityStatus: "pending" }).where(eq9(users.id, req.user.id));
      res.json({ url: session.url });
    } catch (err) {
      console.error("Stripe Identity session failed:", err?.message);
      res.status(502).json({ error: "Couldn't start the ID check. Try again in a minute." });
    }
  });
  app2.post("/api/webhooks/stripe", async (req, res) => {
    const secret = getSettings().stripeWebhookSecret;
    const raw = req.rawBody;
    const sig = String(req.headers["stripe-signature"] || "");
    if (!secret || !raw || !validSignature(raw, sig, secret)) return res.status(400).json({ error: "Invalid signature" });
    const event = req.body;
    if (event.type?.startsWith("identity.verification_session.")) {
      const s = event.data.object;
      const userId = s.metadata?.user_id;
      if (userId) await applySession(userId, s).catch((e) => console.error("Identity webhook:", e));
    }
    res.json({ received: true });
  });
  app2.patch("/api/admin/identity/:userId", requireAdmin, async (req, res) => {
    const status = String(req.body?.status || "");
    if (!["verified", "none", "failed"].includes(status)) return res.status(400).json({ error: "status must be verified, none or failed" });
    const [u] = await db.update(users).set({ identityStatus: status, identityVerifiedAt: status === "verified" ? /* @__PURE__ */ new Date() : null }).where(eq9(users.id, req.params.userId)).returning({ email: users.email });
    if (!u) return res.status(404).json({ error: "User not found" });
    await audit({ id: req.user.id, email: req.user.email }, `identity.${status}`, `Set ID status for ${u.email} to ${status} by hand`, { type: "user", id: req.params.userId });
    res.json({ success: true });
  });
}

// server/features.ts
function zodMessage2(err) {
  const i = err.issues[0];
  return `${i?.path.join(".") || "input"}: ${i?.message ?? "invalid value"}`;
}
var actor = (req) => ({ id: req.user.id, email: req.user.email });
async function findUserByReferralCode(code) {
  const [u] = await db.select().from(users).where(eq10(users.referralCode, code.trim().toUpperCase()));
  return u ?? null;
}
async function ensureReferralCode(userId) {
  const [u] = await db.select({ code: users.referralCode, name: users.name }).from(users).where(eq10(users.id, userId));
  if (u?.code) return u.code;
  const prefix = (u?.name || "RUSH").replace(/[^a-zA-Z]/g, "").slice(0, 5).toUpperCase() || "RUSH";
  for (let i = 0; i < 5; i++) {
    const code2 = `${prefix}${crypto4.randomInt(100, 9999)}`;
    try {
      await db.update(users).set({ referralCode: code2 }).where(eq10(users.id, userId));
      return code2;
    } catch {
    }
  }
  const code = crypto4.randomBytes(4).toString("hex").toUpperCase();
  await db.update(users).set({ referralCode: code }).where(eq10(users.id, userId));
  return code;
}
var citySlug = (city, stateCode) => `${city}-${stateCode}`.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
async function liveVehiclesIn(city) {
  const rows2 = await db.select({ v: vehicles, status: ownerVehicles.listingStatus }).from(vehicles).leftJoin(ownerVehicles, eq10(ownerVehicles.vehicleId, vehicles.id)).where(and7(eq10(vehicles.isAvailable, true), ilike(vehicles.locationAddress, `%${city}%`)));
  return rows2.filter((r) => !r.status || r.status === "active").map((r) => r.v);
}
var promoSchema = z2.object({
  code: z2.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, "use 3\u201330 letters, numbers, - or _"),
  description: z2.string().trim().max(120).optional().nullable(),
  discountType: z2.enum(["percent", "fixed"]),
  amount: z2.coerce.number().positive("must be more than 0"),
  maxDiscount: z2.union([z2.coerce.number().positive(), z2.literal(""), z2.null()]).optional().transform((v) => v === "" || v == null ? null : v),
  minTripTotal: z2.union([z2.coerce.number().min(0), z2.literal(""), z2.null()]).optional().transform((v) => v === "" || v == null ? null : v),
  startsAt: z2.union([z2.string(), z2.null()]).optional().transform((v) => v ? new Date(v) : null),
  endsAt: z2.union([z2.string(), z2.null()]).optional().transform((v) => v ? new Date(v) : null),
  maxRedemptions: z2.union([z2.coerce.number().int().positive(), z2.literal(""), z2.null()]).optional().transform((v) => v === "" || v == null ? null : v),
  perUserLimit: z2.union([z2.coerce.number().int().positive(), z2.literal(""), z2.null()]).optional().transform((v) => v === "" || v == null ? null : v),
  firstTripOnly: z2.boolean().optional().default(false),
  isActive: z2.boolean().optional().default(true)
}).refine((p) => p.discountType !== "percent" || p.amount <= 100, { message: "a percentage can't be more than 100", path: ["amount"] }).refine((p) => !p.startsAt || !p.endsAt || p.endsAt > p.startsAt, { message: "must be after the start date", path: ["endsAt"] });
async function promoUsage(code) {
  const [r] = await db.select({
    n: sql9`count(*)::int`,
    discount: sql9`COALESCE(SUM(${trips.discountAmount}), 0)`
  }).from(trips).where(and7(eq10(trips.promoCode, code), notInArray3(trips.status, [...DEAD_STATUSES, "awaiting_payment"])));
  return { redemptions: r?.n ?? 0, discountGiven: Number(r?.discount ?? 0).toFixed(2) };
}
function registerFeatureRoutes(app2) {
  registerInspectionRoutes(app2);
  registerReportRoutes(app2);
  registerIdentityRoutes(app2);
  app2.get("/api/push/public-key", (_req, res) => {
    const key = pushPublicKey();
    if (!key) return res.status(503).json({ error: "Push notifications aren't ready" });
    res.json({ publicKey: key });
  });
  app2.post("/api/push/subscribe", requireAuth, async (req, res) => {
    const sub = req.body?.subscription;
    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth || !/^https:\/\//.test(sub.endpoint)) {
      return res.status(400).json({ error: "Invalid push subscription" });
    }
    await saveSubscription(req.user.id, sub, req.headers["user-agent"]);
    res.json({ success: true });
  });
  app2.post("/api/push/unsubscribe", requireAuth, async (req, res) => {
    if (req.body?.endpoint) await removeSubscription(String(req.body.endpoint), req.user.id);
    res.json({ success: true });
  });
  app2.post("/api/push/test", requireAuth, async (req, res) => {
    await notify(req.user.id, { type: "test", title: "Notifications are on", body: "You'll get alerts like this on this device.", link: "/notifications" });
    res.json({ success: true });
  });
  app2.get("/api/me/referral", requireAuth, async (req, res) => {
    const code = await ensureReferralCode(req.user.id);
    const invited = await db.select({ id: users.id, name: users.name, createdAt: users.createdAt, trips: users.tripsCompleted }).from(users).where(eq10(users.referredBy, req.user.id)).orderBy(desc3(users.createdAt));
    const [earned] = await db.select({ total: sql9`COALESCE(SUM(${userCredits.amount}), 0)` }).from(userCredits).where(and7(eq10(userCredits.userId, req.user.id), eq10(userCredits.reason, "referral_reward")));
    const base = (process.env.APP_BASE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
    const s = getSettings();
    res.json({
      code,
      link: `${base}/login?mode=signup&ref=${code}`,
      friendDiscount: s.referralNewUserDiscount,
      yourReward: s.referralReferrerCredit,
      invited: invited.map((i) => ({ firstName: i.name.split(" ")[0], joinedAt: i.createdAt, completedTrip: (i.trips ?? 0) > 0 })),
      earned: Number(earned?.total ?? 0).toFixed(2),
      balance: (await creditBalance(req.user.id)).toFixed(2)
    });
  });
  app2.get("/api/me/credits", requireAuth, async (req, res) => {
    const rows2 = await db.select().from(userCredits).where(eq10(userCredits.userId, req.user.id)).orderBy(desc3(userCredits.createdAt)).limit(100);
    res.json({ balance: (await creditBalance(req.user.id)).toFixed(2), entries: rows2 });
  });
  app2.get("/api/referral/:code", async (req, res) => {
    const u = await findUserByReferralCode(req.params.code);
    if (!u) return res.status(404).json({ error: "Invite not found" });
    res.json({ firstName: u.name.split(" ")[0], discount: getSettings().referralNewUserDiscount });
  });
  app2.get("/api/admin/users/:id/credits", requireAdmin, async (req, res) => {
    const rows2 = await db.select().from(userCredits).where(eq10(userCredits.userId, req.params.id)).orderBy(desc3(userCredits.createdAt));
    res.json({ balance: (await creditBalance(req.params.id)).toFixed(2), entries: rows2 });
  });
  app2.post("/api/admin/users/:id/credits", requireAdmin, async (req, res) => {
    const amount = Number(req.body?.amount);
    const note = String(req.body?.note ?? "").trim();
    if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 5e3) return res.status(400).json({ error: "Enter an amount between -5000 and 5000 (not 0)" });
    if (!note) return res.status(400).json({ error: "Add a note explaining the adjustment" });
    const [u] = await db.select({ id: users.id, email: users.email }).from(users).where(eq10(users.id, req.params.id));
    if (!u) return res.status(404).json({ error: "User not found" });
    const balance = await creditBalance(u.id);
    if (balance + amount < 0) return res.status(400).json({ error: `That would leave a negative balance (current balance $${balance.toFixed(2)})` });
    await db.insert(userCredits).values({ userId: u.id, amount: amount.toFixed(2), reason: "admin_adjustment", note, createdBy: req.user.id });
    await audit(actor(req), "credit.adjusted", `${amount > 0 ? "Added" : "Removed"} $${Math.abs(amount).toFixed(2)} credit for ${u.email}: ${note}`, { type: "user", id: u.id });
    if (amount > 0) await notify(u.id, { type: "credit", title: `You received $${amount.toFixed(2)} in Rush credit`, body: note, link: "/profile" });
    res.status(201).json({ balance: (await creditBalance(u.id)).toFixed(2) });
  });
  app2.get("/api/admin/promo-codes", requireAdmin, async (_req, res) => {
    const rows2 = await db.select().from(promoCodes).orderBy(desc3(promoCodes.createdAt));
    res.json(await Promise.all(rows2.map(async (p) => ({ ...p, ...await promoUsage(p.code) }))));
  });
  app2.post("/api/admin/promo-codes", requireAdmin, async (req, res) => {
    const parsed = promoSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: zodMessage2(parsed.error) });
    const d = parsed.data;
    const [exists] = await db.select({ id: promoCodes.id }).from(promoCodes).where(eq10(promoCodes.code, d.code));
    if (exists || d.code === "REFERRAL") return res.status(409).json({ error: `The code ${d.code} already exists` });
    const [row] = await db.insert(promoCodes).values({
      ...d,
      amount: d.amount.toFixed(2),
      maxDiscount: d.maxDiscount != null ? d.maxDiscount.toFixed(2) : null,
      minTripTotal: d.minTripTotal != null ? d.minTripTotal.toFixed(2) : null,
      createdBy: req.user.id
    }).returning();
    await audit(actor(req), "promo.created", `Created promo code ${row.code} (${d.discountType === "percent" ? `${d.amount}%` : `$${d.amount}`} off)`, { type: "promo", id: row.id });
    res.status(201).json(row);
  });
  app2.patch("/api/admin/promo-codes/:id", requireAdmin, async (req, res) => {
    const [current] = await db.select().from(promoCodes).where(eq10(promoCodes.id, req.params.id));
    if (!current) return res.status(404).json({ error: "Promo code not found" });
    const parsed = promoSchema.safeParse({
      ...current,
      amount: Number(current.amount),
      maxDiscount: current.maxDiscount,
      minTripTotal: current.minTripTotal,
      startsAt: current.startsAt?.toISOString() ?? null,
      endsAt: current.endsAt?.toISOString() ?? null,
      ...req.body,
      code: current.code
    });
    if (!parsed.success) return res.status(400).json({ error: zodMessage2(parsed.error) });
    const d = parsed.data;
    const [row] = await db.update(promoCodes).set({
      ...d,
      amount: d.amount.toFixed(2),
      maxDiscount: d.maxDiscount != null ? d.maxDiscount.toFixed(2) : null,
      minTripTotal: d.minTripTotal != null ? d.minTripTotal.toFixed(2) : null,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq10(promoCodes.id, current.id)).returning();
    await audit(actor(req), "promo.updated", `Updated promo code ${row.code}${"isActive" in (req.body ?? {}) ? row.isActive ? " (activated)" : " (paused)" : ""}`, { type: "promo", id: row.id });
    res.json(row);
  });
  app2.delete("/api/admin/promo-codes/:id", requireAdmin, async (req, res) => {
    const [current] = await db.select().from(promoCodes).where(eq10(promoCodes.id, req.params.id));
    if (!current) return res.status(404).json({ error: "Promo code not found" });
    const usage = await promoUsage(current.code);
    if (usage.redemptions > 0) {
      await db.update(promoCodes).set({ isActive: false, updatedAt: /* @__PURE__ */ new Date() }).where(eq10(promoCodes.id, current.id));
      await audit(actor(req), "promo.updated", `Paused promo code ${current.code} (it has been used, so it was kept for reporting)`, { type: "promo", id: current.id });
      return res.json({ paused: true });
    }
    await db.delete(promoCodes).where(eq10(promoCodes.id, current.id));
    await audit(actor(req), "promo.deleted", `Deleted promo code ${current.code}`, { type: "promo", id: current.id });
    res.json({ deleted: true });
  });
  app2.get("/api/cities", async (_req, res) => {
    const areas = await db.select().from(serviceAreas).where(eq10(serviceAreas.isActive, true)).orderBy(serviceAreas.city);
    res.json(await Promise.all(areas.map(async (a) => {
      const cars = await liveVehiclesIn(a.city);
      const rates = cars.map((v) => vehicleRates(v).daily);
      return {
        slug: citySlug(a.city, a.stateCode),
        city: a.city,
        state: a.state,
        stateCode: a.stateCode,
        carCount: cars.length,
        fromDaily: rates.length ? Math.min(...rates).toFixed(2) : null
      };
    })));
  });
  app2.get("/api/cities/:slug", async (req, res) => {
    const areas = await db.select().from(serviceAreas).where(eq10(serviceAreas.isActive, true));
    const a = areas.find((x) => citySlug(x.city, x.stateCode) === req.params.slug);
    if (!a) return res.status(404).json({ error: "We don't operate in that city yet" });
    const cars = await liveVehiclesIn(a.city);
    const rates = cars.map((v) => vehicleRates(v).daily);
    const types = Array.from(new Set(cars.map((v) => v.type)));
    res.json({
      slug: req.params.slug,
      city: a.city,
      state: a.state,
      stateCode: a.stateCode,
      centerLat: a.centerLat,
      centerLng: a.centerLng,
      radiusMiles: a.radiusMiles,
      carCount: cars.length,
      fromDaily: rates.length ? Math.min(...rates).toFixed(2) : null,
      types,
      vehicles: cars
    });
  });
}

// server/userDelete.ts
init_db();
import fs3 from "fs";
import path3 from "path";
import { sql as sql10 } from "drizzle-orm";
var list = (ids) => sql10`string_to_array(${ids.join(",")}, ',')`;
async function rows(q, exec = db) {
  const r = await exec.execute(q);
  return r.rows ?? r;
}
async function idsOf(q, exec = db) {
  return (await rows(q, exec)).map((r) => String(r.id));
}
async function collect(userId, exec = db) {
  const owners = await idsOf(sql10`select id from owner_profiles where user_id = ${userId}`, exec);
  const vehicles2 = owners.length ? await idsOf(sql10`select vehicle_id as id from owner_vehicles where owner_id = any(${list(owners)})`, exec) : [];
  const trips2 = await idsOf(sql10`select id from trips where user_id = ${userId} or vehicle_id = any(${list(vehicles2)})`, exec);
  const ownTrips = await idsOf(sql10`select id from trips where user_id = ${userId}`, exec);
  const payments2 = await idsOf(sql10`select id from payments where trip_id = any(${list(trips2)}) or user_id = ${userId}`, exec);
  const conversations2 = await idsOf(sql10`
    select id from conversations
    where trip_id = any(${list(trips2)}) or participant1_id = ${userId} or participant2_id = ${userId} or vehicle_id = any(${list(vehicles2)})`, exec);
  return { owners, vehicles: vehicles2, trips: trips2, ownTrips, payments: payments2, conversations: conversations2 };
}
async function count(q, exec = db) {
  const [r] = await rows(q, exec);
  return Number(r?.n ?? 0);
}
async function previewUserDelete(userId) {
  const c = await collect(userId);
  const paypalPayments = await count(sql10`select count(*) as n from payments where id = any(${list(c.payments)}) and paypal_capture_id is not null`);
  const claims = await count(sql10`
    select count(*) as n from damage_claims
    where trip_id = any(${list(c.trips)}) or filed_by = ${userId} or against_user_id = ${userId} or vehicle_id = any(${list(c.vehicles)})`);
  const reviews2 = await count(sql10`select count(*) as n from reviews where trip_id = any(${list(c.trips)}) or user_id = ${userId} or vehicle_id = any(${list(c.vehicles)})`);
  const documents = await count(sql10`select count(*) as n from user_documents where user_id = ${userId}`);
  const favorites2 = await count(sql10`select count(*) as n from favorites where user_id = ${userId}`);
  const other = await count(sql10`
    select (select count(*) from insurance_policies where user_id = ${userId})
         + (select count(*) from push_tokens where user_id = ${userId})
         + (select count(*) from password_reset_tokens where user_id = ${userId})
         + (select count(*) from vehicle_verifications where reviewer_id = ${userId})
         + (select count(*) from user_documents where reviewer_id = ${userId})
         + (select count(*) from trip_inspections where submitted_by = ${userId}) as n`);
  const preview = {
    trips: c.trips.length,
    tripsOnTheirCars: c.trips.length - c.ownTrips.length,
    listings: c.vehicles.length,
    payments: c.payments.length,
    paypalPayments,
    claims,
    conversations: c.conversations.length,
    reviews: reviews2,
    documents,
    favorites: favorites2,
    hostProfile: c.owners.length > 0,
    other,
    hasRecords: false
  };
  preview.hasRecords = c.owners.length + c.trips.length + c.payments.length + c.conversations.length + claims + reviews2 + documents + favorites2 + other > 0;
  return preview;
}
var PaidTripsError = class extends Error {
  constructor(paypalPayments) {
    super("This user has trips paid through PayPal, so their records are kept for accounting.");
    this.paypalPayments = paypalPayments;
  }
};
async function deleteUserWithRecords(userId) {
  const removedTrips = [];
  const result = await db.transaction(async (tx) => {
    const c = await collect(userId, tx);
    const paid = await count(sql10`select count(*) as n from payments where id = any(${list(c.payments)}) and paypal_capture_id is not null`, tx);
    if (paid > 0) throw new PaidTripsError(paid);
    const { owners, vehicles: vehicles2, trips: trips2, payments: payments2, conversations: conversations2 } = c;
    await tx.execute(sql10`delete from damage_claims
      where trip_id = any(${list(trips2)}) or filed_by = ${userId} or against_user_id = ${userId} or vehicle_id = any(${list(vehicles2)})`);
    await tx.execute(sql10`delete from messages where conversation_id = any(${list(conversations2)}) or sender_id = ${userId}`);
    await tx.execute(sql10`delete from conversations where id = any(${list(conversations2)})`);
    await tx.execute(sql10`delete from reviews where trip_id = any(${list(trips2)}) or user_id = ${userId} or vehicle_id = any(${list(vehicles2)})`);
    await tx.execute(sql10`delete from payouts where payment_id = any(${list(payments2)}) or owner_id = any(${list(owners)})`);
    await tx.execute(sql10`delete from payments where id = any(${list(payments2)})`);
    await tx.execute(sql10`delete from trip_inspections where trip_id = any(${list(trips2)}) or submitted_by = ${userId}`);
    await tx.execute(sql10`delete from trips where id = any(${list(trips2)})`);
    await tx.execute(sql10`delete from favorites where user_id = ${userId} or vehicle_id = any(${list(vehicles2)})`);
    await tx.execute(sql10`delete from availability_slots where vehicle_id = any(${list(vehicles2)})`);
    await tx.execute(sql10`delete from vehicle_verifications where owner_id = any(${list(owners)}) or vehicle_id = any(${list(vehicles2)})`);
    await tx.execute(sql10`update vehicle_verifications set reviewer_id = null where reviewer_id = ${userId}`);
    await tx.execute(sql10`delete from insurance_policies where user_id = ${userId} or owner_id = any(${list(owners)})`);
    await tx.execute(sql10`delete from owner_vehicles where owner_id = any(${list(owners)}) or vehicle_id = any(${list(vehicles2)})`);
    await tx.execute(sql10`delete from vehicles where id = any(${list(vehicles2)})`);
    await tx.execute(sql10`delete from owner_profiles where id = any(${list(owners)})`);
    await tx.execute(sql10`delete from user_documents where user_id = ${userId}`);
    await tx.execute(sql10`update user_documents set reviewer_id = null where reviewer_id = ${userId}`);
    await tx.execute(sql10`delete from password_reset_tokens where user_id = ${userId}`);
    await tx.execute(sql10`delete from push_tokens where user_id = ${userId}`);
    await tx.execute(sql10`update users set referred_by = null where referred_by = ${userId}`);
    await tx.execute(sql10`delete from users where id = ${userId}`);
    removedTrips.push(...trips2);
    return { trips: trips2.length, listings: vehicles2.length };
  });
  const root = path3.resolve(process.cwd(), "uploads", "inspections");
  for (const id of removedTrips) {
    const dir = path3.resolve(root, id);
    if (path3.dirname(dir) !== root) continue;
    fs3.promises.rm(dir, { recursive: true, force: true }).catch(() => {
    });
  }
  return result;
}

// server/routes.ts
import { createRemoteJWKSet, jwtVerify } from "jose";

// server/admin.ts
import * as crypto5 from "node:crypto";
import * as fs4 from "node:fs";
import * as path4 from "node:path";
import { z as z3 } from "zod";
import { and as and8, desc as desc4, eq as eq11, ilike as ilike2, inArray as inArray5, or as or3, sql as sql11 } from "drizzle-orm";
init_db();
init_schema();
var DOCUMENT_TYPES = {
  drivers_license: "Driver's license",
  insurance_card: "Insurance card",
  proof_of_identity: "Proof of identity",
  vehicle_registration: "Vehicle registration",
  proof_of_ownership: "Proof of ownership"
};
var DOC_MIME = {
  "application/pdf": { ext: "pdf", magic: Buffer.from("%PDF") },
  "image/jpeg": { ext: "jpg", magic: Buffer.from([255, 216, 255]) },
  "image/png": { ext: "png", magic: Buffer.from([137, 80, 78, 71]) },
  "image/webp": { ext: "webp", magic: Buffer.from([82, 73, 70, 70]) }
};
var MAX_DOC_BYTES = 10 * 1024 * 1024;
var DOCS_DIR = path4.resolve(process.cwd(), "uploads", "documents");
async function storeDocumentFile(base64, mimeType) {
  const spec = DOC_MIME[mimeType];
  if (!spec) return { error: "Documents must be a PDF, JPG, PNG or WEBP file" };
  const buffer = Buffer.from(base64, "base64");
  if (buffer.length === 0) return { error: "The file is empty" };
  if (buffer.length > MAX_DOC_BYTES) return { error: "Documents must be under 10 MB" };
  if (!buffer.subarray(0, spec.magic.length).equals(spec.magic)) {
    return { error: "File content does not match its type" };
  }
  fs4.mkdirSync(DOCS_DIR, { recursive: true });
  const name = `doc_${Date.now()}_${crypto5.randomBytes(8).toString("hex")}.${spec.ext}`;
  await fs4.promises.writeFile(path4.join(DOCS_DIR, name), buffer);
  return { url: `/uploads/documents/${name}` };
}
function removeDocumentFile(url) {
  if (!url?.startsWith("/uploads/documents/")) return;
  const file = path4.join(DOCS_DIR, path4.basename(url));
  fs4.promises.unlink(file).catch(() => {
  });
}
function actor2(req) {
  return { id: req.user.id, email: req.user.email };
}
function zodMessage3(err) {
  const first = err.issues[0];
  const field = first?.path.join(".") || "input";
  return `${field}: ${first?.message ?? "invalid value"}`;
}
function isFkViolation(error) {
  const code = error?.code ?? error?.cause?.code;
  return code === "23503";
}
async function notify2(userId, type, title, body, link) {
  await notify(userId, { type, title, body, link, email: true });
}
async function ensureOwnerProfile(userId) {
  const existing = await storage.getOwnerProfile(userId);
  if (existing) return existing;
  const profile = await storage.createOwnerProfile({ userId, verificationStatus: "verified" });
  await storage.updateUser(userId, { isOwner: true });
  return profile;
}
var VEHICLE_TYPES = ["sedan", "suv", "sports", "luxury", "van", "truck", "electric", "compact", "convertible", "coupe", "minivan"];
var FUEL_TYPES = ["gas", "electric", "hybrid", "diesel"];
var TRANSMISSIONS = ["automatic", "manual"];
var thisYear = (/* @__PURE__ */ new Date()).getFullYear();
var optionalCoord = z3.union([z3.coerce.number(), z3.literal(""), z3.null()]).optional().transform((v) => v === "" || v == null ? null : String(v));
var vehicleFields = {
  name: z3.string().trim().max(120).optional(),
  brand: z3.string().trim().min(1, "is required").max(60),
  model: z3.string().trim().min(1, "is required").max(60),
  year: z3.coerce.number().int().min(1980, "must be 1980 or later").max(thisYear + 1, `must be ${thisYear + 1} or earlier`),
  type: z3.string().trim().toLowerCase().pipe(z3.enum(VEHICLE_TYPES, { message: `must be one of ${VEHICLE_TYPES.join(", ")}` })),
  pricePerHour: z3.coerce.number().positive("must be greater than 0").max(1e4).transform((n) => n.toFixed(2)),
  pricePerDay: z3.coerce.number().positive("must be greater than 0").max(5e4).transform((n) => n.toFixed(2)),
  imageUrl: z3.string().trim().min(1, "is required \u2014 upload a photo").max(1e3),
  seats: z3.coerce.number().int().min(1).max(15),
  fuelType: z3.string().trim().toLowerCase().pipe(z3.enum(FUEL_TYPES, { message: `must be one of ${FUEL_TYPES.join(", ")}` })),
  transmission: z3.string().trim().toLowerCase().pipe(z3.enum(TRANSMISSIONS, { message: "must be automatic or manual" })),
  features: z3.array(z3.string().trim().min(1).max(40)).max(30).default([]),
  locationAddress: z3.string().trim().min(3, "is required").max(300),
  locationLat: optionalCoord,
  locationLng: optionalCoord,
  isAvailable: z3.boolean().optional()
};
var createVehicleSchema = z3.object({
  ...vehicleFields,
  ownerUserId: z3.string().optional().nullable(),
  publish: z3.boolean().default(true)
});
var updateVehicleSchema = z3.object(vehicleFields).partial();
var areaSchema = z3.object({
  city: z3.string().trim().min(2, "is required").max(80),
  state: z3.string().trim().min(2, "is required").max(60),
  stateCode: z3.string().trim().length(2, "must be a 2-letter code").transform((s) => s.toUpperCase()),
  isActive: z3.boolean().default(true),
  centerLat: optionalCoord,
  centerLng: optionalCoord,
  radiusMiles: z3.coerce.number().int().min(1).max(500).default(25),
  notes: z3.string().trim().max(500).optional().nullable()
});
function registerAdminRoutes(app2) {
  app2.get("/api/admin/overview", requireAdmin, async (_req, res) => {
    try {
      const soon = new Date(Date.now() + 30 * 24 * 60 * 60 * 1e3);
      const [[counts], recent] = await Promise.all([
        db.execute(sql11`
          SELECT
            (SELECT count(*) FROM vehicle_verifications WHERE status = 'pending')::int AS "pendingVerifications",
            (SELECT count(*) FROM user_documents WHERE verification_status = 'pending')::int AS "pendingDocuments",
            (SELECT count(*) FROM user_documents WHERE verification_status = 'approved'
               AND expiry_date IS NOT NULL AND expiry_date <= ${soon})::int AS "expiringDocuments",
            (SELECT count(*) FROM vehicles WHERE is_available = false)::int AS "hiddenVehicles",
            (SELECT count(*) FROM vehicles)::int AS "totalVehicles",
            (SELECT count(*) FROM service_areas WHERE is_active = true)::int AS "activeAreas",
            (SELECT count(*) FROM trips WHERE status IN ('pending','upcoming'))::int AS "openBookings",
            (SELECT count(*) FROM damage_claims WHERE status IN ('open','under_review'))::int AS "openClaims"
        `).then((r) => r.rows),
        db.select().from(auditLogs).orderBy(desc4(auditLogs.createdAt)).limit(8)
      ]);
      res.json({ ...counts, emailConfigured: emailConfigured(), recentActivity: recent });
    } catch (error) {
      console.error("overview failed:", error);
      res.status(500).json({ error: "Failed to load overview" });
    }
  });
  app2.get("/api/admin/vehicles", requireAdmin, async (_req, res) => {
    try {
      const [allVehicles, links, profiles, verifs, tripCounts] = await Promise.all([
        db.select().from(vehicles).orderBy(desc4(vehicles.createdAt)),
        db.select().from(ownerVehicles),
        db.select({ id: ownerProfiles.id, userId: ownerProfiles.userId, name: users.name, email: users.email }).from(ownerProfiles).innerJoin(users, eq11(users.id, ownerProfiles.userId)),
        db.select().from(vehicleVerifications).orderBy(desc4(vehicleVerifications.createdAt)),
        db.select({ vehicleId: trips.vehicleId, n: sql11`count(*)::int` }).from(trips).groupBy(trips.vehicleId)
      ]);
      const linkByVehicle = new Map(links.map((l) => [l.vehicleId, l]));
      const profileById = new Map(profiles.map((p) => [p.id, p]));
      const verifByVehicle = /* @__PURE__ */ new Map();
      for (const v of verifs) if (!verifByVehicle.has(v.vehicleId)) verifByVehicle.set(v.vehicleId, v);
      const tripsByVehicle = new Map(tripCounts.map((t) => [t.vehicleId, t.n]));
      res.json(allVehicles.map((v) => {
        const link = linkByVehicle.get(v.id);
        const owner = link ? profileById.get(link.ownerId) : void 0;
        const verification = verifByVehicle.get(v.id);
        return {
          ...v,
          ownerVehicleId: link?.id ?? null,
          listingStatus: link?.listingStatus ?? null,
          owner: owner ? { userId: owner.userId, name: owner.name, email: owner.email } : null,
          verificationStatus: verification?.status ?? null,
          tripCount: tripsByVehicle.get(v.id) ?? 0
        };
      }));
    } catch (error) {
      console.error("list vehicles failed:", error);
      res.status(500).json({ error: "Failed to fetch vehicles" });
    }
  });
  app2.post("/api/admin/vehicles", requireAdmin, async (req, res) => {
    const parsed = createVehicleSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: zodMessage3(parsed.error) });
    const { ownerUserId, publish, isAvailable: _ignored, ...data } = parsed.data;
    try {
      let ownerProfileId = null;
      if (ownerUserId) {
        const owner = await storage.getUser(ownerUserId);
        if (!owner) return res.status(400).json({ error: "The selected host no longer exists" });
        ownerProfileId = (await ensureOwnerProfile(ownerUserId)).id;
      }
      const vehicle = await storage.createVehicle({
        ...data,
        name: data.name || `${data.brand} ${data.model}`,
        isAvailable: publish
      });
      if (ownerProfileId) {
        await storage.createOwnerVehicle({ ownerId: ownerProfileId, vehicleId: vehicle.id, listingStatus: publish ? "active" : "paused" });
        await storage.createVerification({
          vehicleId: vehicle.id,
          ownerId: ownerProfileId,
          status: "approved",
          reviewerId: req.user.id,
          reviewNotes: "Added and approved by an admin",
          decidedAt: /* @__PURE__ */ new Date()
        });
      }
      await audit(actor2(req), "vehicle.created", `Added ${vehicle.name} (${vehicle.year})${publish ? " and published it" : " as hidden"}`, { type: "vehicle", id: vehicle.id });
      res.status(201).json(vehicle);
    } catch (error) {
      console.error("create vehicle failed:", error);
      res.status(500).json({ error: "Failed to create vehicle" });
    }
  });
  app2.patch("/api/admin/vehicles/:id", requireAdmin, async (req, res) => {
    const parsed = updateVehicleSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: zodMessage3(parsed.error) });
    try {
      const vehicle = await storage.updateVehicle(req.params.id, { ...parsed.data, updatedAt: /* @__PURE__ */ new Date() });
      if (!vehicle) return res.status(404).json({ error: "Vehicle not found" });
      if (parsed.data.isAvailable !== void 0) {
        await db.update(ownerVehicles).set({ listingStatus: parsed.data.isAvailable ? "active" : "paused", updatedAt: /* @__PURE__ */ new Date() }).where(eq11(ownerVehicles.vehicleId, vehicle.id));
      }
      const changed = Object.keys(parsed.data);
      const detail = changed.length === 1 && changed[0] === "isAvailable" ? `${parsed.data.isAvailable ? "Published" : "Hid"} ${vehicle.name}` : `Edited ${vehicle.name}: ${changed.join(", ")}`;
      await audit(actor2(req), "vehicle.updated", detail, { type: "vehicle", id: vehicle.id });
      res.json(vehicle);
    } catch (error) {
      console.error("update vehicle failed:", error);
      res.status(500).json({ error: "Failed to update vehicle" });
    }
  });
  app2.post("/api/admin/vehicles/bulk", requireAdmin, async (req, res) => {
    const { ids, action } = req.body ?? {};
    if (!Array.isArray(ids) || ids.length === 0 || !["publish", "hide"].includes(action)) {
      return res.status(400).json({ error: "Send ids (non-empty) and action: publish or hide" });
    }
    try {
      const publish = action === "publish";
      await db.update(vehicles).set({ isAvailable: publish, updatedAt: /* @__PURE__ */ new Date() }).where(inArray5(vehicles.id, ids));
      await db.update(ownerVehicles).set({ listingStatus: publish ? "active" : "paused", updatedAt: /* @__PURE__ */ new Date() }).where(inArray5(ownerVehicles.vehicleId, ids));
      await audit(actor2(req), "vehicle.bulk_updated", `${publish ? "Published" : "Hid"} ${ids.length} vehicle(s)`, { type: "vehicle" }, { ids });
      res.json({ updated: ids.length });
    } catch (error) {
      console.error("bulk vehicle update failed:", error);
      res.status(500).json({ error: "Failed to update vehicles" });
    }
  });
  app2.delete("/api/admin/vehicles/:id", requireAdmin, async (req, res) => {
    try {
      const vehicle = await storage.getVehicle(req.params.id);
      if (!vehicle) return res.status(404).json({ error: "Vehicle not found" });
      const [{ n }] = await db.select({ n: sql11`count(*)::int` }).from(trips).where(eq11(trips.vehicleId, vehicle.id));
      if (n > 0) {
        return res.status(409).json({
          error: `${vehicle.name} has ${n} trip(s) on record, so it can't be deleted. Hide it instead to remove it from the marketplace.`
        });
      }
      await db.transaction(async (tx) => {
        await tx.delete(favorites).where(eq11(favorites.vehicleId, vehicle.id));
        await tx.delete(reviews).where(eq11(reviews.vehicleId, vehicle.id));
        await tx.delete(availabilitySlots).where(eq11(availabilitySlots.vehicleId, vehicle.id));
        await tx.delete(vehicleVerifications).where(eq11(vehicleVerifications.vehicleId, vehicle.id));
        await tx.delete(ownerVehicles).where(eq11(ownerVehicles.vehicleId, vehicle.id));
        await tx.update(conversations).set({ vehicleId: null }).where(eq11(conversations.vehicleId, vehicle.id));
        await tx.delete(vehicles).where(eq11(vehicles.id, vehicle.id));
      });
      await audit(actor2(req), "vehicle.deleted", `Deleted ${vehicle.name} (${vehicle.year})`, { type: "vehicle", id: vehicle.id });
      res.json({ success: true });
    } catch (error) {
      console.error("delete vehicle failed:", error);
      if (isFkViolation(error)) return res.status(409).json({ error: "This vehicle is still referenced by other records. Hide it instead." });
      res.status(500).json({ error: "Failed to delete vehicle" });
    }
  });
  app2.get("/api/admin/verifications", requireAdmin, async (req, res) => {
    try {
      const status = typeof req.query.status === "string" ? req.query.status : "";
      const rows2 = await db.select().from(vehicleVerifications).where(status && status !== "all" ? eq11(vehicleVerifications.status, status) : void 0).orderBy(desc4(vehicleVerifications.submittedAt));
      const vehicleIds = [...new Set(rows2.map((r) => r.vehicleId))];
      const ownerIds = [...new Set(rows2.map((r) => r.ownerId))];
      const [vehicleRows, profileRows] = await Promise.all([
        vehicleIds.length ? db.select().from(vehicles).where(inArray5(vehicles.id, vehicleIds)) : [],
        ownerIds.length ? db.select().from(ownerProfiles).where(inArray5(ownerProfiles.id, ownerIds)) : []
      ]);
      const userIds = [.../* @__PURE__ */ new Set([...profileRows.map((p) => p.userId), ...rows2.map((r) => r.reviewerId).filter(Boolean)])];
      const [userRows, docRows] = await Promise.all([
        userIds.length ? db.select({ id: users.id, name: users.name, email: users.email, phone: users.phone, createdAt: users.createdAt }).from(users).where(inArray5(users.id, userIds)) : [],
        userIds.length ? db.select({
          id: userDocuments.id,
          userId: userDocuments.userId,
          documentType: userDocuments.documentType,
          verificationStatus: userDocuments.verificationStatus,
          expiryDate: userDocuments.expiryDate
        }).from(userDocuments).where(inArray5(userDocuments.userId, userIds)) : []
      ]);
      const vehicleById = new Map(vehicleRows.map((v) => [v.id, v]));
      const profileById = new Map(profileRows.map((p) => [p.id, p]));
      const userById = new Map(userRows.map((u) => [u.id, u]));
      res.json(rows2.map((r) => {
        const profile = profileById.get(r.ownerId);
        const owner = profile ? userById.get(profile.userId) : void 0;
        const reviewer = r.reviewerId ? userById.get(r.reviewerId) : void 0;
        return {
          ...r,
          vehicle: vehicleById.get(r.vehicleId) ?? null,
          owner: owner ? { ...owner, documents: docRows.filter((d) => d.userId === owner.id) } : null,
          ownerName: owner?.name ?? "Unknown host",
          ownerEmail: owner?.email ?? "",
          reviewerName: reviewer?.name ?? null
        };
      }));
    } catch (error) {
      console.error("list verifications failed:", error);
      res.status(500).json({ error: "Failed to fetch verifications" });
    }
  });
  app2.patch("/api/admin/verifications/:id/decision", requireAdmin, async (req, res) => {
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
        reviewerId: status === "pending" ? null : req.user.id,
        reviewNotes: reviewNotes?.trim() || null,
        rejectionReason: status === "rejected" ? String(rejectionReason).trim() : null,
        decidedAt: status === "pending" ? null : /* @__PURE__ */ new Date()
      });
      const listingStatus = status === "approved" ? "active" : status === "rejected" ? "rejected" : "pending";
      await storage.updateVehicle(existing.vehicleId, { isAvailable: status === "approved" });
      await db.update(ownerVehicles).set({ listingStatus, updatedAt: /* @__PURE__ */ new Date() }).where(and8(eq11(ownerVehicles.vehicleId, existing.vehicleId), eq11(ownerVehicles.ownerId, existing.ownerId)));
      const vehicle = await storage.getVehicle(existing.vehicleId);
      const [profile] = await db.select().from(ownerProfiles).where(eq11(ownerProfiles.id, existing.ownerId));
      const owner = profile ? await storage.getUser(profile.userId) : void 0;
      const vehicleName = vehicle?.name ?? "your vehicle";
      if (owner && status !== "pending") {
        if (status === "approved") {
          await notify2(owner.id, "listing_approved", "Listing approved", `${vehicleName} is approved and live on Rush.`, "/host/dashboard");
          sendVehicleVerificationApprovedEmail(owner.email, owner.name, vehicleName).catch((e) => console.error("approval email failed:", e));
        } else {
          await notify2(owner.id, "listing_rejected", "Listing needs changes", `${vehicleName} wasn't approved: ${rejectionReason}`, "/host/dashboard");
          sendVehicleVerificationRejectedEmail(owner.email, owner.name, vehicleName, rejectionReason).catch((e) => console.error("rejection email failed:", e));
        }
      }
      const verb = status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Reopened";
      await audit(actor2(req), `verification.${status}`, `${verb} listing for ${vehicleName}${owner ? ` (host ${owner.email})` : ""}${status === "rejected" ? `: ${rejectionReason}` : ""}`, { type: "vehicle", id: existing.vehicleId });
      res.json(verification);
    } catch (error) {
      console.error("verification decision failed:", error);
      res.status(500).json({ error: "Failed to update verification" });
    }
  });
  app2.get("/api/admin/user-documents", requireAdmin, async (req, res) => {
    try {
      const status = typeof req.query.status === "string" ? req.query.status : "";
      const type = typeof req.query.type === "string" ? req.query.type : "";
      const userId = typeof req.query.userId === "string" ? req.query.userId : "";
      const conds = [];
      if (status && status !== "all") {
        if (status === "expiring") {
          conds.push(eq11(userDocuments.verificationStatus, "approved"));
          conds.push(sql11`${userDocuments.expiryDate} IS NOT NULL AND ${userDocuments.expiryDate} <= ${new Date(Date.now() + 30 * 864e5)}`);
        } else conds.push(eq11(userDocuments.verificationStatus, status));
      }
      if (type) conds.push(eq11(userDocuments.documentType, type));
      if (userId) conds.push(eq11(userDocuments.userId, userId));
      const rows2 = await db.select({
        id: userDocuments.id,
        userId: userDocuments.userId,
        documentType: userDocuments.documentType,
        documentUrl: userDocuments.documentUrl,
        fileName: userDocuments.fileName,
        mimeType: userDocuments.mimeType,
        verificationStatus: userDocuments.verificationStatus,
        reviewerId: userDocuments.reviewerId,
        reviewNotes: userDocuments.reviewNotes,
        expiryDate: userDocuments.expiryDate,
        submittedAt: userDocuments.submittedAt,
        reviewedAt: userDocuments.reviewedAt,
        createdAt: userDocuments.createdAt,
        userName: users.name,
        userEmail: users.email
      }).from(userDocuments).innerJoin(users, eq11(users.id, userDocuments.userId)).where(conds.length ? and8(...conds) : void 0).orderBy(desc4(userDocuments.submittedAt));
      const reviewerIds = [...new Set(rows2.map((r) => r.reviewerId).filter(Boolean))];
      const reviewers = reviewerIds.length ? await db.select({ id: users.id, name: users.name }).from(users).where(inArray5(users.id, reviewerIds)) : [];
      const reviewerById = new Map(reviewers.map((r) => [r.id, r.name]));
      const now = Date.now();
      res.json(rows2.map((r) => ({
        ...r,
        hasFile: Boolean(r.documentUrl),
        documentUrl: void 0,
        reviewerName: r.reviewerId ? reviewerById.get(r.reviewerId) ?? null : null,
        isExpired: r.expiryDate ? new Date(r.expiryDate).getTime() < now : false
      })));
    } catch (error) {
      console.error("list documents failed:", error);
      res.status(500).json({ error: "Failed to fetch documents" });
    }
  });
  app2.post("/api/admin/user-documents", requireAdmin, async (req, res) => {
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
        userId,
        documentType,
        documentUrl: stored.url,
        documentData: null,
        fileName: String(fileName || "document").slice(0, 200),
        mimeType,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        verificationStatus: approved ? "approved" : "pending",
        reviewerId: approved ? req.user.id : null,
        reviewedAt: approved ? /* @__PURE__ */ new Date() : null,
        reviewNotes: notes?.trim() || "Uploaded by an admin",
        submittedAt: /* @__PURE__ */ new Date()
      });
      await audit(actor2(req), "document.uploaded", `Uploaded ${DOCUMENT_TYPES[documentType]} for ${user.email}${approved ? " (approved)" : ""}`, { type: "document", id: doc.id });
      res.status(201).json(doc);
    } catch (error) {
      console.error("admin document upload failed:", error);
      res.status(500).json({ error: "Failed to upload document" });
    }
  });
  app2.patch("/api/admin/user-documents/:id", requireAdmin, async (req, res) => {
    const { verificationStatus, reviewNotes, expiryDate } = req.body ?? {};
    if (verificationStatus !== void 0 && !["approved", "rejected", "pending"].includes(verificationStatus)) {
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
      const updates = {};
      if (verificationStatus !== void 0) {
        updates.verificationStatus = verificationStatus;
        updates.reviewerId = verificationStatus === "pending" ? null : req.user.id;
        updates.reviewedAt = verificationStatus === "pending" ? null : /* @__PURE__ */ new Date();
      }
      if (reviewNotes !== void 0) updates.reviewNotes = String(reviewNotes).trim() || null;
      if (expiryDate !== void 0) updates.expiryDate = expiryDate ? new Date(expiryDate) : null;
      const doc = await storage.updateUserDocument(req.params.id, updates);
      if (!doc) return res.status(404).json({ error: "Document not found" });
      const label = DOCUMENT_TYPES[doc.documentType] ?? doc.documentType.replace(/_/g, " ");
      if (verificationStatus === "approved" || verificationStatus === "rejected") {
        await notify2(
          doc.userId,
          `document_${verificationStatus}`,
          verificationStatus === "approved" ? "Document approved" : "Document rejected",
          verificationStatus === "approved" ? `Your ${label.toLowerCase()} was approved.` : `Your ${label.toLowerCase()} was rejected: ${reviewNotes}. Please upload a new copy.`,
          "/profile"
        );
      }
      const user = await storage.getUser(doc.userId);
      const what = verificationStatus ? `${verificationStatus === "pending" ? "Reopened" : verificationStatus === "approved" ? "Approved" : "Rejected"} ` : "Updated ";
      await audit(actor2(req), `document.${verificationStatus ?? "updated"}`, `${what}${label} for ${user?.email ?? doc.userId}`, { type: "document", id: doc.id });
      res.json(doc);
    } catch (error) {
      console.error("document review failed:", error);
      res.status(500).json({ error: "Failed to update document" });
    }
  });
  app2.delete("/api/admin/user-documents/:id", requireAdmin, async (req, res) => {
    try {
      const doc = await storage.getUserDocumentById(req.params.id);
      if (!doc) return res.status(404).json({ error: "Document not found" });
      await storage.deleteUserDocument(doc.id);
      removeDocumentFile(doc.documentUrl);
      const user = await storage.getUser(doc.userId);
      await audit(actor2(req), "document.deleted", `Deleted ${DOCUMENT_TYPES[doc.documentType] ?? doc.documentType} for ${user?.email ?? doc.userId}`, { type: "document", id: doc.id });
      res.json({ success: true });
    } catch (error) {
      console.error("delete document failed:", error);
      res.status(500).json({ error: "Failed to delete document" });
    }
  });
  app2.get("/api/documents/:id/file", requireAuth, async (req, res) => {
    try {
      const doc = await storage.getUserDocumentById(req.params.id);
      if (!doc) return res.status(404).json({ error: "Document not found" });
      if (doc.userId !== req.user.id && !await isActiveAdmin(req, "user-documents")) return res.status(403).json({ error: "Access denied" });
      if (!doc.documentUrl?.startsWith("/uploads/documents/")) return res.status(404).json({ error: "No file attached" });
      const file = path4.join(DOCS_DIR, path4.basename(doc.documentUrl));
      if (!fs4.existsSync(file)) return res.status(404).json({ error: "File is missing from storage" });
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("Content-Type", doc.mimeType || "application/octet-stream");
      res.setHeader("Content-Disposition", `inline; filename="${(doc.fileName || "document").replace(/[^\w.\- ]/g, "_")}"`);
      fs4.createReadStream(file).pipe(res);
    } catch (error) {
      console.error("document download failed:", error);
      res.status(500).json({ error: "Failed to load document" });
    }
  });
  app2.get("/api/service-areas", async (_req, res) => {
    try {
      res.json(await db.select().from(serviceAreas).where(eq11(serviceAreas.isActive, true)).orderBy(serviceAreas.stateCode, serviceAreas.city));
    } catch {
      res.status(500).json({ error: "Failed to fetch service areas" });
    }
  });
  app2.get("/api/admin/service-areas", requireAdmin, async (_req, res) => {
    try {
      const [areas, vehicleRows] = await Promise.all([
        db.select().from(serviceAreas).orderBy(serviceAreas.stateCode, serviceAreas.city),
        db.select({ address: vehicles.locationAddress, isAvailable: vehicles.isAvailable }).from(vehicles)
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
  app2.post("/api/admin/service-areas", requireAdmin, async (req, res) => {
    const parsed = areaSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: zodMessage3(parsed.error) });
    try {
      const dupe = await db.select({ city: serviceAreas.city }).from(serviceAreas).where(and8(ilike2(serviceAreas.city, parsed.data.city), eq11(serviceAreas.stateCode, parsed.data.stateCode)));
      if (dupe.length) return res.status(409).json({ error: `${dupe[0].city}, ${parsed.data.stateCode} is already a service area` });
      const [area] = await db.insert(serviceAreas).values(parsed.data).returning();
      await audit(actor2(req), "service_area.created", `Added service area ${area.city}, ${area.stateCode}${area.isActive ? "" : " (inactive)"}`, { type: "service_area", id: area.id });
      res.status(201).json(area);
    } catch (error) {
      console.error("create area failed:", error);
      res.status(500).json({ error: "Failed to create service area" });
    }
  });
  app2.patch("/api/admin/service-areas/:id", requireAdmin, async (req, res) => {
    const parsed = areaSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: zodMessage3(parsed.error) });
    try {
      const data = Object.fromEntries(Object.entries(parsed.data).filter(([k]) => k in (req.body ?? {})));
      const [area] = await db.update(serviceAreas).set({ ...data, updatedAt: /* @__PURE__ */ new Date() }).where(eq11(serviceAreas.id, req.params.id)).returning();
      if (!area) return res.status(404).json({ error: "Service area not found" });
      const detail = Object.keys(data).length === 1 && "isActive" in data ? `${area.isActive ? "Activated" : "Paused"} ${area.city}, ${area.stateCode}` : `Edited ${area.city}, ${area.stateCode}`;
      await audit(actor2(req), "service_area.updated", detail, { type: "service_area", id: area.id });
      res.json(area);
    } catch (error) {
      console.error("update area failed:", error);
      res.status(500).json({ error: "Failed to update service area" });
    }
  });
  app2.delete("/api/admin/service-areas/:id", requireAdmin, async (req, res) => {
    try {
      const [area] = await db.delete(serviceAreas).where(eq11(serviceAreas.id, req.params.id)).returning();
      if (!area) return res.status(404).json({ error: "Service area not found" });
      await audit(actor2(req), "service_area.deleted", `Removed service area ${area.city}, ${area.stateCode}`, { type: "service_area", id: area.id });
      res.json({ success: true });
    } catch (error) {
      console.error("delete area failed:", error);
      res.status(500).json({ error: "Failed to delete service area" });
    }
  });
  app2.get("/api/admin/config", requireAdmin, (_req, res) => {
    res.json(publicSettings());
  });
  app2.put("/api/admin/config", requireAdmin, async (req, res) => {
    const body = { ...req.body ?? {} };
    for (const k of SECRET_SETTINGS) if (body[k] === "" || body[k] == null) delete body[k];
    const result = validateSettings(body);
    if ("error" in result) return res.status(400).json({ error: result.error });
    const before = getSettings();
    const changed = Object.keys(result.values).filter((k) => before[k] !== result.values[k]);
    if (changed.length === 0) return res.json(publicSettings());
    try {
      const saved = await saveSettings(result.values, req.user.id);
      const shown = changed.map((k) => SECRET_SETTINGS.includes(k) ? `${k} (changed)` : `${k}: ${before[k]} \u2192 ${saved[k]}`);
      await audit(actor2(req), "config.updated", `Updated settings \u2014 ${shown.join("; ")}`, { type: "config" });
      res.json(publicSettings(saved));
    } catch (error) {
      console.error("save settings failed:", error);
      res.status(500).json({ error: "Failed to save settings" });
    }
  });
  app2.post("/api/admin/config/test-email", requireAdmin, async (req, res) => {
    try {
      await sendTestEmail(req.user.email);
      res.json({ success: true, sentTo: req.user.email });
    } catch (error) {
      res.status(400).json({ error: error?.message || "Sending failed" });
    }
  });
  app2.get("/api/admin/audit-log", requireAdmin, async (req, res) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      const entity = typeof req.query.entity === "string" ? req.query.entity : "";
      const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 500);
      const offset = Math.max(Number(req.query.offset) || 0, 0);
      const conds = [];
      if (q) conds.push(or3(ilike2(auditLogs.detail, `%${q}%`), ilike2(auditLogs.actorEmail, `%${q}%`), ilike2(auditLogs.action, `%${q}%`)));
      if (entity) conds.push(eq11(auditLogs.entityType, entity));
      const where = conds.length ? and8(...conds) : void 0;
      const [items, [{ total }]] = await Promise.all([
        db.select().from(auditLogs).where(where).orderBy(desc4(auditLogs.createdAt)).limit(limit).offset(offset),
        db.select({ total: sql11`count(*)::int` }).from(auditLogs).where(where)
      ]);
      res.json({ items, total });
    } catch (error) {
      console.error("audit log failed:", error);
      res.status(500).json({ error: "Failed to fetch audit log" });
    }
  });
}

// server/routes.ts
var APPLE_JWKS = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));
var MIN_PASSWORD_LENGTH = 8;
var MAX_MESSAGE_LENGTH = 2e3;
var ALLOWED_IMAGE_MAGIC = {
  jpg: Buffer.from([255, 216, 255]),
  png: Buffer.from([137, 80, 78, 71]),
  webp: Buffer.from([82, 73, 70, 70]),
  gif: Buffer.from([71, 73, 70, 56])
};
function validateImageMagicBytes(buffer, ext) {
  const magic = ALLOWED_IMAGE_MAGIC[ext];
  if (!magic) return false;
  return buffer.slice(0, magic.length).equals(magic);
}
var APP_BASE_URL = process.env.APP_BASE_URL || process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : "https://localhost:5000";
async function registerRoutes(app2) {
  registerSecurityRoutes(app2);
  registerAdminRoutes(app2);
  registerFeatureRoutes(app2);
  app2.get("/api/vehicles", async (req, res) => {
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
        radius
      } = req.query;
      if (fuelType || transmission || minPrice || maxPrice || type || minSeats || features || lat && lng) {
        const filters = {};
        if (fuelType) filters.fuelType = fuelType;
        if (transmission) filters.transmission = transmission;
        if (minPrice) filters.minPrice = parseFloat(minPrice);
        if (maxPrice) filters.maxPrice = parseFloat(maxPrice);
        if (type) filters.type = type;
        if (minSeats) filters.minSeats = parseInt(minSeats);
        if (features) filters.features = features.split(",");
        if (lat && lng) {
          filters.lat = parseFloat(lat);
          filters.lng = parseFloat(lng);
          filters.radius = radius ? parseFloat(radius) : 50;
        }
        const vehicles3 = await storage.getFilteredVehicles(filters);
        return res.json(vehicles3);
      }
      const vehicles2 = await storage.getAvailableVehicles();
      res.json(vehicles2);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch vehicles" });
    }
  });
  app2.get("/api/vehicles/:id", async (req, res) => {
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
  app2.get("/api/vehicles/:id/reviews", async (req, res) => {
    try {
      const reviews2 = await storage.getReviewsByVehicle(req.params.id);
      res.json(reviews2);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch reviews" });
    }
  });
  app2.get(
    "/api/vehicles/:id/availability",
    async (req, res) => {
      try {
        const { startDate, endDate } = req.query;
        if (!startDate || !endDate) {
          return res.status(400).json({ error: "Start and end dates are required" });
        }
        const slots = await storage.getAvailabilitySlots(
          req.params.id,
          new Date(startDate),
          new Date(endDate)
        );
        res.json(slots);
      } catch (error) {
        res.status(500).json({ error: "Failed to fetch availability" });
      }
    }
  );
  app2.post(
    "/api/vehicles/:id/availability/check",
    async (req, res) => {
      try {
        const { startDate, endDate } = req.body;
        if (!startDate || !endDate) {
          return res.status(400).json({ error: "Start and end dates are required" });
        }
        const isAvailable = await storage.checkAvailability(
          req.params.id,
          new Date(startDate),
          new Date(endDate)
        );
        res.json({ available: isAvailable });
      } catch (error) {
        res.status(500).json({ error: "Failed to check availability" });
      }
    }
  );
  app2.post("/api/trips/quote", async (req, res) => {
    try {
      const { vehicleId, startDate, endDate, includeInsurance, promoCode, useCredit } = req.body ?? {};
      if (!vehicleId || !startDate || !endDate) {
        return res.status(400).json({ error: "vehicleId, startDate, and endDate are required" });
      }
      const vehicle = await storage.getVehicle(vehicleId);
      if (!vehicle) return res.status(404).json({ error: "Vehicle not found" });
      let userId = null;
      const auth = req.headers.authorization;
      if (auth?.startsWith("Bearer ")) {
        try {
          userId = verifyToken(auth.slice(7)).id;
        } catch {
        }
      }
      const start = new Date(startDate);
      const end = new Date(endDate);
      const quote = await buildQuote({ vehicle, start, end, includeInsurance: !!includeInsurance, promoCode, userId, useCredit: !!useCredit });
      quote.available = vehicle.isAvailable !== false && await isVehicleFree(vehicleId, start, end);
      res.json({ ...quote, vehicle: { id: vehicle.id, name: vehicle.name, imageUrl: vehicle.imageUrl } });
    } catch (error) {
      if (error instanceof QuoteError) return res.status(error.status).json({ error: error.message });
      res.status(500).json({ error: "Failed to generate quote" });
    }
  });
  app2.post("/api/auth/register", async (req, res) => {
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
      if (typeof referralCode === "string" && referralCode.trim()) {
        const referrer = await findUserByReferralCode(referralCode);
        if (referrer && referrer.id !== user.id) {
          user = await storage.updateUser(user.id, { referredBy: referrer.id }) ?? user;
        }
      }
      res.status(201).json(loginResponse(user));
    } catch (error) {
      res.status(500).json({ error: "Failed to register user" });
    }
  });
  app2.post("/api/auth/login", async (req, res) => {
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
  app2.post("/api/auth/social", async (req, res) => {
    try {
      const { provider, token, name: clientName } = req.body;
      if (!provider || !token) {
        return res.status(400).json({ error: "Provider and token are required" });
      }
      if (!["apple", "google"].includes(provider)) {
        return res.status(400).json({ error: "Invalid provider" });
      }
      let verifiedEmail = null;
      let verifiedName = clientName || null;
      if (provider === "google") {
        const googleRes = await fetch(
          "https://www.googleapis.com/oauth2/v3/userinfo",
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );
        if (!googleRes.ok) {
          return res.status(401).json({ error: "Invalid Google token" });
        }
        const googleUser = await googleRes.json();
        if (!googleUser.sub || !googleUser.email) {
          return res.status(401).json({ error: "Invalid Google token claims" });
        }
        verifiedEmail = googleUser.email;
        verifiedName = verifiedName || googleUser.name || null;
      } else if (provider === "apple") {
        try {
          const { payload } = await jwtVerify(token, APPLE_JWKS, {
            issuer: "https://appleid.apple.com"
          });
          if (!payload.sub || !payload.email) {
            return res.status(401).json({ error: "Invalid Apple token claims" });
          }
          verifiedEmail = payload.email;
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
          crypto6.randomBytes(32).toString("hex"),
          12
        );
        user = await storage.createUser({
          email: verifiedEmail,
          name: verifiedName || verifiedEmail.split("@")[0],
          password: randomPassword
        });
      }
      res.json(loginResponse(user));
    } catch (error) {
      res.status(500).json({ error: "Social authentication failed" });
    }
  });
  app2.post("/api/auth/change-password", requireAuth, async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const userId = req.user.id;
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
  app2.post("/api/auth/forgot-password", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }
      const user = await storage.getUserByEmail(email);
      if (user) {
        const token = crypto6.randomBytes(32).toString("hex");
        const expiresAt = new Date(Date.now() + 60 * 60 * 1e3);
        await storage.createPasswordResetToken(user.id, token, expiresAt);
        const baseUrl = process.env.APP_BASE_URL || (process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : "");
        const resetLink = `${baseUrl}/reset-password?token=${token}`;
        await sendPasswordResetEmail(user.email, user.name, resetLink);
      }
      res.json({
        message: "If an account exists with that email, a password reset link has been sent."
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to process password reset request" });
    }
  });
  app2.post("/api/auth/reset-password", async (req, res) => {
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
  app2.get("/api/users/:id/trips", requireAuth, async (req, res) => {
    try {
      if (req.user.id !== req.params.id && !req.user.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const trips2 = await storage.getTripsByUser(req.params.id);
      res.json(trips2);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch trips" });
    }
  });
  app2.post("/api/trips", requireAuth, async (req, res) => {
    try {
      const { vehicleId, startDate, endDate, includeInsurance, promoCode, useCredit } = req.body ?? {};
      if (!vehicleId || !startDate || !endDate) {
        return res.status(400).json({ error: "vehicleId, startDate, and endDate are required" });
      }
      const userId = req.user.id;
      const vehicle = await storage.getVehicle(vehicleId);
      if (!vehicle || vehicle.isAvailable === false) return res.status(404).json({ error: "This car isn't available to book" });
      if (getSettings().requireDocumentsToBook) {
        const me = await storage.getUser(userId);
        const docs = await storage.getUserDocuments(userId);
        const hasLicense = me?.identityStatus === "verified" || docs.some(
          (d) => d.documentType === "drivers_license" && d.verificationStatus === "approved" && (!d.expiryDate || new Date(d.expiryDate).getTime() > Date.now())
        );
        if (!hasLicense) {
          return res.status(403).json({ error: "Verify your identity or upload your driver's license in your profile before booking.", code: "documents_required" });
        }
      }
      const start = new Date(startDate);
      const end = new Date(endDate);
      const quote = await buildQuote(
        { vehicle, start, end, includeInsurance: !!includeInsurance, promoCode, userId, useCredit: !!useCredit },
        { strictPromo: true }
      );
      if (!await isVehicleFree(vehicleId, start, end)) {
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
        pickupLocation: vehicle.locationAddress
      });
      if (Number(quote.creditApplied) > 0) {
        await db.insert(userCredits).values({ userId, amount: (-Number(quote.creditApplied)).toFixed(2), reason: "trip_payment", tripId: trip.id });
      }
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
  app2.patch("/api/trips/:id", requireAuth, async (req, res) => {
    try {
      const trip = await storage.getTrip(req.params.id);
      if (!trip) return res.status(404).json({ error: "Trip not found" });
      const role = await tripRole(trip, req.user);
      if (!role) return res.status(403).json({ error: "Access denied" });
      const next = String(req.body?.status ?? "");
      if (!next) return res.status(400).json({ error: "status is required" });
      const updated = await changeTripStatus(trip, next, role, { id: req.user.id, email: req.user.email });
      res.json(updated);
    } catch (error) {
      if (error instanceof TripChangeError) return res.status(error.status).json({ error: error.message });
      console.error("Update trip failed:", error);
      res.status(500).json({ error: "Failed to update trip" });
    }
  });
  app2.get("/api/trips", requireAuth, async (req, res) => {
    try {
      const trips2 = await storage.getTripsByUser(req.user.id);
      const enriched = await Promise.all(
        trips2.map(async (t) => ({ ...t, vehicle: await storage.getVehicle(t.vehicleId) || null }))
      );
      enriched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      res.json(enriched);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch trips" });
    }
  });
  app2.get("/api/owner/:ownerId/bookings", requireAuth, async (req, res) => {
    try {
      const me = await storage.getOwnerProfile(req.user.id);
      if (me?.id !== req.params.ownerId && !req.user.isAdmin) {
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
            vehicle: await storage.getVehicle(t.vehicleId) || null,
            renterName: renter?.name || "Renter",
            hostPayout: hostPayoutFor(t).toFixed(2)
          };
        })
      );
      enriched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      res.json(enriched);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch bookings" });
    }
  });
  app2.patch("/api/users/:id", requireAuth, async (req, res) => {
    try {
      if (req.params.id !== req.user.id && !req.user.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const updates = {};
      for (const k of ["name", "phone", "avatarIndex", "avatarUrl"]) {
        if (k in req.body) updates[k] = req.body[k];
      }
      const updated = await storage.updateUser(req.params.id, updates);
      if (!updated) return res.status(404).json({ error: "User not found" });
      const { password, ...safe } = updated;
      res.json(safe);
    } catch (error) {
      res.status(500).json({ error: "Failed to update profile" });
    }
  });
  app2.get("/api/users/:id/favorites", requireAuth, async (req, res) => {
    try {
      if (req.user.id !== req.params.id && !req.user.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const favorites2 = await storage.getFavoritesByUser(req.params.id);
      res.json(favorites2);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch favorites" });
    }
  });
  app2.post("/api/favorites", requireAuth, async (req, res) => {
    try {
      const { userId, vehicleId } = req.body;
      if (userId !== req.user.id && !req.user.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const favorite = await storage.addFavorite({ userId, vehicleId });
      res.status(201).json(favorite);
    } catch (error) {
      res.status(500).json({ error: "Failed to add favorite" });
    }
  });
  app2.delete(
    "/api/favorites/:userId/:vehicleId",
    requireAuth,
    async (req, res) => {
      try {
        if (req.params.userId !== req.user.id && !req.user.isAdmin) {
          return res.status(403).json({ error: "Access denied" });
        }
        await storage.removeFavorite(req.params.userId, req.params.vehicleId);
        res.status(204).send();
      } catch (error) {
        res.status(500).json({ error: "Failed to remove favorite" });
      }
    }
  );
  app2.get("/api/users/:id/reviews", requireAuth, async (req, res) => {
    try {
      if (req.user.id !== req.params.id && !req.user.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const reviews2 = await storage.getReviewsByUser(req.params.id);
      res.json(reviews2);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch reviews" });
    }
  });
  app2.post("/api/reviews", requireAuth, async (req, res) => {
    try {
      const reviewData = insertReviewSchema.parse(req.body);
      if (reviewData.userId !== req.user.id && !req.user.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const review = await storage.createReview(reviewData);
      res.status(201).json(review);
    } catch (error) {
      res.status(500).json({ error: "Failed to create review" });
    }
  });
  app2.get(
    "/api/user/:userId/documents",
    requireAuth,
    async (req, res) => {
      try {
        if (req.params.userId !== req.user.id && !req.user.isAdmin) {
          return res.status(403).json({ error: "Access denied" });
        }
        const docs = await storage.getUserDocuments(req.params.userId);
        res.json(docs);
      } catch (error) {
        res.status(500).json({ error: "Failed to fetch user documents" });
      }
    }
  );
  app2.post("/api/user/documents", requireAuth, async (req, res) => {
    try {
      const {
        userId,
        documentType,
        documentData,
        fileName,
        mimeType,
        expiryDate
      } = req.body;
      if (!userId || !documentType) {
        return res.status(400).json({ error: "Missing required fields: userId, documentType" });
      }
      if (userId !== req.user.id && !req.user.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      if (!DOCUMENT_TYPES[documentType]) {
        return res.status(400).json({
          error: `Invalid documentType. Must be one of: ${Object.keys(DOCUMENT_TYPES).join(", ")}`
        });
      }
      let documentUrl = null;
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
        submittedAt: /* @__PURE__ */ new Date()
      });
      await notifyAdmins("operations", {
        type: "document_submitted",
        title: "New document to review",
        body: `A ${String(documentType).replace(/_/g, " ")} was uploaded.`,
        link: "/admin/documents"
      });
      res.status(201).json(doc);
    } catch (error) {
      res.status(500).json({ error: "Failed to upload document" });
    }
  });
  app2.delete("/api/user/documents/:id", requireAuth, async (req, res) => {
    try {
      const doc = await storage.getUserDocumentById(req.params.id);
      if (!doc) {
        return res.status(404).json({ error: "Document not found" });
      }
      if (doc.userId !== req.user.id && !req.user.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      await storage.deleteUserDocument(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete document" });
    }
  });
  app2.get("/api/notifications", requireAuth, async (req, res) => {
    try {
      const items = await storage.getNotifications(req.user.id);
      res.json(items);
    } catch {
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });
  app2.get("/api/notifications/unread-count", requireAuth, async (req, res) => {
    try {
      const count2 = await storage.getUnreadNotificationCount(req.user.id);
      res.json({ count: count2 });
    } catch {
      res.status(500).json({ error: "Failed to fetch count" });
    }
  });
  app2.patch("/api/notifications/read-all", requireAuth, async (req, res) => {
    try {
      await storage.markAllNotificationsRead(req.user.id);
      res.json({ success: true });
    } catch {
      res.status(500).json({ error: "Failed to mark read" });
    }
  });
  app2.patch("/api/notifications/:id/read", requireAuth, async (req, res) => {
    try {
      await storage.markNotificationRead(req.params.id, req.user.id);
      res.json({ success: true });
    } catch {
      res.status(500).json({ error: "Failed to mark read" });
    }
  });
  app2.post(
    "/api/notifications/register",
    requireAuth,
    async (req, res) => {
      try {
        const tokenData = insertPushTokenSchema.parse(req.body);
        const token = await storage.registerPushToken(tokenData);
        res.status(201).json(token);
      } catch (error) {
        res.status(500).json({ error: "Failed to register push token" });
      }
    }
  );
  app2.post(
    "/api/notifications/deactivate",
    requireAuth,
    async (req, res) => {
      try {
        const { token } = req.body;
        await storage.deactivatePushToken(token);
        res.status(204).send();
      } catch (error) {
        res.status(500).json({ error: "Failed to deactivate token" });
      }
    }
  );
  app2.get("/api/owner/profile", requireAuth, async (req, res) => {
    try {
      const userId = req.query.userId || req.user.id;
      if (userId !== req.user.id && !req.user.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const profile = await storage.getOwnerProfile(userId);
      res.json(profile || null);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch owner profile" });
    }
  });
  app2.post("/api/owner/profile", requireAuth, async (req, res) => {
    try {
      const { userId, bio } = req.body;
      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }
      if (userId !== req.user.id && !req.user.isAdmin) {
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
  async function callerOwnerProfile(req) {
    return await storage.getOwnerProfile(req.user.id) || null;
  }
  async function loadOwnedListing(req, res, ownerVehicleId) {
    const { db: db2 } = await Promise.resolve().then(() => (init_db(), db_exports));
    const { ownerVehicles: ownerVehicles2 } = await Promise.resolve().then(() => (init_schema(), schema_exports));
    const { eq: eq13 } = await import("drizzle-orm");
    const [listing] = await db2.select().from(ownerVehicles2).where(eq13(ownerVehicles2.id, ownerVehicleId));
    if (!listing) {
      res.status(404).json({ error: "Listing not found" });
      return null;
    }
    if (!req.user.isAdmin) {
      const profile = await callerOwnerProfile(req);
      if (!profile || profile.id !== listing.ownerId) {
        res.status(403).json({ error: "Access denied" });
        return null;
      }
    }
    return listing;
  }
  async function latestVerification(vehicleId, ownerId) {
    const all = await storage.getAllVerifications();
    return all.find((v) => v.vehicleId === vehicleId && v.ownerId === ownerId) || null;
  }
  app2.patch("/api/owner/profile/:id", requireAuth, async (req, res) => {
    try {
      const mine = await callerOwnerProfile(req);
      if (!req.user.isAdmin && mine?.id !== req.params.id) {
        return res.status(403).json({ error: "Access denied" });
      }
      const { bio, payoutMethod } = req.body ?? {};
      const updates = {};
      if (bio !== void 0) updates.bio = bio;
      if (payoutMethod !== void 0) updates.payoutMethod = payoutMethod;
      const profile = await storage.updateOwnerProfile(req.params.id, updates);
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }
      res.json(profile);
    } catch (error) {
      res.status(500).json({ error: "Failed to update owner profile" });
    }
  });
  app2.get(
    "/api/owner/:ownerId/vehicles",
    requireAuth,
    async (req, res) => {
      try {
        if (!req.user.isAdmin) {
          const mine = await callerOwnerProfile(req);
          if (mine?.id !== req.params.ownerId) return res.status(403).json({ error: "Access denied" });
        }
        const [ownerVehicles2, verifications] = await Promise.all([
          storage.getOwnerVehicles(req.params.ownerId),
          storage.getAllVerifications()
        ]);
        const enriched = await Promise.all(
          ownerVehicles2.map(async (ov) => {
            const vehicle = await storage.getVehicle(ov.vehicleId);
            const verification = verifications.find(
              (v) => v.vehicleId === ov.vehicleId && v.ownerId === ov.ownerId
            );
            return {
              ...ov,
              vehicle: vehicle || null,
              verificationStatus: verification?.status || null,
              verificationNotes: verification?.rejectionReason || verification?.reviewNotes || null
            };
          })
        );
        res.json(enriched);
      } catch (error) {
        res.status(500).json({ error: "Failed to fetch owner vehicles" });
      }
    }
  );
  app2.post("/api/upload/avatar", requireAuth, async (req, res) => {
    try {
      const { data, mimeType } = req.body;
      if (!data) return res.status(400).json({ error: "No image data provided" });
      const extMap = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
      const ext = extMap[mimeType] || "jpg";
      const buffer = Buffer.from(data, "base64");
      if (buffer.length > 5 * 1024 * 1024) return res.status(400).json({ error: "Image must be under 5 MB" });
      const safeName = `avatar_${req.user.id}_${Date.now()}.${ext}`;
      const avatarsDir = path5.resolve(process.cwd(), "uploads", "avatars");
      fs5.mkdirSync(avatarsDir, { recursive: true });
      await fs5.promises.writeFile(path5.join(avatarsDir, safeName), buffer);
      const avatarUrl = `/uploads/avatars/${safeName}`;
      await storage.updateUser(req.user.id, { avatarUrl });
      res.json({ url: avatarUrl });
    } catch (error) {
      res.status(500).json({ error: "Failed to upload avatar" });
    }
  });
  app2.post("/api/upload/vehicle-image", requireAuth, async (req, res) => {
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
      const extMap = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp" };
      const ext = extMap[mimeType];
      if (!validateImageMagicBytes(buffer, ext)) {
        return res.status(400).json({ error: "File content does not match declared type" });
      }
      const uploadsDir = path5.resolve(process.cwd(), "uploads", "vehicles");
      fs5.mkdirSync(uploadsDir, { recursive: true });
      const safeName = `${Date.now()}-${crypto6.randomBytes(8).toString("hex")}.${ext}`;
      const filePath = path5.join(uploadsDir, safeName);
      await fs5.promises.writeFile(filePath, buffer);
      res.json({ url: `/uploads/vehicles/${safeName}` });
    } catch (error) {
      res.status(500).json({ error: "Failed to upload image" });
    }
  });
  app2.post("/api/owner/vehicles", requireAuth, async (req, res) => {
    try {
      const { ownerId, vehicleData } = req.body ?? {};
      const mine = await callerOwnerProfile(req);
      if (!mine || ownerId && ownerId !== mine.id && !req.user.isAdmin) {
        return res.status(403).json({ error: "Become a host before listing a vehicle" });
      }
      if (vehicleData && (vehicleData.pricePerHour === void 0 || vehicleData.pricePerHour === "") && vehicleData.pricePerDay) {
        vehicleData.pricePerHour = (Number(vehicleData.pricePerDay) / 8).toFixed(2);
      }
      const required = ["brand", "model", "year", "type", "pricePerDay", "pricePerHour", "imageUrl", "seats", "fuelType", "transmission", "locationAddress"];
      const missing = required.filter((k) => vehicleData?.[k] === void 0 || vehicleData?.[k] === "");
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
        isAvailable: false
      });
      const ownerVehicle = await storage.createOwnerVehicle({
        ownerId: mine.id,
        vehicleId: vehicle.id,
        listingStatus: "pending"
      });
      await storage.createVerification({
        vehicleId: vehicle.id,
        ownerId: mine.id,
        status: "pending"
      });
      await notifyAdmins("operations", {
        type: "listing_submitted",
        title: "New listing to review",
        body: `${vehicle.name} was submitted for review.`,
        link: "/admin/verifications"
      });
      res.status(201).json({ vehicle, ownerVehicle });
    } catch (error) {
      console.error("create listing failed:", error);
      res.status(500).json({ error: "Failed to create vehicle listing" });
    }
  });
  app2.patch("/api/owner/vehicles/:id", requireAuth, async (req, res) => {
    try {
      const listing = await loadOwnedListing(req, res, req.params.id);
      if (!listing) return;
      const { vehicleData, listingStatus } = req.body ?? {};
      if (listingStatus !== void 0) {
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
        ...listingStatus !== void 0 ? { listingStatus } : {}
      });
      if (listingStatus !== void 0) {
        await storage.updateVehicle(listing.vehicleId, { isAvailable: listingStatus === "active" });
      }
      if (vehicleData && typeof vehicleData === "object") {
        const editable = ["name", "pricePerHour", "pricePerDay", "imageUrl", "features", "locationAddress", "locationLat", "locationLng", "seats"];
        const updates = {};
        for (const k of editable) if (k in vehicleData) updates[k] = vehicleData[k];
        for (const k of ["pricePerHour", "pricePerDay"]) {
          if (k in updates) {
            const n = Number(updates[k]);
            if (!Number.isFinite(n) || n <= 0) return res.status(400).json({ error: "Rates must be greater than 0" });
            updates[k] = n.toFixed(2);
          }
        }
        if (Object.keys(updates).length) await storage.updateVehicle(listing.vehicleId, updates);
        const verification = await latestVerification(listing.vehicleId, listing.ownerId);
        if (verification?.status === "rejected") {
          await storage.updateVerification(verification.id, { status: "pending", submittedAt: /* @__PURE__ */ new Date(), decidedAt: null });
          await storage.updateOwnerVehicle(listing.id, { listingStatus: "pending" });
        }
      }
      res.json(ownerVehicle);
    } catch (error) {
      res.status(500).json({ error: "Failed to update owner vehicle" });
    }
  });
  app2.delete("/api/owner/vehicles/:id", requireAuth, async (req, res) => {
    try {
      const listing = await loadOwnedListing(req, res, req.params.id);
      if (!listing) return;
      await storage.updateVehicle(listing.vehicleId, { isAvailable: false });
      await storage.deleteOwnerVehicle(listing.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete owner vehicle" });
    }
  });
  app2.post(
    "/api/owner/vehicles/:vehicleId/availability",
    requireAuth,
    async (req, res) => {
      try {
        const mine = await callerOwnerProfile(req);
        const owns = mine && (await storage.getOwnerVehicles(mine.id)).some((ov) => ov.vehicleId === req.params.vehicleId);
        if (!owns && !req.user.isAdmin) return res.status(403).json({ error: "Access denied" });
        const { startTime, endTime, isBlocked } = req.body;
        const slot = await storage.createAvailabilitySlot({
          vehicleId: req.params.vehicleId,
          startTime: new Date(startTime),
          endTime: new Date(endTime),
          isBlocked: isBlocked || false,
          source: "owner"
        });
        res.status(201).json(slot);
      } catch (error) {
        res.status(500).json({ error: "Failed to create availability slot" });
      }
    }
  );
  app2.delete(
    "/api/owner/availability/:id",
    requireAuth,
    async (req, res) => {
      try {
        if (!req.user.isAdmin) {
          const { db: db2 } = await Promise.resolve().then(() => (init_db(), db_exports));
          const { availabilitySlots: availabilitySlots2 } = await Promise.resolve().then(() => (init_schema(), schema_exports));
          const { eq: eq13 } = await import("drizzle-orm");
          const [slot] = await db2.select().from(availabilitySlots2).where(eq13(availabilitySlots2.id, req.params.id));
          const mine = await callerOwnerProfile(req);
          const owns = slot && mine && (await storage.getOwnerVehicles(mine.id)).some((ov) => ov.vehicleId === slot.vehicleId);
          if (!owns) return res.status(403).json({ error: "Access denied" });
        }
        await storage.deleteAvailabilitySlot(req.params.id);
        res.status(204).send();
      } catch (error) {
        res.status(500).json({ error: "Failed to delete availability slot" });
      }
    }
  );
  app2.get("/api/paypal/client-id", (_req, res) => {
    try {
      const clientId = getPayPalClientId();
      res.json({ clientId });
    } catch (error) {
      res.status(500).json({ error: "PayPal client ID not configured" });
    }
  });
  app2.post(
    "/api/paypal/create-order",
    requireAuth,
    async (req, res) => {
      try {
        const { tripId } = req.body;
        const userId = req.user.id;
        if (!tripId) {
          return res.status(400).json({ error: "tripId is required" });
        }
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
          { tripId, userId }
        );
        const payment = await storage.createPayment({
          tripId,
          userId,
          paypalOrderId: orderId,
          amount: amountStr,
          platformFee,
          ownerPayout,
          status: "pending"
        });
        res.json({ orderId, approvalUrl, paymentId: payment.id });
      } catch (error) {
        res.status(500).json({ error: error.message || "Failed to create PayPal order" });
      }
    }
  );
  app2.get("/api/paypal/return", (req, res) => {
    const orderId = req.query.token || "";
    res.redirect(`rush://payment/success?orderId=${encodeURIComponent(orderId)}`);
  });
  app2.get("/api/paypal/cancel", (_req, res) => {
    res.redirect("rush://payment/cancel");
  });
  app2.post(
    "/api/paypal/capture-order",
    requireAuth,
    async (req, res) => {
      try {
        const { orderId, paymentId, tripId } = req.body;
        if (!orderId || !paymentId || !tripId) {
          return res.status(400).json({ error: "Missing orderId, paymentId, or tripId" });
        }
        const payment = await storage.getPayment(paymentId);
        if (!payment) {
          return res.status(404).json({ error: "Payment not found" });
        }
        if (payment.userId !== req.user.id && !req.user.isAdmin) {
          return res.status(403).json({ error: "Access denied" });
        }
        if (payment.paypalOrderId !== orderId || payment.tripId !== tripId) {
          return res.status(400).json({ error: "Payment details don't match this trip" });
        }
        if (payment.status === "completed") return res.json({ success: true });
        const capture = await capturePayPalOrder(orderId);
        const cap = capture.purchase_units?.[0]?.payments?.captures?.[0];
        if (capture.status !== "COMPLETED" && cap?.status !== "COMPLETED") {
          return res.status(400).json({ error: `Payment capture status: ${capture.status}` });
        }
        await storage.updatePayment(paymentId, { status: "completed", paypalCaptureId: cap?.id ?? null });
        const trip = await markTripPaid(tripId);
        res.json({ success: true, status: trip?.status });
      } catch (error) {
        res.status(500).json({ error: error.message || "Failed to capture payment" });
      }
    }
  );
  app2.get("/api/conversations/:userId", requireAuth, async (req, res) => {
    try {
      const { userId } = req.params;
      if (userId !== req.user.id && !req.user.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const convs = await storage.getConversationsByUser(userId);
      const enrichedConvs = await Promise.all(
        convs.map(async (conv) => {
          const participant1 = await storage.getUser(conv.participant1Id);
          const participant2 = await storage.getUser(conv.participant2Id);
          const vehicle = conv.vehicleId ? await storage.getVehicle(conv.vehicleId) : null;
          const otherParticipant = conv.participant1Id === userId ? participant2 : participant1;
          const unreadCount = conv.participant1Id === userId ? conv.participant1Unread : conv.participant2Unread;
          return {
            ...conv,
            participant1Name: participant1?.name || "Unknown",
            participant2Name: participant2?.name || "Unknown",
            otherParticipantName: otherParticipant?.name || "Unknown",
            otherParticipantId: otherParticipant?.id,
            otherParticipantAvatar: otherParticipant?.avatarIndex || 0,
            vehicleName: vehicle?.name || null,
            vehicleImage: vehicle?.imageUrl || null,
            unreadCount: unreadCount || 0
          };
        })
      );
      res.json(enrichedConvs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  });
  app2.post("/api/conversations", requireAuth, async (req, res) => {
    try {
      const { participant1Id, participant2Id, vehicleId, tripId } = req.body;
      if (!participant1Id || !participant2Id) {
        return res.status(400).json({ error: "Both participant IDs are required" });
      }
      if (participant1Id === participant2Id) {
        return res.status(400).json({ error: "Cannot create a conversation with yourself" });
      }
      if (participant1Id !== req.user.id && participant2Id !== req.user.id && !req.user.isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }
      const [p1, p2] = await Promise.all([
        storage.getUser(participant1Id),
        storage.getUser(participant2Id)
      ]);
      if (!p1 || !p2) {
        return res.status(400).json({ error: "One or more participants not found" });
      }
      const existingConv = await storage.findExistingConversation(
        participant1Id,
        participant2Id,
        vehicleId
      );
      if (existingConv) {
        return res.json(existingConv);
      }
      const conv = await storage.createConversation({
        participant1Id,
        participant2Id,
        vehicleId: vehicleId || null,
        tripId: tripId || null,
        lastMessageAt: /* @__PURE__ */ new Date()
      });
      res.status(201).json(conv);
    } catch (error) {
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });
  app2.get(
    "/api/conversations/:conversationId/messages",
    requireAuth,
    async (req, res) => {
      try {
        const { conversationId } = req.params;
        const conv = await storage.getConversation(conversationId);
        if (!conv) {
          return res.status(404).json({ error: "Conversation not found" });
        }
        if (conv.participant1Id !== req.user.id && conv.participant2Id !== req.user.id && !req.user.isAdmin) {
          return res.status(403).json({ error: "Access denied" });
        }
        const messages2 = await storage.getMessagesByConversation(conversationId);
        const enrichedMessages = await Promise.all(
          messages2.map(async (msg) => {
            const sender = await storage.getUser(msg.senderId);
            return {
              ...msg,
              senderName: sender?.name || "Unknown",
              senderAvatar: sender?.avatarIndex || 0
            };
          })
        );
        const userId = req.user.id;
        await storage.markMessagesAsRead(conversationId, userId);
        const updates = {};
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
    }
  );
  app2.post(
    "/api/conversations/:conversationId/messages",
    requireAuth,
    async (req, res) => {
      try {
        const { conversationId } = req.params;
        const { content, messageType } = req.body;
        const senderId = req.user.id;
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
        if (conv.participant1Id !== senderId && conv.participant2Id !== senderId && !req.user.isAdmin) {
          return res.status(403).json({ error: "Access denied" });
        }
        const msg = await storage.createMessage({
          conversationId,
          senderId,
          content,
          messageType: messageType || "text"
        });
        const preview = content.length > 50 ? content.substring(0, 50) + "..." : content;
        const updates = {
          lastMessageAt: /* @__PURE__ */ new Date(),
          lastMessagePreview: preview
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
        } catch {
        }
        const sender = await storage.getUser(senderId);
        res.status(201).json({
          ...msg,
          senderName: sender?.name || "Unknown",
          senderAvatar: sender?.avatarIndex || 0
        });
      } catch (error) {
        res.status(500).json({ error: "Failed to send message" });
      }
    }
  );
  app2.get(
    "/api/messages/unread/:userId",
    requireAuth,
    async (req, res) => {
      try {
        const { userId } = req.params;
        if (userId !== req.user.id && !req.user.isAdmin) {
          return res.status(403).json({ error: "Access denied" });
        }
        const count2 = await storage.getUnreadMessageCount(userId);
        res.json({ unreadCount: count2 });
      } catch (error) {
        res.status(500).json({ error: "Failed to get unread count" });
      }
    }
  );
  app2.post("/api/insurance", requireAuth, async (req, res) => {
    try {
      const { ownerId, vehicleId, providerType } = req.body;
      if (!ownerId || !vehicleId || !providerType) {
        return res.status(400).json({
          error: "Missing required fields: ownerId, vehicleId, providerType"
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
  app2.post("/api/support/thread", requireAuth, async (req, res) => {
    try {
      const userId = req.user.id;
      const { message } = req.body;
      if (!message?.trim()) {
        return res.status(400).json({ error: "Message is required" });
      }
      const admins = await storage.getAllUsers();
      const supportUser = admins.find((u) => u.isAdmin && u.id !== userId) ?? await storage.getUserByEmail("admin@rush.com");
      if (!supportUser) {
        return res.status(500).json({ error: "Support account not found" });
      }
      if (supportUser.id === userId) {
        return res.status(400).json({ error: "You are the support account" });
      }
      let conv = await storage.findExistingConversation(userId, supportUser.id);
      if (!conv) {
        conv = await storage.createConversation({
          participant1Id: userId,
          participant2Id: supportUser.id,
          vehicleId: null,
          tripId: null,
          lastMessageAt: /* @__PURE__ */ new Date()
        });
      }
      const msg = await storage.createMessage({
        conversationId: conv.id,
        senderId: userId,
        content: message.trim(),
        messageType: "text"
      });
      await storage.updateConversation(conv.id, { lastMessageAt: /* @__PURE__ */ new Date(), lastMessagePreview: message.trim().slice(0, 100) });
      const sender = await storage.getUser(userId);
      try {
        await sendSupportNotificationEmail(
          supportUser.email,
          sender?.name || "Unknown",
          sender?.email || "",
          message.trim()
        );
      } catch {
      }
      res.json({ conversationId: conv.id, messageId: msg.id });
    } catch (error) {
      res.status(500).json({ error: "Failed to send support message" });
    }
  });
  app2.post(
    "/api/admin/migrate-from-dev",
    requireAdmin,
    async (req, res) => {
      if (process.env.ALLOW_DEV_RESET !== "true") {
        return res.status(403).json({ error: "Database reset is disabled. Set ALLOW_DEV_RESET=true on a non-production server to enable it." });
      }
      try {
        const result = await migrateToDevState();
        res.json(result);
      } catch (error) {
        res.status(500).json({ error: "Migration failed" });
      }
    }
  );
  app2.post("/api/admin/upload-image", requireAdmin, async (req, res) => {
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
      const extMap = {
        "image/jpeg": "jpg",
        "image/jpg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "image/gif": "gif"
      };
      const ext = extMap[mimeType];
      if (!validateImageMagicBytes(buffer, ext)) {
        return res.status(400).json({ error: "File content does not match declared type" });
      }
      const uploadsDir = path5.resolve(process.cwd(), "uploads", "vehicles");
      fs5.mkdirSync(uploadsDir, { recursive: true });
      const safeName = `${Date.now()}-${crypto6.randomBytes(8).toString("hex")}.${ext}`;
      const filePath = path5.join(uploadsDir, safeName);
      await fs5.promises.writeFile(filePath, buffer);
      res.json({ url: `/uploads/vehicles/${safeName}` });
    } catch (error) {
      res.status(500).json({ error: "Failed to upload image" });
    }
  });
  app2.get("/api/admin/users", requireAdmin, async (_req, res) => {
    try {
      const users2 = await storage.getAllUsers();
      const usersWithoutPasswords = users2.map(({ password, ...user }) => user);
      res.json(usersWithoutPasswords);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });
  app2.post("/api/admin/users", requireAdmin, async (req, res) => {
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
        isAdmin: isAdmin || false
      });
      if (isAdmin) {
        await storage.updateUser(user.id, { adminRole: ["super", "operations", "support", "finance"].includes(adminRole) ? adminRole : "operations" });
      }
      const { password: _, ...userWithoutPassword } = user;
      await audit({ id: req.user.id, email: req.user.email }, "user.created", `Created ${isAdmin ? "admin" : "user"} account ${email}`, { type: "user", id: user.id });
      res.status(201).json(userWithoutPassword);
    } catch (error) {
      res.status(500).json({ error: "Failed to create user" });
    }
  });
  app2.patch(
    "/api/admin/users/:id/password",
    requireAdmin,
    async (req, res) => {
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
        await audit({ id: req.user.id, email: req.user.email }, "user.password_reset", `Reset password for ${updatedUser.email}`, { type: "user", id: userId });
        res.json(userWithoutPassword);
      } catch (error) {
        res.status(500).json({ error: "Failed to update password" });
      }
    }
  );
  app2.patch("/api/admin/users/:id", requireAdmin, async (req, res) => {
    try {
      const allowed = ["name", "phone", "isAdmin", "isOwner"];
      const safeUpdates = {};
      for (const key of allowed) if (key in (req.body ?? {})) safeUpdates[key] = req.body[key];
      if (Object.keys(safeUpdates).length === 0) {
        return res.status(400).json({ error: "Nothing to update" });
      }
      if (req.params.id === req.user.id && safeUpdates.isAdmin === false) {
        return res.status(400).json({ error: "You can't remove your own admin access" });
      }
      if (safeUpdates.isAdmin === true) {
        const current = await storage.getUser(req.params.id);
        if (!current?.adminRole) safeUpdates.adminRole = "operations";
      }
      const user = await storage.updateUser(req.params.id, safeUpdates);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      forgetCachedUser(user.id);
      const { password: _, ...userWithoutPassword } = user;
      const detail = "isAdmin" in safeUpdates ? `${safeUpdates.isAdmin ? "Granted" : "Removed"} admin access for ${user.email}` : `Edited ${user.email}: ${Object.keys(safeUpdates).join(", ")}`;
      await audit({ id: req.user.id, email: req.user.email }, "user.updated", detail, { type: "user", id: user.id });
      res.json(userWithoutPassword);
    } catch (error) {
      res.status(500).json({ error: "Failed to update user" });
    }
  });
  app2.get("/api/admin/users/:id/delete-preview", requireAdmin, async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) return res.status(404).json({ error: "User not found" });
      res.json(await previewUserDelete(user.id));
    } catch (error) {
      console.error("User delete preview failed:", error);
      res.status(500).json({ error: "Failed to check this user's records" });
    }
  });
  app2.delete("/api/admin/users/:id", requireAdmin, async (req, res) => {
    try {
      if (req.params.id === req.user.id) {
        return res.status(400).json({ error: "You can't delete your own account from the admin console" });
      }
      const user = await storage.getUser(req.params.id);
      if (!user) return res.status(404).json({ error: "User not found" });
      const actor3 = { id: req.user.id, email: req.user.email };
      if (req.query.withRecords === "1") {
        const confirmEmail = String(req.body?.confirmEmail ?? "").trim().toLowerCase();
        if (confirmEmail !== user.email.toLowerCase()) {
          return res.status(400).json({ error: "Type the user's email address to confirm", code: "confirm_required" });
        }
        const removed = await deleteUserWithRecords(user.id);
        forgetCachedUser(user.id);
        await audit(
          actor3,
          "user.deleted",
          `Deleted account ${user.email} with its records (${removed.trips} trips, ${removed.listings} listings)`,
          { type: "user", id: user.id }
        );
        return res.json({ success: true, ...removed });
      }
      const preview = await previewUserDelete(user.id);
      if (preview.hasRecords) {
        return res.status(409).json({
          error: "This user has trips, listings or other records. Review them and delete the user together with their records.",
          code: "has_records",
          preview
        });
      }
      await storage.deleteUser(user.id);
      forgetCachedUser(user.id);
      await audit(actor3, "user.deleted", `Deleted account ${user.email}`, { type: "user", id: user.id });
      res.json({ success: true });
    } catch (error) {
      if (error instanceof PaidTripsError) {
        return res.status(409).json({ error: error.message, code: "paid_trips", paypalPayments: error.paypalPayments });
      }
      const msg = error?.message || error?.detail || "";
      const isFk = error?.code === "23503" || error?.cause?.code === "23503" || msg.includes("foreign key") || msg.includes("violates");
      if (isFk) {
        console.error("User delete blocked by a linked record:", error?.detail || msg);
        return res.status(409).json({ error: "Cannot delete this user \u2014 another record still points to them." });
      }
      console.error("User delete failed:", error);
      res.status(500).json({ error: "Failed to delete user" });
    }
  });
  app2.get("/api/admin/trips", requireAdmin, async (_req, res) => {
    try {
      const trips2 = await storage.getAllTrips();
      res.json(trips2);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch trips" });
    }
  });
  app2.get("/api/admin/calendar", requireAdmin, async (_req, res) => {
    try {
      const [trips2, vehicles2, users2] = await Promise.all([
        storage.getAllTrips(),
        storage.getAllVehicles(),
        storage.getAllUsers()
      ]);
      const vehicleMap = new Map(vehicles2.map((v) => [v.id, v]));
      const userMap = new Map(users2.map((u) => [u.id, u]));
      const calendarData = trips2.map((trip) => {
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
          pickupLocation: trip.pickupLocation
        };
      });
      res.json(calendarData);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch calendar data" });
    }
  });
  app2.get("/api/admin/stats", requireAdmin, async (_req, res) => {
    try {
      const [users2, vehicles2, trips2] = await Promise.all([
        storage.getAllUsers(),
        storage.getAllVehicles(),
        storage.getAllTrips()
      ]);
      const activeTrips = trips2.filter((t) => t.status === "active").length;
      const upcomingTrips = trips2.filter((t) => t.status === "upcoming").length;
      const completedTrips = trips2.filter((t) => t.status === "completed").length;
      const paid = await storage.paidAmountByTrip();
      const totalRevenue = Array.from(paid.values()).reduce((sum, n) => sum + n, 0);
      res.json({
        totalUsers: users2.length,
        totalVehicles: vehicles2.length,
        availableVehicles: vehicles2.filter((v) => v.isAvailable).length,
        totalTrips: trips2.length,
        activeTrips,
        upcomingTrips,
        completedTrips,
        totalRevenue: totalRevenue.toFixed(2)
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });
  app2.get("/api/admin/insurance", requireAdmin, async (_req, res) => {
    try {
      const policies = await storage.getInsurancePolicies();
      res.json(policies);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch insurance policies" });
    }
  });
  app2.patch("/api/admin/insurance/:id", requireAdmin, async (req, res) => {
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
  app2.get("/api/admin/analytics", requireAdmin, async (_req, res) => {
    try {
      const analytics = await storage.getAnalytics();
      res.json(analytics);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });
  app2.get("/api/admin/payments", requireAdmin, async (_req, res) => {
    try {
      const payments2 = await storage.getAllPayments();
      res.json(payments2);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch payments" });
    }
  });
  app2.post("/api/admin/payments/:id/refund", requireAdmin, async (req, res) => {
    try {
      const payment = await storage.getPayment(req.params.id);
      if (!payment) return res.status(404).json({ error: "Payment not found" });
      if (payment.status === "refunded") return res.status(409).json({ error: "This payment was already refunded" });
      const actorInfo = { id: req.user.id, email: req.user.email };
      if (payment.paypalCaptureId) {
        await refundPayPalCapture(payment.paypalCaptureId);
      }
      const updated = await storage.updatePayment(payment.id, { status: "refunded" });
      const trip = payment.tripId ? await storage.getTrip(payment.tripId) : void 0;
      if (trip && !["cancelled", "declined", "completed"].includes(trip.status)) {
        await storage.updateTrip(trip.id, { status: "cancelled" });
        await refundTrip({ ...trip, status: "cancelled" }, actorInfo, "Refunded by admin");
      }
      await audit(
        actorInfo,
        "payment.refunded",
        `${payment.paypalCaptureId ? "Refunded via PayPal" : "Marked as refunded (no PayPal capture on file)"}: payment ${payment.id} ($${payment.amount})`,
        { type: "payment", id: payment.id }
      );
      res.json(updated);
    } catch (error) {
      res.status(502).json({ error: error?.message || "Failed to process refund" });
    }
  });
  app2.post("/api/admin/trips/:id/send-confirmation", requireAdmin, async (req, res) => {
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
  app2.get("/api/admin/payouts", requireAdmin, async (_req, res) => {
    try {
      const payouts2 = await storage.getAllPayouts();
      res.json(payouts2);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch payouts" });
    }
  });
  const MANUAL_PAYMENTS_PATH = path5.join(process.cwd(), "manual-payments.json");
  function readManualPayments() {
    try {
      return JSON.parse(fs5.readFileSync(MANUAL_PAYMENTS_PATH, "utf8"));
    } catch {
      return [];
    }
  }
  app2.post("/api/admin/payments/manual", requireAdmin, async (req, res) => {
    try {
      const { userId, amount, description } = req.body;
      if (!userId || !amount) return res.status(400).json({ error: "userId and amount required" });
      const amountStr = Number(amount).toFixed(2);
      const fee = (Number(amount) * (getSettings().hostPlatformFeePercent / 100)).toFixed(2);
      const payout = (Number(amount) - Number(fee)).toFixed(2);
      const entry = {
        id: `MANUAL-${Date.now()}`,
        tripId: null,
        userId,
        paypalOrderId: `MANUAL-${Date.now()}`,
        amount: amountStr,
        platformFee: fee,
        ownerPayout: payout,
        status: "completed",
        description,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      const ledger = readManualPayments();
      ledger.unshift(entry);
      fs5.writeFileSync(MANUAL_PAYMENTS_PATH, JSON.stringify(ledger, null, 2), "utf8");
      await audit({ id: req.user.id, email: req.user.email }, "payment.manual_charge", `Manual charge $${amountStr} for user ${userId}: ${description}`, { type: "user", id: userId });
      res.status(201).json(entry);
    } catch {
      res.status(500).json({ error: "Failed to create manual payment" });
    }
  });
  app2.get("/api/admin/payments/manual-ledger", requireAdmin, async (_req, res) => {
    res.json(readManualPayments());
  });
  const httpServer = createServer(app2);
  return httpServer;
}

// server/index.ts
import * as fs6 from "fs";
import * as path6 from "path";

// server/jobs.ts
init_db();
init_schema();
import { and as and9, eq as eq12, gt, inArray as inArray6, isNotNull as isNotNull2, isNull, lte as lte3 } from "drizzle-orm";
var DAY = 864e5;
var HOST_DOCS = ["vehicle_registration", "insurance_card", "proof_of_ownership"];
async function pickupReminders() {
  const soon = new Date(Date.now() + DAY);
  const due = await db.select().from(trips).where(and9(
    inArray6(trips.status, ["upcoming", "confirmed"]),
    isNull(trips.reminderSentAt),
    lte3(trips.startDate, soon),
    gt(trips.startDate, /* @__PURE__ */ new Date())
  ));
  for (const t of due) {
    await db.update(trips).set({ reminderSentAt: /* @__PURE__ */ new Date() }).where(eq12(trips.id, t.id));
    const [v] = await db.select({ name: vehicles.name, address: vehicles.locationAddress }).from(vehicles).where(eq12(vehicles.id, t.vehicleId));
    const when = t.startDate.toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" });
    await notify(t.userId, {
      type: "trip_reminder",
      title: "Your trip is coming up",
      body: `Pick up the ${v?.name ?? "car"} ${when} at ${v?.address ?? "the pickup spot"}. Take check-in photos before you drive off.`,
      link: `/trips/${t.id}/handover`,
      email: true
    });
    const host = await getVehicleHost(t.vehicleId);
    if (host) {
      await notify(host.user.id, {
        type: "trip_reminder",
        title: "Handover coming up",
        body: `A renter picks up your ${v?.name ?? "car"} ${when}.`,
        link: `/trips/${t.id}/handover`
      });
    }
  }
}
async function documentExpiry() {
  const now = Date.now();
  const docs = await db.select().from(userDocuments).where(and9(eq12(userDocuments.verificationStatus, "approved"), isNotNull2(userDocuments.expiryDate)));
  for (const d of docs) {
    const exp = d.expiryDate.getTime();
    const label = DOCUMENT_TYPES[d.documentType] ?? "document";
    const dateStr = d.expiryDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
    if (exp <= now) {
      if (d.expiredNoticeAt) continue;
      await db.update(userDocuments).set({ expiredNoticeAt: /* @__PURE__ */ new Date() }).where(eq12(userDocuments.id, d.id));
      const paused = HOST_DOCS.includes(d.documentType) ? await pauseHostListings(d.userId, label) : 0;
      await notify(d.userId, {
        type: "document_expired",
        title: `Your ${label.toLowerCase()} has expired`,
        body: paused ? `It expired on ${dateStr}, so we've paused ${paused} listing${paused === 1 ? "" : "s"}. Upload a current one to go live again.` : `It expired on ${dateStr}. Upload a current one in your profile to keep booking.`,
        link: "/profile",
        email: true
      });
      if (paused) {
        await notifyAdmins("operations", { type: "document_expired", title: "Listings paused", body: `${paused} listing${paused === 1 ? "" : "s"} paused: a host's ${label.toLowerCase()} expired.`, link: "/admin/documents" });
      }
    } else if (exp - now <= 7 * DAY) {
      if (d.expiryReminder7At) continue;
      await db.update(userDocuments).set({ expiryReminder7At: /* @__PURE__ */ new Date(), expiryReminder30At: d.expiryReminder30At ?? /* @__PURE__ */ new Date() }).where(eq12(userDocuments.id, d.id));
      await notify(d.userId, { type: "document_expiring", title: `Your ${label.toLowerCase()} expires in a week`, body: `It expires on ${dateStr}. Upload the new one now to avoid interruptions.`, link: "/profile", email: true });
    } else if (exp - now <= 30 * DAY) {
      if (d.expiryReminder30At) continue;
      await db.update(userDocuments).set({ expiryReminder30At: /* @__PURE__ */ new Date() }).where(eq12(userDocuments.id, d.id));
      await notify(d.userId, { type: "document_expiring", title: `Your ${label.toLowerCase()} expires soon`, body: `It expires on ${dateStr}. You can upload the renewed one from your profile any time.`, link: "/profile", email: true });
    }
  }
}
async function pauseHostListings(userId, label) {
  const [profile] = await db.select({ id: ownerProfiles.id }).from(ownerProfiles).where(eq12(ownerProfiles.userId, userId));
  if (!profile) return 0;
  const live = await db.select().from(ownerVehicles).where(and9(eq12(ownerVehicles.ownerId, profile.id), eq12(ownerVehicles.listingStatus, "active")));
  for (const l of live) {
    await db.update(ownerVehicles).set({ listingStatus: "paused", updatedAt: /* @__PURE__ */ new Date() }).where(eq12(ownerVehicles.id, l.id));
    await db.update(vehicles).set({ isAvailable: false, updatedAt: /* @__PURE__ */ new Date() }).where(eq12(vehicles.id, l.vehicleId));
  }
  if (live.length) await audit(void 0, "vehicle.auto_paused", `Paused ${live.length} listing(s) because the host's ${label.toLowerCase()} expired`, { type: "user", id: userId });
  return live.length;
}
var started = false;
function startJobs() {
  if (started || process.env.DISABLE_JOBS === "true") return;
  started = true;
  const safe = (name, fn) => () => fn().catch((e) => console.error(`Job ${name} failed:`, e));
  const quick = safe("quick", async () => {
    await expireUnpaidTrips();
    await pickupReminders();
  });
  const hourly = safe("documents", documentExpiry);
  setTimeout(quick, 15e3);
  setTimeout(hourly, 6e4);
  setInterval(quick, 5 * 6e4);
  setInterval(hourly, 60 * 6e4);
}

// server/index.ts
var app = express();
var log = console.log;
function setupSecurity(app2) {
  app2.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.tailwindcss.com", "https://cdn.jsdelivr.net"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.tailwindcss.com", "https://fonts.googleapis.com"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'", "https:"],
          objectSrc: ["'none'"],
          frameSrc: ["'none'"],
          // Disabled until TLS fronts this server: with it on, browsers
          // upgrade same-origin fetches to https:// and they fail on the
          // plain-HTTP IP with "Failed to fetch".
          upgradeInsecureRequests: null
        }
      },
      crossOriginEmbedderPolicy: false
    })
  );
}
function setupCors(app2) {
  app2.use((req, res, next) => {
    const origins = /* @__PURE__ */ new Set();
    if (process.env.REPLIT_DEV_DOMAIN) {
      origins.add(`https://${process.env.REPLIT_DEV_DOMAIN}`);
    }
    if (process.env.REPLIT_DOMAINS) {
      process.env.REPLIT_DOMAINS.split(",").forEach((d) => {
        origins.add(`https://${d.trim()}`);
      });
    }
    if (process.env.ALLOWED_ORIGINS) {
      process.env.ALLOWED_ORIGINS.split(",").forEach((d) => {
        origins.add(d.trim());
      });
    }
    const origin = req.header("origin");
    if (origin && origins.size > 0 && origins.has(origin)) {
      res.header("Access-Control-Allow-Origin", origin);
      res.header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
      res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.header("Access-Control-Allow-Credentials", "true");
    }
    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });
}
function setupBodyParsing(app2) {
  const HIDDEN = /* @__PURE__ */ new Set(["password", "totpSecret", "totpRecoveryCodes", "identitySessionId", "documentData"]);
  app2.set("json replacer", (key, value) => HIDDEN.has(key) ? void 0 : value);
  app2.use(
    express.json({
      limit: "15mb",
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      }
    })
  );
  app2.use(express.urlencoded({ extended: false, limit: "15mb" }));
}
function setupRateLimiting(app2) {
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1e3,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many attempts, please try again later." }
  });
  const passwordResetLimiter = rateLimit({
    windowMs: 60 * 60 * 1e3,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many password reset requests, please try again later." }
  });
  app2.use("/api/auth/login", authLimiter);
  app2.use("/api/auth/register", authLimiter);
  app2.use("/api/auth/social", authLimiter);
  app2.use("/api/auth/forgot-password", passwordResetLimiter);
  app2.use("/api/auth/reset-password", passwordResetLimiter);
}
function setupRequestLogging(app2) {
  app2.use((req, res, next) => {
    const start = Date.now();
    const reqPath = req.path;
    res.on("finish", () => {
      if (!reqPath.startsWith("/api")) return;
      const duration = Date.now() - start;
      let logLine = `${req.method} ${reqPath} ${res.statusCode} in ${duration}ms`;
      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "\u2026";
      }
      log(logLine);
    });
    next();
  });
}
function serveExpoManifest(platform, res) {
  const manifestPath = path6.resolve(
    process.cwd(),
    "static-build",
    platform,
    "manifest.json"
  );
  if (!fs6.existsSync(manifestPath)) {
    return res.status(404).json({ error: `Manifest not found for platform: ${platform}` });
  }
  res.setHeader("expo-protocol-version", "1");
  res.setHeader("expo-sfv-version", "0");
  res.setHeader("content-type", "application/json");
  const manifest = fs6.readFileSync(manifestPath, "utf-8");
  res.send(manifest);
}
function serveHtmlFile(res, content) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.status(200).send(content);
}
function readTemplate(filename) {
  const filePath = path6.resolve(
    process.cwd(),
    "server",
    "templates",
    filename
  );
  return fs6.readFileSync(filePath, "utf-8");
}
function serveLandingPage({
  res,
  landingPageTemplate
}) {
  serveHtmlFile(res, landingPageTemplate);
}
function serveAdminDashboard(res) {
  serveHtmlFile(res, readTemplate("admin.html"));
}
function serveTermsPage(res) {
  serveHtmlFile(res, readTemplate("terms.html"));
}
function servePrivacyPage(res) {
  serveHtmlFile(res, readTemplate("privacy.html"));
}
function serveForgotPasswordPage(res) {
  serveHtmlFile(res, readTemplate("forgot-password.html"));
}
function serveResetPasswordPage(res) {
  serveHtmlFile(res, readTemplate("reset-password.html"));
}
function configureExpoAndLanding(app2) {
  const templatePath = path6.resolve(
    process.cwd(),
    "server",
    "templates",
    "landing-page.html"
  );
  const landingPageTemplate = fs6.readFileSync(templatePath, "utf-8");
  log("Serving static Expo files with dynamic manifest routing");
  app2.use((req, res, next) => {
    if (req.path.startsWith("/api")) {
      return next();
    }
    if (req.path === "/admin") {
      return serveAdminDashboard(res);
    }
    if (req.path === "/terms") {
      return serveTermsPage(res);
    }
    if (req.path === "/privacy") {
      return servePrivacyPage(res);
    }
    if (req.path === "/forgot-password") {
      return serveForgotPasswordPage(res);
    }
    if (req.path === "/reset-password") {
      return serveResetPasswordPage(res);
    }
    if (req.path === "/status") {
      res.setHeader("Content-Type", "text/plain");
      return res.status(200).send("packager-status:running");
    }
    if (req.path !== "/" && req.path !== "/manifest") {
      return next();
    }
    const platform = req.header("expo-platform");
    if (platform && (platform === "ios" || platform === "android")) {
      return serveExpoManifest(platform, res);
    }
    if (req.path === "/") {
      return serveLandingPage({
        res,
        landingPageTemplate
      });
    }
    next();
  });
  app2.use("/assets", express.static(path6.resolve(process.cwd(), "assets")));
  app2.use("/uploads/documents", (_req, res) => res.status(404).end());
  app2.use("/uploads/inspections", (_req, res) => res.status(404).end());
  app2.use("/uploads", express.static(path6.resolve(process.cwd(), "uploads")));
  app2.use(express.static(path6.resolve(process.cwd(), "static-build")));
  log("Expo routing: Checking expo-platform header on / and /manifest");
}
function setupErrorHandler(app2) {
  app2.use((err, _req, res, _next) => {
    const error = err;
    const status = error.status || error.statusCode || 500;
    console.error("Unhandled error:", err);
    if (status >= 500) {
      return res.status(status).json({ message: "Internal Server Error" });
    }
    const message = error.message || "Request failed";
    res.status(status).json({ message });
  });
}
(async () => {
  app.set("trust proxy", 1);
  setupSecurity(app);
  setupCors(app);
  setupBodyParsing(app);
  setupRateLimiting(app);
  setupRequestLogging(app);
  configureExpoAndLanding(app);
  await ensurePlatformSchema();
  await initPush();
  await seedIfEmpty();
  const server = await registerRoutes(app);
  setupErrorHandler(app);
  const port = parseInt(process.env.PORT || "5000", 10);
  server.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: process.platform === "linux"
    },
    () => {
      log(`express server serving on port ${port}`);
      startJobs();
    }
  );
})();
export {
  setupRateLimiting
};
