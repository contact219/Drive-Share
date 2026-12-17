export interface Vehicle {
  id: string;
  name: string;
  brand: string;
  model: string;
  year: number;
  type: string;
  pricePerHour: string;
  pricePerDay?: string | null;
  imageUrl: string;
  rating: string;
  reviewCount: number;
  seats: number;
  fuelType: string;
  transmission: string;
  features: string[];
  locationAddress: string;
  locationLat: string;
  locationLng: string;
  isAvailable: boolean;
}

export interface Review {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  userName?: string;
}

const TOKEN_KEY = "rush_token";
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

async function http<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(opts.headers as any) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`/api${path}`, { ...opts, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (body.code === "mfa_setup_required" || body.code === "mfa_required") {
      window.dispatchEvent(new CustomEvent("rush:admin-security", { detail: body.code }));
    }
    throw new ApiError(body.error || `Request failed (${res.status})`, res.status, body.code);
  }
  return res.json();
}

/** Daily and hourly rates for a car (older rows only had an hourly price). */
export function rates(v: Pick<Vehicle, "pricePerHour" | "pricePerDay">) {
  const hourly = Number(v.pricePerHour) || 0;
  const daily = Number(v.pricePerDay) || hourly * 8;
  return { hourly, daily };
}

export interface VehicleFilters {
  type?: string;
  fuelType?: string;
  transmission?: string;
  minPrice?: number;
  maxPrice?: number;
  minSeats?: number;
}

export function fetchVehicles(filters: VehicleFilters = {}): Promise<Vehicle[]> {
  const q = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== "" && v !== null) q.set(k, String(v));
  });
  const qs = q.toString();
  return http<Vehicle[]>(`/vehicles${qs ? `?${qs}` : ""}`);
}

export const fetchVehicle = (id: string) => http<Vehicle>(`/vehicles/${id}`);
export const fetchReviews = (id: string) => http<Review[]>(`/vehicles/${id}/reviews`);

export interface AuthUser {
  id: string; email: string; name: string; phone?: string | null; avatarIndex?: number; avatarUrl?: string | null;
  isAdmin?: boolean; isOwner?: boolean; adminRole?: AdminRole | null; totpEnabled?: boolean;
  identityStatus?: string; referralCode?: string | null;
}
/** A sign-in either succeeds or, for admins with two-step login, asks for a code. */
export type AuthResult =
  | { user: AuthUser; token: string; mfaRequired?: undefined }
  | { mfaRequired: true; mfaToken: string; email: string; user?: undefined; token?: undefined };

export const login = (email: string, password: string) =>
  http<AuthResult>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
export const verifyMfa = (mfaToken: string, code: string) =>
  http<{ user: AuthUser; token: string }>("/auth/mfa/verify", { method: "POST", body: JSON.stringify({ mfaToken, code }) });
