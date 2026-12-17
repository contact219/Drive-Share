import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Loader2, X, Search, CheckCircle2, AlertTriangle, Info } from "lucide-react";

// ── Layout ────────────────────────────────────────────────────────────────

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-white">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <div className={`rounded-2xl border border-white/10 bg-white/[0.03] ${className}`}>{children}</div>;
}

// ── Buttons ───────────────────────────────────────────────────────────────

type ButtonVariant = "primary" | "secondary" | "danger" | "success" | "ghost";
const BUTTON: Record<ButtonVariant, string> = {
  primary: "bg-brand-cyan text-ink-900 hover:bg-cyan-300",
  secondary: "border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10",
  danger: "bg-red-500/15 text-red-300 hover:bg-red-500/25",
  success: "bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25",
  ghost: "text-slate-400 hover:bg-white/5 hover:text-white",
};

export function Button({
  variant = "secondary", size = "md", loading, icon: Icon, children, className = "", ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant; size?: "sm" | "md"; loading?: boolean; icon?: React.ComponentType<{ className?: string }>;
}) {
  const sizing = size === "sm" ? "px-2.5 py-1.5 text-xs gap-1.5 rounded-lg" : "px-4 py-2 text-sm gap-2 rounded-xl";
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={`inline-flex items-center justify-center font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${sizing} ${BUTTON[variant]} ${className}`}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} /> : null}
      {children}
    </button>
  );
}

// ── Status pills ──────────────────────────────────────────────────────────

const TONES = {
  green: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/20",
  amber: "bg-amber-500/15 text-amber-300 ring-amber-500/20",
  red: "bg-red-500/15 text-red-300 ring-red-500/20",
  cyan: "bg-brand-cyan/15 text-brand-cyan ring-brand-cyan/20",
  slate: "bg-white/5 text-slate-400 ring-white/10",
  violet: "bg-violet-500/15 text-violet-300 ring-violet-500/20",
};
export type Tone = keyof typeof TONES;

const STATUS_TONE: Record<string, Tone> = {
  approved: "green", active: "green", live: "green", completed: "slate", verified: "green",
  pending: "amber", review: "amber", upcoming: "cyan", expiring: "amber",
  rejected: "red", cancelled: "red", expired: "red", refunded: "violet",
  paused: "slate", hidden: "slate", inactive: "slate",
  awaiting_payment: "amber", declined: "red", open: "amber", under_review: "cyan", denied: "red", paid: "green", closed: "slate", failed: "red",
  draft: "slate", available: "green", on_hold: "amber", sold: "violet", withdrawn: "slate", held: "amber", applied: "green",
  new: "cyan", contacted: "cyan", scheduled: "amber", won: "green", lost: "slate",
};

