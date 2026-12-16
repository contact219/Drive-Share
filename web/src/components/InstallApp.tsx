import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { Download, Share, SquarePlus, X, MoreVertical, Check, Smartphone, Zap, Bell, WifiOff } from "lucide-react";
import {
  AppKind, APPS, useInstallApp, iosBrowser, isMobileDevice,
  installBannerSnoozed, snoozeInstallBanner,
} from "../lib/install";

/* ------------------------------------------------------------------ */
/* Step-by-step guide, for iPhone/iPad (no install button exists)     */
/* and for browsers that haven't offered an install yet.              */
/* ------------------------------------------------------------------ */

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-cyan/15 text-xs font-black text-brand-cyan">{n}</span>
      <span className="text-sm leading-relaxed text-slate-200">{children}</span>
    </li>
  );
}

const Kbd = ({ children }: { children: React.ReactNode }) => (
  <span className="mx-0.5 inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/10 px-1.5 py-0.5 text-xs font-semibold text-white align-middle">{children}</span>
);

export function InstallGuide({ kind, open, onClose }: { kind: AppKind; open: boolean; onClose: () => void }) {
  const { platform, canPrompt, promptInstall, installed } = useInstallApp();
  const app = APPS[kind];
  const icon = kind === "admin" ? "/icons/admin-icon-192.png" : "/icons/icon-192.png";

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const ios = platform === "ios";
  const iosOther = ios && iosBrowser() === "other";

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={`Install ${app.name}`}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-t-3xl border border-white/10 bg-[#0d1119] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl">
        <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white">
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-4">
          <img src={icon} alt="" className="h-16 w-16 rounded-2xl shadow-lg ring-1 ring-white/10" />
          <div>
            <h2 className="text-lg font-black text-white">Install {app.name}</h2>
            <p className="text-sm text-slate-400">
              {kind === "admin" ? "Review listings and documents from your Home Screen." : "Book and manage trips from your Home Screen."}
            </p>
          </div>
        </div>

        {installed ? (
          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
            <Check className="h-5 w-5 shrink-0" /> {app.name} is installed on this device.
          </div>
        ) : canPrompt ? (
          <button
            className="btn-primary mt-6 w-full py-3.5 text-base"
            onClick={async () => { const r = await promptInstall(); if (r !== "unavailable") onClose(); }}
          >
            <Download className="h-5 w-5" /> Install app
          </button>
        ) : ios ? (
          <>
            {iosOther && (
              <p className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                If you don't see "Add to Home Screen", open this page in <b>Safari</b> and follow these steps.
              </p>
            )}
            <ol className="mt-5 space-y-4">
              <Step n={1}>Tap the <Kbd><Share className="h-3.5 w-3.5" /> Share</Kbd> button {iosOther ? "in your browser's menu" : "in Safari's toolbar"}.</Step>
              <Step n={2}>Scroll down and tap <Kbd><SquarePlus className="h-3.5 w-3.5" /> Add to Home Screen</Kbd>.</Step>
              <Step n={3}>Tap <Kbd>Add</Kbd>. {app.name} opens from your Home Screen like any other app.</Step>
            </ol>
          </>
        ) : (
          <ol className="mt-5 space-y-4">
            <Step n={1}>Open your browser menu <Kbd><MoreVertical className="h-3.5 w-3.5" /></Kbd> (top-right in Chrome, bottom in Samsung Internet).</Step>
            <Step n={2}>Tap <Kbd>Install app</Kbd> or <Kbd>Add to Home screen</Kbd>.</Step>
            <Step n={3}>Confirm with <Kbd>Install</Kbd>.</Step>
          </ol>
        )}

        <div className="mt-6 grid grid-cols-3 gap-2 text-center text-[11px] text-slate-400">
          <div className="rounded-xl bg-white/5 p-2.5"><Zap className="mx-auto mb-1 h-4 w-4 text-brand-cyan" />Opens instantly</div>
          <div className="rounded-xl bg-white/5 p-2.5"><Smartphone className="mx-auto mb-1 h-4 w-4 text-brand-cyan" />Full screen</div>
          <div className="rounded-xl bg-white/5 p-2.5">{kind === "admin" ? <Bell className="mx-auto mb-1 h-4 w-4 text-brand-cyan" /> : <WifiOff className="mx-auto mb-1 h-4 w-4 text-brand-cyan" />}{kind === "admin" ? "Always at hand" : "No app store"}</div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ */
/* Button: one tap installs where the browser allows it, otherwise    */
/* it opens the guide.                                                 */
/* ------------------------------------------------------------------ */

export function useInstallAction(kind: AppKind) {
  const install = useInstallApp();
  const [guideOpen, setGuideOpen] = useState(false);
  const start = async () => {
    if (install.canPrompt) {
      const r = await install.promptInstall();
      if (r !== "unavailable") return;
    }
    setGuideOpen(true);
  };
  const guide = <InstallGuide kind={kind} open={guideOpen} onClose={() => setGuideOpen(false)} />;
  return { ...install, start, guide };
}

/* ------------------------------------------------------------------ */
/* Banner for riders and hosts on phones.                              */
/* ------------------------------------------------------------------ */

const HIDE_ON = ["/admin", "/checkout", "/login", "/reset-password", "/forgot-password"];

export function InstallBanner() {
  const loc = useLocation();
  const { installed, canPrompt, platform, start, guide } = useInstallAction("rider");
  const [visible, setVisible] = useState(false);

  const hiddenHere = HIDE_ON.some((p) => loc.pathname.startsWith(p));

  useEffect(() => {
    if (installed || hiddenHere || !isMobileDevice() || installBannerSnoozed()) { setVisible(false); return; }
    // Give people a moment to see the page before asking.
    const t = setTimeout(() => setVisible(true), 2500);
    return () => clearTimeout(t);
  }, [installed, hiddenHere, canPrompt]);

  // Only show on iPhone/iPad (always installable via Safari) or when the browser has offered an install.
  const show = visible && (canPrompt || platform === "ios");

  const dismiss = () => { snoozeInstallBanner(); setVisible(false); };

  return (
    <>
      {show && (
        <div className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-md animate-[slideUp_.35s_ease-out] md:hidden" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0d1119]/95 p-3 pr-2 shadow-2xl backdrop-blur-xl">
            <img src="/icons/icon-192.png" alt="" className="h-12 w-12 shrink-0 rounded-xl ring-1 ring-white/10" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-white">Get the Rush app</div>
              <div className="truncate text-xs text-slate-400">Faster booking, right from your Home Screen</div>
            </div>
            <button onClick={async () => { await start(); snoozeInstallBanner(); setVisible(false); }} className="btn-primary shrink-0 px-4 py-2 text-xs">
              {platform === "ios" ? "How to" : "Install"}
            </button>
            <button onClick={dismiss} aria-label="Not now" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-white/10 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
      {guide}
    </>
  );
}
