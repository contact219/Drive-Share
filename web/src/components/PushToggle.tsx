import { useState } from "react";
import { Bell, BellOff, Loader2, Smartphone } from "lucide-react";
import { usePush } from "../lib/push";

/** Card that turns phone / desktop push notifications on or off for this device. */
export default function PushToggle({ compact = false }: { compact?: boolean }) {
  const { state, error, enable, disable, test } = usePush();
  const [sent, setSent] = useState(false);

  const text: Record<string, string> = {
    unsupported: "This browser can't show notifications. Try Chrome, Edge or Safari, or install the app.",
    "needs-install": "On iPhone, add Rush to your Home Screen first (Share → Add to Home Screen), then open it from there to turn on notifications.",
    blocked: "Notifications are blocked for this site. Allow them in your browser or phone settings, then come back.",
    off: "Get booking requests, trip reminders and messages instantly on this device.",
    on: "Notifications are on for this device.",
    loading: "Checking this device…",
  };

  return (
    <div className={`rounded-2xl border border-white/10 bg-white/[0.03] ${compact ? "p-3" : "p-5"}`}>
      <div className="flex items-start gap-3">
        {state === "needs-install" ? <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-brand-cyan" />
          : state === "on" ? <Bell className="mt-0.5 h-5 w-5 shrink-0 text-brand-cyan" />
          : <BellOff className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />}
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">Push notifications</div>
          <p className="mt-0.5 text-xs text-slate-400">{text[state]}</p>
          {error && <p className="mt-1 text-xs text-red-300">{error}</p>}
          {(state === "off" || state === "on" || state === "loading") && (
            <div className="mt-3 flex flex-wrap gap-2">
              {state === "on" ? (
                <>
                  <button onClick={disable} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5">Turn off</button>
                  <button onClick={async () => { await test(); setSent(true); setTimeout(() => setSent(false), 4000); }}
                    className="rounded-lg border border-brand-cyan/30 bg-brand-cyan/10 px-3 py-1.5 text-xs font-semibold text-brand-cyan">
                    {sent ? "Sent ✓" : "Send a test"}
                  </button>
                </>
              ) : (
                <button onClick={enable} disabled={state === "loading"} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-grad px-3 py-1.5 text-xs font-bold text-ink-900 disabled:opacity-60">
                  {state === "loading" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bell className="h-3.5 w-3.5" />} Turn on
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
