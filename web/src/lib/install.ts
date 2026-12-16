import { useCallback, useEffect, useState } from "react";

/** The browser's install offer (Chrome, Edge, Samsung Internet and other Android browsers). */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window { __rushInstallPrompt?: InstallPromptEvent | null }
  interface Navigator { standalone?: boolean }
}

export type AppKind = "rider" | "admin";

export const APPS: Record<AppKind, { name: string; manifest: string; appleIcon: string }> = {
  rider: { name: "Rush", manifest: "/manifest.webmanifest", appleIcon: "/icons/apple-touch-icon.png" },
  admin: { name: "Rush Admin", manifest: "/admin.webmanifest", appleIcon: "/icons/admin-apple-touch-icon.png" },
};

export type Platform = "ios" | "android" | "desktop";

export function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac, so check for touch as well.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

/** True for phones and tablets (touch-first devices), where the install prompts are shown. */
export function isMobileDevice() {
  if (typeof window === "undefined") return false;
  const p = detectPlatform();
  return p === "ios" || p === "android" || window.matchMedia("(pointer: coarse) and (max-width: 1024px)").matches;
}

/** True when the page is already running as an installed app. */
export function isRunningInstalled() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches
    || window.matchMedia("(display-mode: fullscreen)").matches
    || navigator.standalone === true;
}

/** iOS only lets Safari (and, on iOS 16.4+, Chrome/Edge via the Share menu) add to the Home Screen. */
export function iosBrowser(): "safari" | "other" {
  const ua = navigator.userAgent;
  return /CriOS|FxiOS|EdgiOS|OPiOS|GSA|Instagram|FBAN|FBAV|Line\//.test(ua) ? "other" : "safari";
}

/**
 * Points the page at the right app manifest and Home Screen icon as the user moves between the
 * marketplace and the admin console (the server already does this on a full page load).
 */
export function useAppManifest(kind: AppKind) {
  useEffect(() => {
    const app = APPS[kind];
    const set = (selector: string, rel: string, href: string) => {
      let el = document.head.querySelector<HTMLLinkElement>(selector);
      if (!el) { el = document.createElement("link"); el.rel = rel; document.head.appendChild(el); }
      if (el.getAttribute("href") !== href) el.setAttribute("href", href);
    };
    set('link[rel="manifest"]', "manifest", app.manifest);
    set('link[rel="apple-touch-icon"]', "apple-touch-icon", app.appleIcon);
    let title = document.head.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]');
    if (!title) { title = document.createElement("meta"); title.name = "apple-mobile-web-app-title"; document.head.appendChild(title); }
    title.content = app.name;
  }, [kind]);
}

export function useInstallApp() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(() =>
    typeof window !== "undefined" ? window.__rushInstallPrompt ?? null : null);
  const [installed, setInstalled] = useState(isRunningInstalled);
  const [platform] = useState(detectPlatform);

  useEffect(() => {
    const onReady = () => setPromptEvent(window.__rushInstallPrompt ?? null);
    const onInstalled = () => { setInstalled(true); setPromptEvent(null); };
    window.addEventListener("rush:installable", onReady);
    window.addEventListener("rush:installed", onInstalled);
    const mq = window.matchMedia("(display-mode: standalone)");
    const onMode = () => setInstalled(isRunningInstalled());
    mq.addEventListener?.("change", onMode);
    return () => {
      window.removeEventListener("rush:installable", onReady);
      window.removeEventListener("rush:installed", onInstalled);
      mq.removeEventListener?.("change", onMode);
    };
  }, []);

  /** Shows the browser's own install dialog. Returns false when the browser can't, so the caller shows instructions. */
  const promptInstall = useCallback(async (): Promise<"accepted" | "dismissed" | "unavailable"> => {
    const ev = window.__rushInstallPrompt;
    if (!ev) return "unavailable";
    // The browser's offer can only be used once: clear it everywhere before using it.
    window.__rushInstallPrompt = null;
    window.dispatchEvent(new Event("rush:installable"));
    try {
      await ev.prompt();
      const { outcome } = await ev.userChoice;
      if (outcome === "accepted") setInstalled(true);
      return outcome;
    } catch {
      return "unavailable";
    }
  }, []);

  return { canPrompt: !!promptEvent, installed, platform, promptInstall };
}

const DISMISS_KEY = "rush_install_dismissed_at";
const SNOOZE_DAYS = 14;

export function installBannerSnoozed() {
  const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
  return Date.now() - at < SNOOZE_DAYS * 86_400_000;
}

export function snoozeInstallBanner() {
  localStorage.setItem(DISMISS_KEY, String(Date.now()));
}