export function Pill({ tone = "slate", children, icon: Icon }: { tone?: Tone; children: React.ReactNode; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONES[tone]}`}>
      {Icon && <Icon className="h-3 w-3" />}
      {children}
    </span>
  );
}

export function StatusPill({ status, label }: { status: string | null | undefined; label?: string }) {
  const s = (status || "unknown").toLowerCase();
  return <Pill tone={STATUS_TONE[s] ?? "slate"}>{label ?? s.charAt(0).toUpperCase() + s.slice(1)}</Pill>;
}

// ── Inputs ────────────────────────────────────────────────────────────────

export function SearchInput({ value, onChange, placeholder = "Search…", className = "" }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-white/10 bg-white/5 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none focus:border-brand-cyan/60 focus:ring-2 focus:ring-brand-cyan/15"
      />
    </div>
  );
}

export function Field({ label, hint, error, children, className = "" }: { label: React.ReactNode; hint?: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-300">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-red-300">{error}</span>}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-brand-cyan/60 focus:ring-2 focus:ring-brand-cyan/15 [&>option]:bg-[#0d1117]";

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition disabled:opacity-50 ${checked ? "bg-emerald-500" : "bg-white/15"}`}
    >
      <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition ${checked ? "translate-x-4" : "translate-x-0.5"}`} />
    </button>
  );
}

// ── Tabs / segmented filter ───────────────────────────────────────────────

export function Tabs<T extends string>({ value, onChange, options }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[];
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            value === o.value ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
          }`}
        >
          {o.label}
          {o.count !== undefined && (
            <span className={`rounded-full px-1.5 text-[10px] ${value === o.value ? "bg-brand-cyan text-ink-900" : "bg-white/10 text-slate-300"}`}>{o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

// ── Feedback states ───────────────────────────────────────────────────────

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center py-16 ${className}`}>
      <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, body, action }: { icon: React.ComponentType<{ className?: string }>; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-3 rounded-2xl bg-white/5 p-3"><Icon className="h-6 w-6 text-slate-400" /></div>
      <p className="font-semibold text-slate-200">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-slate-500">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ error }: { error: unknown }) {
  if (!error) return null;
  const msg = error instanceof Error ? error.message : String(error);
  return (
    <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {msg}
    </div>
  );
}

// ── Overlays ──────────────────────────────────────────────────────────────

function useEscape(onClose: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
}

export function Modal({ title, onClose, children, footer, size = "md" }: {
  title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; size?: "md" | "lg" | "xl";
}) {
  useEscape(onClose);
  const width = size === "xl" ? "max-w-4xl" : size === "lg" ? "max-w-2xl" : "max-w-md";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative flex max-h-[90vh] w-full ${width} flex-col rounded-2xl border border-white/15 bg-[#0d1117] shadow-2xl`}>
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h3 className="text-base font-bold text-white">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-white/10 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function Drawer({ title, subtitle, onClose, children, footer }: {
  title: string; subtitle?: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode;
}) {
  useEscape(onClose);
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="absolute bottom-0 right-0 top-0 flex w-full max-w-xl flex-col border-l border-white/10 bg-[#0d1117] shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-white">{title}</h3>
            {subtitle && <div className="mt-0.5 text-xs text-slate-400">{subtitle}</div>}
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-white/10 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

// ── Toasts + confirm dialog ───────────────────────────────────────────────

type Toast = { id: number; kind: "success" | "error" | "info"; message: string };
type ConfirmOpts = { title: string; body?: React.ReactNode; confirmLabel?: string; danger?: boolean };

const AdminUiContext = createContext<{
  toast: (message: string, kind?: Toast["kind"]) => void;
  confirm: (opts: ConfirmOpts) => Promise<boolean>;
} | null>(null);

export function AdminUiProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pending, setPending] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);

  const toast = useCallback((message: string, kind: Toast["kind"] = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3500);
  }, []);

  const confirm = useCallback((opts: ConfirmOpts) => new Promise<boolean>((resolve) => setPending({ ...opts, resolve })), []);
  const settle = (v: boolean) => { pending?.resolve(v); setPending(null); };

  return (
    <AdminUiContext.Provider value={{ toast, confirm }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`pointer-events-auto flex items-start gap-2 rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur ${
            t.kind === "error" ? "border-red-500/30 bg-red-950/90 text-red-100"
              : t.kind === "info" ? "border-white/15 bg-[#111827]/95 text-slate-100"
              : "border-emerald-500/30 bg-emerald-950/90 text-emerald-100"}`}>
            {t.kind === "error" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : t.kind === "info" ? <Info className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
      {pending && (
        <Modal
          title={pending.title}
          onClose={() => settle(false)}
          footer={<>
            <Button onClick={() => settle(false)}>Cancel</Button>
            <Button variant={pending.danger ? "danger" : "primary"} onClick={() => settle(true)} autoFocus>{pending.confirmLabel ?? "Confirm"}</Button>
          </>}
        >
          <div className="text-sm text-slate-300">{pending.body}</div>
        </Modal>
      )}
    </AdminUiContext.Provider>
  );
}

export function useAdminUi() {
  const ctx = useContext(AdminUiContext);
  if (!ctx) throw new Error("useAdminUi must be used inside AdminUiProvider");
  return ctx;
}

// ── Formatting ────────────────────────────────────────────────────────────

/** Formats a calendar date stored as UTC midnight (e.g. document expiry) without shifting it a day. */
export function fmtDay(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export function fmtDate(iso?: string | null, withTime = false) {
  if (!iso) return "—";
  const d = new Date(iso);
  return withTime
    ? d.toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function timeAgo(iso?: string | null) {
  if (!iso) return "—";
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24); if (d < 30) return `${d}d ago`;
  return fmtDate(iso);
}

export function errMsg(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong";
}
