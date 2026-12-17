import { useEffect, useId, useRef, useState } from "react";
import { HelpCircle } from "lucide-react";

/**
 * A small "?" next to a label that explains it. Opens on hover, keyboard focus
 * or tap, closes on Escape or a tap elsewhere; screen readers get the text as
 * the button's description.
 */
export default function Tip({ children, label = "More info", side = "top", className = "" }: {
  children: React.ReactNode; label?: string; side?: "top" | "bottom"; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown); };
  }, [open]);

  return (
    <span ref={ref} className={`relative inline-flex align-middle ${className}`}
      onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" aria-label={label} aria-describedby={id} aria-expanded={open}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}
        onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-slate-500 transition hover:text-brand-cyan focus:text-brand-cyan focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan/40">
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      <span id={id} role="tooltip"
        className={`pointer-events-none absolute left-1/2 z-[60] w-64 -translate-x-1/2 rounded-xl border border-white/15 bg-[#11161f] px-3 py-2.5 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-slate-200 shadow-2xl transition duration-150 ${
          side === "top" ? "bottom-full mb-2" : "top-full mt-2"} ${open ? "visible opacity-100" : "invisible opacity-0"}`}>
        {children}
      </span>
    </span>
  );
}
