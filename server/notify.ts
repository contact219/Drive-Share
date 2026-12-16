/**
 * One call to reach a user: an in-app notification, a push to every device
 * they've turned notifications on for, and (optionally) an email.
 */
import webpush from "web-push";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "./db";
import { pushSubscriptions, users } from "@shared/schema";
import { storage } from "./storage";
import { getInternal, setInternal } from "./platform";
import { sendNotificationEmail } from "./email";

let vapid: { publicKey: string; privateKey: string } | null = null;

/** Creates the push signing keys on first start and keeps them in the database. */
export async function initPush(): Promise<void> {
  let keys = await getInternal<{ publicKey: string; privateKey: string }>("vapid");
  if (!keys?.publicKey || !keys?.privateKey) {
    keys = webpush.generateVAPIDKeys();
    await setInternal("vapid", keys);
    console.log("Generated push notification keys");
  }
  vapid = keys;
  const contact = process.env.APP_BASE_URL?.startsWith("https://") ? process.env.APP_BASE_URL : "mailto:support@rush-enterprise.com";
  webpush.setVapidDetails(contact, keys.publicKey, keys.privateKey);
}

export function pushPublicKey(): string | null {
  return vapid?.publicKey ?? null;
}

export async function saveSubscription(userId: string, sub: { endpoint: string; keys: { p256dh: string; auth: string } }, userAgent?: string) {
  await db
    .insert(pushSubscriptions)
    .values({ userId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, userAgent: userAgent?.slice(0, 300) })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId, p256dh: sub.keys.p256dh, auth: sub.keys.auth } });
}

export async function removeSubscription(endpoint: string, userId: string) {
  await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, userId)));
}

export interface Message {
  type: string;
  title: string;
  body: string;
  /** Path inside the app to open, e.g. /trips */
  link?: string;
  /** Also send an email (when email is set up and the user allows it). */
  email?: boolean;
}

async function pushTo(userIds: string[], msg: Message) {
  if (!vapid || userIds.length === 0) return;
  const subs = await db.select().from(pushSubscriptions).where(inArray(pushSubscriptions.userId, userIds));
  const payload = JSON.stringify({ title: msg.title, body: msg.body, url: msg.link || "/", tag: msg.type });
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24 });
    } catch (err: any) {
      // The device unsubscribed or the subscription expired: forget it.
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, s.id)).catch(() => {});
      } else {
        console.error("Push failed:", err?.statusCode || err?.message || err);
      }
    }
  }));
}

/** Notify one user. Never throws: a failed notification must not break the action that triggered it. */
export async function notify(userId: string, msg: Message): Promise<void> {
  try {
    await storage.createNotification({ userId, type: msg.type, title: msg.title, body: msg.body, link: msg.link });
  } catch (err) {
    console.error("Failed to store notification:", err);
  }
  const [u] = await db.select({ email: users.email, name: users.name, prefs: users.notificationPrefs }).from(users).where(eq(users.id, userId)).catch(() => []);
  if (u?.prefs?.push !== false) await pushTo([userId], msg).catch(() => {});
  if (msg.email && u?.email && u.prefs?.email !== false) {
    sendNotificationEmail(u.email, u.name, msg.title, msg.body, msg.link).catch((err) => console.error("Notification email failed:", err?.message || err));
  }
}

export type AdminPermission = "operations" | "support" | "finance";

/** Notify every admin who handles this kind of work (super admins always included). */
export async function notifyAdmins(permission: AdminPermission, msg: Message): Promise<void> {
  try {
    const admins = await db
      .select({ id: users.id, role: users.adminRole })
      .from(users)
      .where(and(eq(users.isAdmin, true), isNotNull(users.id)));
    const ids = admins.filter((a) => !a.role || a.role === "super" || a.role === permission).map((a) => a.id);
    await Promise.all(ids.map((id) => notify(id, msg)));
  } catch (err) {
    console.error("Failed to notify admins:", err);
  }
}
