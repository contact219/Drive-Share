import { useCallback, useEffect, useState } from "react";
import { getPushKey, savePushSubscription, deletePushSubscription, sendTestPush } from "./api";

export type PushState = "unsupported" | "needs-install" | "blocked" | "off" | "on" | "loading";

const isIOS = () => typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true);

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function registration() {
  if (!("serviceWorker" in navigator)) return null;
  return (await navigator.serviceWorker.getRegistration()) ?? navigator.serviceWorker.register("/sw.js");
}

/** Push notifications on this device: current state plus turn on / off. */
export function usePush() {
  const [state, setState] = useState<PushState>("loading");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      // iPhone only supports web push from an installed (Home Screen) app.
      setState(isIOS() && !isStandalone() ? "needs-install" : "unsupported");
      return;
    }
    if (Notification.permission === "denied") { setState("blocked"); return; }
    try {
      const reg = await registration();
      const sub = await reg?.pushManager.getSubscription();
      setState(sub && Notification.permission === "granted" ? "on" : "off");
    } catch {
      setState("off");
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const enable = useCallback(async () => {
    setError("");
    setState("loading");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { setState(permission === "denied" ? "blocked" : "off"); return; }
      const reg = await registration();
      if (!reg) throw new Error("This browser can't receive notifications");
      await navigator.serviceWorker.ready;
      const { publicKey } = await getPushKey();
      const existing = await reg.pushManager.getSubscription();
      const sub = existing ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
      await savePushSubscription(sub.toJSON());
      setState("on");
    } catch (e: any) {
      setError(e?.message || "Couldn't turn on notifications");
      await refresh();
    }
  }, [refresh]);

  const disable = useCallback(async () => {
    setError("");
    setState("loading");
    try {
      const reg = await registration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await deletePushSubscription(sub.endpoint).catch(() => {});
        await sub.unsubscribe();
      }
    } finally {
      await refresh();
    }
  }, [refresh]);

  const test = useCallback(() => sendTestPush(), []);

  return { state, error, enable, disable, test };
}