export const getReferralInvite = (code: string) => http<{ firstName: string; discount: number }>(`/referral/${encodeURIComponent(code)}`);
export const forgotPassword = (email: string) =>
  http<{ message: string }>("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
export const resetPassword = (token: string, newPassword: string) =>
  http<{ message: string }>("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, newPassword }) });
export const socialAuth = (provider: string, token: string, name?: string) =>
  http<AuthResult>("/auth/social", { method: "POST", body: JSON.stringify({ provider, token, ...(name ? { name } : {}) }) });
export const register = (name: string, email: string, password: string, referralCode?: string) =>
  http<AuthResult>("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password, referralCode }) });

// ── Host / owner ──────────────────────────────────────────────────────────
export interface OwnerProfile {
  id: string;
  userId: string;
  bio?: string;
  verificationStatus?: string;
  responseRate?: string;
  totalEarnings?: string;
}

export interface VehicleInput {
  name: string;
  brand: string;
  model: string;
  year: number;
  type: string;
  pricePerHour: string;
  pricePerDay: string;
  imageUrl: string;
  seats: number;
  fuelType: string;
  transmission: string;
  features: string[];
  locationAddress: string;
  locationLat?: string;
  locationLng?: string;
}

export interface OwnerListing {
  id: string;            // ownerVehicle id
  ownerId: string;
  vehicleId: string;
  listingStatus: string; // pending | active | paused
  vehicle: Vehicle | null;
  verificationStatus: string | null; // pending | approved | rejected
  verificationNotes: string | null;
}

export const getOwnerProfile = () => http<OwnerProfile | null>("/owner/profile");
export const createOwnerProfile = (userId: string, bio: string) =>
  http<OwnerProfile>("/owner/profile", { method: "POST", body: JSON.stringify({ userId, bio }) });
export const getOwnerListings = (ownerId: string) => http<OwnerListing[]>(`/owner/${ownerId}/vehicles`);
export const createListing = (ownerId: string, vehicleData: VehicleInput) =>
  http<{ vehicle: Vehicle }>("/owner/vehicles", { method: "POST", body: JSON.stringify({ ownerId, vehicleData }) });
export const updateListingStatus = (ownerVehicleId: string, listingStatus: string) =>
  http<OwnerListing>(`/owner/vehicles/${ownerVehicleId}`, { method: "PATCH", body: JSON.stringify({ listingStatus }) });
export const deleteListing = (ownerVehicleId: string) =>
  fetch(`/api/owner/vehicles/${ownerVehicleId}`, { method: "DELETE", headers: { Authorization: `Bearer ${getToken()}` } });

// ── Trips / bookings ──────────────────────────────────────────────────────
export interface TripQuote {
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
  hostPayout: string;
  promoError?: string;
}
export interface Trip {
  id: string;
  userId: string;
  vehicleId: string;
  startDate: string;
  endDate: string;
  status: string;
  totalCost: string;
  baseCost?: string;
  insuranceCost?: string;
  serviceFee?: string;
  discountAmount?: string | null;
  promoCode?: string | null;
  creditApplied?: string | null;
  checkedInAt?: string | null;
  checkedOutAt?: string | null;
  pickupLocation: string;
  createdAt: string;
  vehicle?: Vehicle | null;
}
export interface HostBooking extends Trip { renterName: string; hostPayout?: string; }

export interface QuoteInput {
  vehicleId: string; startDate: string; endDate: string; includeInsurance: boolean;
  promoCode?: string; useCredit?: boolean;
}
export const quoteTrip = (input: QuoteInput) =>
  http<TripQuote>("/trips/quote", { method: "POST", body: JSON.stringify(input) });

/** The server prices the trip itself; nothing about cost is sent from here. */
export const createTrip = (input: QuoteInput) =>
  http<Trip & { paymentRequired: boolean }>("/trips", { method: "POST", body: JSON.stringify(input) });
export const getMyTrips = () => http<Trip[]>("/trips");
export const cancelTrip = (id: string) =>
  http<Trip>(`/trips/${id}`, { method: "PATCH", body: JSON.stringify({ status: "cancelled" }) });
export const setTripStatus = (id: string, status: string) =>
  http<Trip>(`/trips/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
export const getOwnerBookings = (ownerId: string) => http<HostBooking[]>(`/owner/${ownerId}/bookings`);

// ── Favorites ─────────────────────────────────────────────────────────────
export interface Favorite { id: string; userId: string; vehicleId: string; }
export const getFavorites = (userId: string) => http<Favorite[]>(`/users/${userId}/favorites`);
export const addFavorite = (userId: string, vehicleId: string) =>
  http<Favorite>("/favorites", { method: "POST", body: JSON.stringify({ userId, vehicleId }) });
export const removeFavorite = (userId: string, vehicleId: string) =>
  fetch(`/api/favorites/${userId}/${vehicleId}`, { method: "DELETE", headers: { Authorization: `Bearer ${getToken()}` } });

// ── Profile ───────────────────────────────────────────────────────────────
export const updateProfile = (userId: string, fields: { name?: string; phone?: string; avatarUrl?: string | null }) =>
  http<AuthUser>(`/users/${userId}`, { method: "PATCH", body: JSON.stringify(fields) });

// ── Admin ─────────────────────────────────────────────────────────────────
export interface AdminStats {
  totalUsers: number; totalVehicles: number; availableVehicles: number;
  totalTrips: number; activeTrips: number; upcomingTrips: number; completedTrips: number;
  totalRevenue: string;
}
export interface AdminOverview {
  pendingVerifications: number; pendingDocuments: number; expiringDocuments: number;
  hiddenVehicles: number; totalVehicles: number; activeAreas: number; openBookings: number;
  openClaims: number; newSaleLeads?: number; emailConfigured: boolean;
  recentActivity: AuditEntry[];
}
export type AdminRole = "super" | "operations" | "support" | "finance";
export interface AdminUser {
  id: string; email: string; name: string; phone?: string | null;
  isAdmin: boolean; isOwner?: boolean; avatarIndex?: number; createdAt?: string;
  adminRole?: AdminRole | null; totpEnabled?: boolean; identityStatus?: string;
}
export interface AdminVehicle extends Vehicle {
  createdAt?: string;
  ownerVehicleId: string | null;
  listingStatus: string | null;
  owner: { userId: string; name: string; email: string } | null;
  verificationStatus: string | null;
  tripCount: number;
}
export interface AdminVehicleInput {
  name?: string; brand: string; model: string; year: number; type: string;
  pricePerHour: number | string; pricePerDay: number | string; imageUrl: string; seats: number; fuelType: string;
  transmission: string; features: string[]; locationAddress: string;
  locationLat?: string | number | null; locationLng?: string | number | null;
  ownerUserId?: string | null; publish?: boolean; isAvailable?: boolean;
}
export interface OwnerDocSummary { id: string; documentType: string; verificationStatus: string; expiryDate?: string | null; }
export interface Verification {
  id: string; vehicleId: string; ownerId?: string; status: string;
  reviewNotes?: string | null; rejectionReason?: string | null; decidedAt?: string | null;
  submittedAt?: string | null; reviewerName?: string | null;
  vehicle?: Vehicle | null; ownerName: string; ownerEmail: string;
  owner?: { id: string; name: string; email: string; phone?: string | null; createdAt?: string; documents: OwnerDocSummary[] } | null;
}
export interface Payment {
  id: string; tripId: string; userId: string; paypalOrderId?: string;
  amount: string; platformFee?: string; ownerPayout?: string; status: string; createdAt?: string;
}
export interface UserDocument {
  id: string; userId: string; documentType: string; hasFile: boolean;
  fileName?: string | null; mimeType?: string | null;
  verificationStatus: string; reviewNotes?: string | null; reviewerName?: string | null;
  expiryDate?: string | null; isExpired: boolean;
  submittedAt?: string; reviewedAt?: string | null; createdAt?: string;
  userName: string; userEmail: string;
}

export interface UserOwnDocument {
  id: string; userId: string; documentType: string; documentUrl?: string | null;
  fileName?: string | null; mimeType?: string | null;
  verificationStatus: string; reviewNotes?: string | null; createdAt?: string;
}

export const DOCUMENT_TYPES: Record<string, string> = {
  drivers_license: "Driver's license",
  insurance_card: "Insurance card",
  proof_of_identity: "Proof of identity",
  vehicle_registration: "Vehicle registration",
  proof_of_ownership: "Proof of ownership",
};

/** Opens a private document in a new tab (the file needs the auth header, so it's fetched first). */
export async function openDocumentFile(docId: string): Promise<void> {
  const tab = window.open("", "_blank");
  const res = await fetch(`/api/documents/${docId}/file`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) {
    tab?.close();
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || "Could not open the document");
  }
  const url = URL.createObjectURL(await res.blob());
  if (tab) tab.location.href = url; else window.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Fetches a private document as an object URL for inline previews. */
export async function documentObjectUrl(docId: string): Promise<string> {
  const res = await fetch(`/api/documents/${docId}/file`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || "Could not load the document");
  }
  return URL.createObjectURL(await res.blob());
}

export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

export const adminGetStats = () => http<AdminStats>('/admin/stats');
export const adminGetOverview = () => http<AdminOverview>('/admin/overview');
export const adminGetUsers = () => http<AdminUser[]>('/admin/users');
export const adminCreateUser = (data: { email: string; name: string; password: string; isAdmin?: boolean; adminRole?: AdminRole }) =>
  http<AdminUser>('/admin/users', { method: 'POST', body: JSON.stringify(data) });
export const adminUpdateUser = (id: string, data: Partial<AdminUser>) =>
  http<AdminUser>(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const adminResetPassword = (id: string, password: string) =>
  http(`/admin/users/${id}/password`, { method: 'PATCH', body: JSON.stringify({ password }) });
export interface UserDeletePreview {
  trips: number; tripsOnTheirCars: number; listings: number; payments: number; paypalPayments: number;
  claims: number; conversations: number; reviews: number; documents: number;
  favorites: number; hostProfile: boolean; other: number; hasRecords: boolean;
}
export const adminUserDeletePreview = (id: string) => http<UserDeletePreview>(`/admin/users/${id}/delete-preview`);
/** Plain delete, or with `confirmEmail` to also remove the user's trips, listings and other records. */
export const adminDeleteUser = (id: string, confirmEmail?: string) =>
  http<{ success: boolean; trips?: number; listings?: number }>(
    `/admin/users/${id}${confirmEmail ? '?withRecords=1' : ''}`,
    { method: 'DELETE', ...(confirmEmail ? { body: JSON.stringify({ confirmEmail }) } : {}) },
  );

export const adminGetVehicles = () => http<AdminVehicle[]>('/admin/vehicles');
export const adminCreateVehicle = (data: AdminVehicleInput) =>
  http<Vehicle>('/admin/vehicles', { method: 'POST', body: JSON.stringify(data) });
export const adminUpdateVehicle = (id: string, data: Partial<AdminVehicleInput>) =>
  http<Vehicle>(`/admin/vehicles/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const adminBulkVehicles = (ids: string[], action: "publish" | "hide") =>
  http<{ updated: number }>('/admin/vehicles/bulk', { method: 'POST', body: JSON.stringify({ ids, action }) });
export const adminDeleteVehicle = (id: string) =>
  http<{ success: boolean }>(`/admin/vehicles/${id}`, { method: 'DELETE' });

export const adminGetTrips = () => http<Trip[]>('/admin/trips');
export const adminSendBookingEmail = (tripId: string) =>
  http(`/admin/trips/${tripId}/send-confirmation`, { method: 'POST' });

export const adminGetVerifications = (status = "all") => http<Verification[]>(`/admin/verifications?status=${status}`);
export const adminVerifyDecision = (id: string, status: string, reviewNotes?: string, rejectionReason?: string) =>
  http(`/admin/verifications/${id}/decision`, { method: 'PATCH', body: JSON.stringify({ status, reviewNotes, rejectionReason }) });

export const adminGetPayments = () => http<Payment[]>('/admin/payments');
export const adminRefundPayment = (id: string) =>
  http(`/admin/payments/${id}/refund`, { method: 'POST' });

export const adminGetDocuments = (filters: { status?: string; type?: string; userId?: string } = {}) => {
  const q = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]).toString();
  return http<UserDocument[]>(`/admin/user-documents${q ? `?${q}` : ""}`);
};
export const adminUploadDocument = (data: {
  userId: string; documentType: string; documentData: string; fileName: string; mimeType: string;
  expiryDate?: string; approve?: boolean; notes?: string;
}) => http<UserDocument>('/admin/user-documents', { method: 'POST', body: JSON.stringify(data) });
export const adminReviewDocument = (id: string, data: { verificationStatus?: string; reviewNotes?: string; expiryDate?: string | null }) =>
  http(`/admin/user-documents/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const adminDeleteDocument = (id: string) =>
  http<{ success: boolean }>(`/admin/user-documents/${id}`, { method: 'DELETE' });

export interface PlatformConfig {
  renterServiceFeePercent: number; hostPlatformFeePercent: number; insuranceRatePerDay: number;
  minBookingHours: number; maxBookingDays: number; requireDocumentsToBook: boolean;
  supportEmail: string; smtpHost: string; smtpPort: number; smtpUser: string; smtpFrom: string;
  smtpPassSet: boolean; smtpPass?: string;
  requireAdminTwoFactor: boolean; claimWindowHours: number; saleHoldDays: number;
  referralReferrerCredit: number; referralNewUserDiscount: number;
  identityEnabled: boolean; stripeSecretKey?: string; stripeWebhookSecret?: string;
  stripeSecretKeySet: boolean; stripeWebhookSecretSet: boolean;
}
export const adminGetConfig = () => http<PlatformConfig>('/admin/config');
export const adminSaveConfig = (cfg: Partial<PlatformConfig>) =>
  http<PlatformConfig>('/admin/config', { method: 'PUT', body: JSON.stringify(cfg) });
export const adminSendTestEmail = () =>
  http<{ success: boolean; sentTo: string }>('/admin/config/test-email', { method: 'POST' });

export interface AuditEntry {
  id: string; actorId: string | null; actorEmail: string | null; action: string;
  entityType: string | null; entityId: string | null; detail: string | null; createdAt: string;
}
export const adminGetAuditLog = (params: { q?: string; entity?: string; limit?: number; offset?: number } = {}) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();
  return http<{ items: AuditEntry[]; total: number }>(`/admin/audit-log${q ? `?${q}` : ""}`);
};

export interface ManualCharge { userId: string; amount: number; description: string; tripId?: string; }
export const adminCreateManualCharge = (data: ManualCharge) =>
  http<Payment>('/admin/payments/manual', { method: 'POST', body: JSON.stringify(data) });

export interface ServiceArea {
  id: string; city: string; state: string; stateCode: string; isActive: boolean;
  centerLat?: string | null; centerLng?: string | null; radiusMiles?: number | null;
  notes?: string | null; createdAt?: string; vehicleCount?: number; liveVehicleCount?: number;
}
export type ServiceAreaInput = Omit<ServiceArea, "id" | "createdAt" | "vehicleCount" | "liveVehicleCount">;
export const getServiceAreas = () => http<ServiceArea[]>('/service-areas');
export const adminGetServiceAreas = () => http<ServiceArea[]>('/admin/service-areas');
export const adminCreateServiceArea = (data: ServiceAreaInput) =>
  http<ServiceArea>('/admin/service-areas', { method: 'POST', body: JSON.stringify(data) });
export const adminUpdateServiceArea = (id: string, data: Partial<ServiceAreaInput>) =>
  http<ServiceArea>(`/admin/service-areas/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const adminDeleteServiceArea = (id: string) =>
  http<{ success: boolean }>(`/admin/service-areas/${id}`, { method: 'DELETE' });

// ── PayPal ────────────────────────────────────────────────────────────────
export const getPayPalClientId = () => http<{ clientId: string }>("/paypal/client-id");
export const createPayPalOrder = (tripId: string) =>
  http<{ orderId: string; approvalUrl: string; paymentId: string }>("/paypal/create-order", {
    method: "POST",
    body: JSON.stringify({ tripId }),
  });
export const capturePayPalOrder = (orderId: string, paymentId: string, tripId: string) =>
  http<{ success: boolean }>("/paypal/capture-order", {
    method: "POST",
    body: JSON.stringify({ orderId, paymentId, tripId }),
  });

// ── Messaging ─────────────────────────────────────────────────────────────
export interface Conversation {
  id: string;
  participant1Id: string;
  participant2Id: string;
  vehicleId?: string | null;
  tripId?: string | null;
  lastMessageAt?: string;
  lastMessagePreview?: string | null;
  otherParticipantName: string;
  otherParticipantId: string;
  otherParticipantAvatar: number;
  vehicleName?: string | null;
  vehicleImage?: string | null;
  unreadCount: number;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  messageType: string;
  createdAt: string;
  senderName: string;
  senderAvatar: number;
}

export const getConversations = (userId: string) => http<Conversation[]>(`/conversations/${userId}`);
export const getMessages = (conversationId: string) => http<Message[]>(`/conversations/${conversationId}/messages`);
export const sendMessage = (conversationId: string, content: string) =>
  http<Message>(`/conversations/${conversationId}/messages`, { method: "POST", body: JSON.stringify({ content }) });
export const getOrCreateConversation = (p1: string, p2: string, vehicleId?: string) =>
  http<{ id: string }>("/conversations", { method: "POST", body: JSON.stringify({ participant1Id: p1, participant2Id: p2, vehicleId }) });
export const getUnreadCount = (userId: string) => http<{ unreadCount: number }>(`/messages/unread/${userId}`);

// -- Support
export const startSupportThread = (message: string) =>
  http<{ conversationId: string; messageId: string }>('/support/thread', { method: 'POST', body: JSON.stringify({ message }) });

// -- Avatar
export async function uploadAvatar(file: File): Promise<{ url: string }> {
  const data: string = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
  return http<{ url: string }>('/upload/avatar', {
    method: 'POST',
    body: JSON.stringify({ data, mimeType: file.type }),
  });
}

// -- User documents
export const getUserDocuments = (userId: string) => http<UserOwnDocument[]>(`/user/${userId}/documents`);
export const deleteUserDocument = (docId: string) =>
  http<{ success: boolean }>(`/user/documents/${docId}`, { method: 'DELETE' });

export async function uploadUserDocument(userId: string, documentType: string, file: File): Promise<UserOwnDocument> {
  const data: string = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
  return http<UserOwnDocument>('/user/documents', {
    method: 'POST',
    body: JSON.stringify({ userId, documentType, documentData: data, fileName: file.name, mimeType: file.type }),
  });
}

export async function uploadVehicleImage(file: File): Promise<string> {
  const data: string = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
  const res = await http<{ url: string }>("/upload/vehicle-image", {
    method: "POST",
    body: JSON.stringify({ filename: file.name, data, mimeType: file.type }),
  });
  return res.url;
}

// -- Notifications
export interface AppNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}
export const getNotifications = () => http<AppNotification[]>('/notifications');
export const getUnreadNotificationCount = () => http<{ count: number }>('/notifications/unread-count');
export const markNotificationRead = (id: string) => http<{ success: boolean }>(`/notifications/${id}/read`, { method: 'PATCH' });
export const markAllNotificationsRead = () => http<{ success: boolean }>('/notifications/read-all', { method: 'PATCH' });

// ── Admin security (roles + two-step login) ───────────────────────────────
export interface AdminMe {
  id: string; email: string; name: string; role: AdminRole; roleLabel: string;
  totpEnabled: boolean; mfaRequired: boolean; recoveryCodesLeft: number;
  can: Record<string, boolean>;
  roles: Record<AdminRole, { label: string; description: string }>;
}
export const adminGetMe = () => http<AdminMe>("/admin/me");
export const adminMfaSetup = () => http<{ secret: string; otpauthUrl: string }>("/admin/mfa/setup", { method: "POST" });
export const adminMfaEnable = (code: string) =>
  http<{ recoveryCodes: string[]; token: string }>("/admin/mfa/enable", { method: "POST", body: JSON.stringify({ code }) });
export const adminNewRecoveryCodes = (code: string) =>
  http<{ recoveryCodes: string[] }>("/admin/mfa/recovery-codes", { method: "POST", body: JSON.stringify({ code }) });
export const adminResetUserMfa = (id: string) => http<{ success: boolean }>(`/admin/users/${id}/reset-mfa`, { method: "POST" });
export const adminSetRole = (id: string, role: AdminRole) =>
  http<AdminUser>(`/admin/users/${id}/role`, { method: "PATCH", body: JSON.stringify({ role }) });

// ── Push notifications ────────────────────────────────────────────────────
export const getPushKey = () => http<{ publicKey: string }>("/push/public-key");
export const savePushSubscription = (subscription: PushSubscriptionJSON) =>
  http<{ success: boolean }>("/push/subscribe", { method: "POST", body: JSON.stringify({ subscription }) });
export const deletePushSubscription = (endpoint: string) =>
  http<{ success: boolean }>("/push/unsubscribe", { method: "POST", body: JSON.stringify({ endpoint }) });
export const sendTestPush = () => http<{ success: boolean }>("/push/test", { method: "POST" });

// ── Trip handover photos + damage claims ──────────────────────────────────
export interface InspectionPhoto { file: string; label: string; }
export interface TripInspection {
  id: string; tripId: string; phase: "check_in" | "check_out"; submittedBy: string; submitterRole: string;
  submitterName?: string; photos: InspectionPhoto[]; odometer?: number | null; fuelLevel?: number | null;
  notes?: string | null; createdAt: string;
}
export interface ClaimEvent { at: string; byId: string; byName: string; role: string; kind: string; text: string; }
export interface DamageClaim {
  id: string; tripId: string; vehicleId: string; filedBy: string; againstUserId?: string | null;
  category: string; description: string; amountRequested: string; amountApproved?: string | null;
  status: string; photos: InspectionPhoto[]; events: ClaimEvent[]; createdAt: string; resolvedAt?: string | null;
  trip?: { id: string; startDate: string; endDate: string; status: string; totalCost: string } | null;
  vehicle?: { id: string; name: string; imageUrl: string } | null;
  filer?: { id: string; name: string; email: string } | null;
  against?: { id: string; name: string; email: string } | null;
  inspections?: TripInspection[];
}
export interface Handover {
  trip: Trip; role: "renter" | "host" | "admin";
  vehicle: { id: string; name: string; imageUrl: string; fuelType: string; locationAddress: string } | null;
  hostName: string | null;
  inspections: TripInspection[]; claims: DamageClaim[]; requiredAngles: string[];
  canCheckIn: boolean; canCheckOut: boolean; canFileClaim: boolean; claimWindowEndsAt: string;
}
export const getHandover = (tripId: string) => http<Handover>(`/trips/${tripId}/handover`);
export async function uploadTripPhoto(tripId: string, file: File): Promise<string> {
  const data = await fileToBase64(file);
  const res = await http<{ file: string }>(`/trips/${tripId}/photos`, { method: "POST", body: JSON.stringify({ data, mimeType: file.type }) });
  return res.file;
}
/** Private trip photos need the auth header, so they're loaded as object URLs. */
export async function tripPhotoUrl(tripId: string, file: string): Promise<string> {
  const res = await fetch(`/api/trips/${tripId}/photos/${file}`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new Error("Could not load the photo");
  return URL.createObjectURL(await res.blob());
}
export const submitInspection = (tripId: string, data: { phase: "check_in" | "check_out"; photos: InspectionPhoto[]; odometer?: number | null; fuelLevel: number; notes?: string }) =>
  http<{ inspection: TripInspection; trip: Trip }>(`/trips/${tripId}/inspections`, { method: "POST", body: JSON.stringify(data) });
export const fileClaim = (tripId: string, data: { category: string; description: string; amountRequested: number; photos: InspectionPhoto[] }) =>
  http<DamageClaim>(`/trips/${tripId}/claims`, { method: "POST", body: JSON.stringify(data) });
export const getMyClaims = () => http<DamageClaim[]>("/claims");
export const getClaim = (id: string) => http<DamageClaim>(`/claims/${id}`);
export const respondToClaim = (id: string, text: string, photos: InspectionPhoto[] = []) =>
  http<DamageClaim>(`/claims/${id}/respond`, { method: "POST", body: JSON.stringify({ text, photos }) });
export const adminGetClaims = (status = "") => http<DamageClaim[]>(`/admin/claims${status ? `?status=${status}` : ""}`);
export const adminGetClaim = (id: string) => http<DamageClaim>(`/admin/claims/${id}`);
export const adminDecideClaim = (id: string, data: { status: string; amountApproved?: number | null; note?: string; notifyParties?: boolean }) =>
  http<DamageClaim>(`/admin/claims/${id}`, { method: "PATCH", body: JSON.stringify(data) });
export const CLAIM_CATEGORIES: Record<string, string> = {
  damage: "Damage", cleaning: "Cleaning", fuel: "Fuel / charge", late_return: "Late return", other: "Other",
};

// ── Promo codes, referrals, credit ────────────────────────────────────────
export interface PromoCode {
  id: string; code: string; description?: string | null; discountType: "percent" | "fixed"; amount: string;
  maxDiscount?: string | null; minTripTotal?: string | null; startsAt?: string | null; endsAt?: string | null;
  maxRedemptions?: number | null; perUserLimit?: number | null; firstTripOnly: boolean; isActive: boolean;
  createdAt?: string; redemptions: number; discountGiven: string;
}
export type PromoInput = Partial<Omit<PromoCode, "id" | "createdAt" | "redemptions" | "discountGiven" | "amount" | "maxDiscount" | "minTripTotal">> & {
  amount?: number | string; maxDiscount?: number | string | null; minTripTotal?: number | string | null;
};
export const adminGetPromos = () => http<PromoCode[]>("/admin/promo-codes");
export const adminCreatePromo = (data: PromoInput) => http<PromoCode>("/admin/promo-codes", { method: "POST", body: JSON.stringify(data) });
export const adminUpdatePromo = (id: string, data: PromoInput) =>
  http<PromoCode>(`/admin/promo-codes/${id}`, { method: "PATCH", body: JSON.stringify(data) });
export const adminDeletePromo = (id: string) => http<{ deleted?: boolean; paused?: boolean }>(`/admin/promo-codes/${id}`, { method: "DELETE" });

export interface CreditEntry { id: string; amount: string; reason: string; note?: string | null; tripId?: string | null; createdAt: string; }
export interface ReferralInfo {
  code: string; link: string; friendDiscount: number; yourReward: number;
  invited: { firstName: string; joinedAt: string; completedTrip: boolean }[];
  earned: string; balance: string;
}
export const getMyReferral = () => http<ReferralInfo>("/me/referral");
export const getMyCredits = () => http<{ balance: string; entries: CreditEntry[] }>("/me/credits");
export const adminGetUserCredits = (id: string) => http<{ balance: string; entries: CreditEntry[] }>(`/admin/users/${id}/credits`);
export const adminAdjustCredit = (id: string, amount: number, note: string) =>
  http<{ balance: string }>(`/admin/users/${id}/credits`, { method: "POST", body: JSON.stringify({ amount, note }) });

// ── Reports ───────────────────────────────────────────────────────────────
export interface Report {
  from: string; to: string;
  summary: {
    grossBookings: number; refunds: number; netRevenue: number; hostEarnings: number; platformRevenue: number;
    serviceFees: number; insurance: number; discounts: number; creditsUsed: number; paidTrips: number;
    tripsByStatus: Record<string, number>; fleetUtilization: number; payoutsOwed: number;
  };
  days: { date: string; bookings: number; revenue: number }[];
  cities: { city: string; cars: number; liveCars: number; trips: number; bookedHours: number; revenue: number; hostEarnings: number; utilization: number }[];
  vehicles: { vehicleId: string; vehicle: string; city: string; host: string; live: boolean; trips: number; bookedHours: number; utilization: number; revenue: number; hostEarnings: number }[];
  hosts: { ownerId: string; userId: string; host: string; email: string; trips: number; earned: number; paid: number; owed: number }[];
}
export const adminGetReport = (from: string, to: string) => http<Report>(`/admin/reports?from=${from}&to=${to}`);
export async function adminDownloadReport(type: string, from: string, to: string) {
  const res = await fetch(`/api/admin/reports/export?type=${type}&from=${from}&to=${to}`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Export failed");
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = `rush-${type}-${from}-to-${to}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export const adminRecordPayout = (ownerId: string, amount: number, reference: string) =>
  http("/admin/payouts", { method: "POST", body: JSON.stringify({ ownerId, amount, reference }) });

// ── Cities ────────────────────────────────────────────────────────────────
export interface CitySummary { slug: string; city: string; state: string; stateCode: string; carCount: number; fromDaily: string | null; }
export interface CityDetail extends CitySummary { types: string[]; vehicles: Vehicle[]; }
export const getCities = () => http<CitySummary[]>("/cities");
export const getCity = (slug: string) => http<CityDetail>(`/cities/${slug}`);

// ── ID checks ─────────────────────────────────────────────────────────────
export const getIdentityStatus = () => http<{ status: string; verifiedAt: string | null; available: boolean }>("/identity/status");
export const startIdentityCheck = () => http<{ url: string }>("/identity/session", { method: "POST" });
export const adminSetIdentity = (userId: string, status: "verified" | "none" | "failed") =>
  http(`/admin/identity/${userId}`, { method: "PATCH", body: JSON.stringify({ status }) });


// ── Car sales ──────────────────────────────────────────────────────────────
export type SaleStatus = "draft" | "available" | "on_hold" | "sold" | "withdrawn";
export interface SaleCar {
  id: string; title: string; year: number; make: string; model: string; trim: string | null;
  vin: string | null; mileage: number | null; bodyType: string | null; fuelType: string | null;
  transmission: string | null; drivetrain: string | null; exteriorColor: string | null; interiorColor: string | null;
  titleStatus: "clean" | "rebuilt" | "salvage"; description: string | null; conditionNotes: string | null;
  features: string[]; images: string[]; location: string | null;
  askingPrice: string; depositAmount: string; status: SaleStatus; holdUntil: string | null; createdAt: string;
}
export const getCarsForSale = () => http<SaleCar[]>('/sales');
export const getCarForSale = (id: string) => http<SaleCar>(`/sales/${id}`);
export interface SaleLeadInput {
  type: "inquiry" | "test_drive"; name: string; email: string; phone?: string; message?: string; preferredDate?: string | null;
}
export const sendSaleLead = (id: string, input: SaleLeadInput) =>
  http<{ id: string }>(`/sales/${id}/leads`, { method: 'POST', body: JSON.stringify(input) });
export const createSaleDepositOrder = (id: string) =>
  http<{ orderId: string }>(`/sales/${id}/deposit/order`, { method: 'POST' });
export const captureSaleDeposit = (id: string, orderId: string) =>
  http<{ status: string; holdUntil?: string }>(`/sales/${id}/deposit/capture`, { method: 'POST', body: JSON.stringify({ orderId }) });
export interface MyCarPurchases {
  requests: { id: string; type: "inquiry" | "test_drive" | "deposit"; status: string; createdAt: string; preferredDate: string | null;
    car: { id: string; title: string; image: string | null; status: SaleStatus } }[];
  deposits: { id: string; saleVehicleId: string; amount: string; status: "held" | "applied" | "refunded"; createdAt: string; refundedAt: string | null }[];
}
export const getMyCarPurchases = () => http<MyCarPurchases>('/me/car-purchases');

export interface AdminSaleCar extends Omit<SaleCar, "title"> {
  title: string; auctionHouse: string | null; lotNumber: string | null; purchaseDate: string | null;
  purchasePrice: string | null; buyerFees: string | null; transportCost: string | null;
  reconCosts: { label: string; amount: number }[];
  soldPrice: string | null; soldAt: string | null; buyerName: string | null; buyerEmail: string | null;
  reconTotal: number; costBasis: number; profit: number; daysInStock: number | null;
  leads?: number; openLeads?: number; heldDeposit?: SaleDepositRow | null;
}
export interface SaleDepositRow { id: string; saleVehicleId: string; leadId: string | null; userId: string | null; amount: string; status: string; createdAt: string; refundedAt: string | null }
export interface SaleLeadRow {
  id: string; saleVehicleId: string; userId: string | null; type: "inquiry" | "test_drive" | "deposit";
  name: string; email: string; phone: string | null; message: string | null; preferredDate: string | null;
  status: "new" | "contacted" | "scheduled" | "won" | "lost"; notes: string | null; createdAt: string;
  car?: { id: string; title: string; status: SaleStatus };
}
export interface AdminSalesData {
  cars: (AdminSaleCar & { leads: number; openLeads: number; heldDeposit: SaleDepositRow | null })[];
  summary: { inStock: number; inventoryCost: number; listedValue: number; soldCount: number; soldRevenue: number;
    soldProfit: number; avgDaysToSell: number | null; openLeads: number };
}
export type AdminSaleInput = Partial<{
  year: number; make: string; model: string; trim: string | null; vin: string | null; mileage: number | null;
  bodyType: string | null; fuelType: string | null; transmission: string | null; drivetrain: string | null;
  exteriorColor: string | null; interiorColor: string | null; titleStatus: "clean" | "rebuilt" | "salvage";
  description: string | null; conditionNotes: string | null; features: string[]; images: string[]; location: string | null;
  askingPrice: number | string; depositAmount: number | string; status: SaleStatus;
  auctionHouse: string | null; lotNumber: string | null; purchaseDate: string | null;
  purchasePrice: number | string | null; buyerFees: number | string | null; transportCost: number | string | null;
  reconCosts: { label: string; amount: number }[];
}>;
export const adminGetSales = () => http<AdminSalesData>('/admin/sales');
export const adminGetSale = (id: string) =>
  http<AdminSaleCar & { leads: SaleLeadRow[]; deposits: SaleDepositRow[] }>(`/admin/sales/${id}`);
export const adminCreateSale = (data: AdminSaleInput) => http<AdminSaleCar>('/admin/sales', { method: 'POST', body: JSON.stringify(data) });
export const adminUpdateSale = (id: string, data: AdminSaleInput) =>
  http<AdminSaleCar>(`/admin/sales/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const adminDeleteSale = (id: string) => http<{ success: boolean }>(`/admin/sales/${id}`, { method: 'DELETE' });
export const adminMarkSold = (id: string, data: { soldPrice: number | string; buyerName: string; buyerEmail?: string; soldAt?: string | null }) =>
  http<AdminSaleCar>(`/admin/sales/${id}/sold`, { method: 'POST', body: JSON.stringify(data) });
export const adminRefundSaleDeposit = (depositId: string, relist = true) =>
  http<{ success: boolean }>(`/admin/sales/deposits/${depositId}/refund`, { method: 'POST', body: JSON.stringify({ relist }) });
export const adminGetSaleLeads = () => http<SaleLeadRow[]>('/admin/sales/leads');
export const adminUpdateSaleLead = (id: string, data: { status?: SaleLeadRow["status"]; notes?: string | null }) =>
  http<SaleLeadRow>(`/admin/sales/leads/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
