import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { X, ArrowRight, ArrowLeft, Compass } from "lucide-react";
import { useAuth } from "../lib/auth";

/**
 * First-sign-in walkthroughs. Each step points at an element marked with
 * data-tour="…"; when that element isn't on screen (a phone layout, a page
 * that doesn't have it) the step shows as a centred card instead, or is
 * skipped if it's marked optional. Each role's tour shows once per user and
 * can be replayed from the Help page.
 */
export type TourRole = "renter" | "host" | "admin";
type Step = { target?: string; title: string; body: string; optional?: boolean };

const VERSION = 1;

export const TOURS: Record<TourRole, { home: string; steps: Step[] }> = {
  renter: {
    home: "/",
    steps: [
      { title: "Welcome to Rush", body: "Rent cars from local hosts by the hour or the day, or buy an inspected car from Rush. Here's a 30-second look around." },
      { target: "home-search", optional: true, title: "Find a car", body: "Enter where and when you need a car. You'll see every car available for those times, with the full price up front." },
      { target: "nav-browse", title: "Browse all cars", body: "Filter by type, price, seats or electric, and save favourites with the heart." },
      { target: "nav-buy", title: "Buy a car", body: "Cars Rush has bought and reconditioned. Ask a question, book a test drive, or hold one with a refundable deposit." },
      { target: "nav-trips", title: "Your trips", body: "Upcoming and past bookings. At pickup and return you'll take a few photos of the car here, which protects you if there's a dispute." },
      { target: "nav-bell", title: "Notifications", body: "Booking confirmations, host messages and reminders show up here, and by email." },
      { target: "nav-profile", title: "Your profile", body: "Add your driver's license, verify your identity, share your invite link, and reopen these guides from Help & guides." },
    ],
  },
  host: {
    home: "/host/dashboard",
    steps: [
      { title: "Your host dashboard", body: "Everything about the cars you share: listings, earnings and bookings. A quick tour." },
      { target: "host-add", title: "Add a car", body: "List a car in a few minutes. Set an hourly and a daily rate, upload photos and your registration and insurance. Our team reviews each listing before it goes live." },
      { target: "host-stats", title: "Your numbers", body: "How many cars are live, what you've earned, and how quickly you reply to renters. A high response rate helps your cars rank higher." },
      { target: "host-listings", optional: true, title: "Your listings", body: "Pause a car when you need it, or turn it back on. A car is paused automatically if its registration or insurance expires, so keep your documents up to date." },
      { target: "host-bookings", title: "Incoming bookings", body: "Approve or decline requests here. At pickup and return, you and the renter each take photos of the car. If there's damage, use Photos & claims on the booking within the claim window." },
      { target: "nav-profile", title: "Help is always here", body: "Open your profile and choose Help & guides for answers to common questions, or to watch this tour again." },
    ],
  },
  admin: {
    home: "/admin",
    steps: [
      { title: "Welcome to Rush Admin", body: "This is where the platform runs: users, cars, trips, money and car sales. Here's where everything is." },
      { target: "admin-nav", title: "The menu", body: "Sections are grouped by job. You only see the areas your admin role allows. A number next to an item means something is waiting for you." },
      { target: "admin-tasks", optional: true, title: "Needs your attention", body: "Your to-do list: listings to review, documents to check, claims, and buyers to call back. Click any line to go straight there." },
      { target: "admin-search", title: "Search everything", body: "Find any user, car or trip by name, email, plate or ID." },
      { target: "nav-sales", optional: true, title: "Car sales", body: "Add cars bought at auction with their purchase and reconditioning costs, publish them for sale, and follow up on buyer questions, test drives and deposits. Profit is worked out for you." },
      { target: "nav-config", optional: true, title: "Config", body: "Fees, deposits, claim windows, referral rewards and other platform settings. Changes apply immediately, so check them twice." },
      { target: "admin-help", title: "Help & guides", body: "Step-by-step answers for every admin task, and a button to replay this tour." },
    ],
  },
};

const seenKey = (role: TourRole, userId: string) => `rush-tour:${role}:v${VERSION}:${userId}`;

export function tourSeen(role: TourRole, userId?: string | null) {
  if (!userId) return true;
  try { return localStorage.getItem(seenKey(role, userId)) === "1"; } catch { return true; }
}
function markSeen(role: TourRole, userId: string) {
  try { localStorage.setItem(seenKey(role, userId), "1"); } catch { /* private mode */ }
}

/** Sends the user to the tour's page with ?tour=<role>, which starts it. */
export function useReplayTour() {
  const nav = useNavigate();
  return useCallback((role: TourRole) => nav(`${TOURS[role].home}?tour=${role}`), [nav]);
}

/** The first matching element that is actually laid out (desktop and mobile copies may both exist). */
function findTarget(name?: string): HTMLElement | null {
  if (!name) return null;
  const all = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`));
  return all.find((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
  }) ?? null;
}

export default function GuideTour({ role, ready = true }: { role: TourRole; ready?: boolean }) {
  const { user } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const [active, setActive] = useState(false);
  const [i, setI] = useState(0);
  const [steps, setSteps] = useState<Step[]>([]);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const forced = new URLSearchParams(loc.search).get("tour") === role;

  // Start once the page has rendered its targets.
  useEffect(() => {
    if (!user || !ready || active) return;
    if (!forced && tourSeen(role, user.id)) return;
    const t = setTimeout(() => {
      setSteps(TOURS[role].steps.filter((s) => !s.optional || findTarget(s.target)));
      setI(0);
      setActive(true);
    }, 600);
    return () => clearTimeout(t);
  }, [user, ready, forced, role, active]);

  const finish = useCallback(() => {
    if (user) markSeen(role, user.id);
    setActive(false);
    if (forced) {
      const q = new URLSearchParams(loc.search); q.delete("tour");
      nav({ pathname: loc.pathname, search: q.toString() }, { replace: true });
    }
  }, [user, role, forced, loc.pathname, loc.search, nav]);

  const step = active ? steps[i] : undefined;

  // Keep the highlight on its element as the page scrolls or resizes.
  useLayoutEffect(() => {
    if (!step) return;
    const el = findTarget(step.target);
    if (el) el.scrollIntoView({ block: "center", behavior: "smooth" });
    const update = () => setRect(findTarget(step.target)?.getBoundingClientRect() ?? null);
    update();
    const t = setTimeout(update, 350);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => { clearTimeout(t); window.removeEventListener("resize", update); window.removeEventListener("scroll", update, true); };
  }, [step]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") setI((n) => (n < steps.length - 1 ? n + 1 : n));
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, steps.length, finish]);

  if (!step) return null;
  const last = i === steps.length - 1;
  const pad = 6;
  const vw = window.innerWidth, vh = window.innerHeight;
  const cardW = Math.min(340, vw - 24);

  // Card goes below the target, or above it when there's no room, or centred when there's no target.
  let cardStyle: React.CSSProperties = { left: (vw - cardW) / 2, top: "50%", transform: "translateY(-50%)", width: cardW };
  if (rect) {
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - cardW / 2), vw - cardW - 12);
    const below = rect.bottom + pad + 12;
    cardStyle = below + 220 < vh
      ? { left, top: below, width: cardW }
      : { left, bottom: Math.max(12, vh - rect.top + pad + 12), width: cardW };
    // A tall target such as a sidebar: put the card beside it.
    if (rect.height > vh * 0.5 && rect.right + cardW + 24 < vw) cardStyle = { left: rect.right + 16, top: Math.max(12, rect.top + 40), width: cardW };
  }

  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body">
      {rect ? (
        <div className="pointer-events-none fixed rounded-xl ring-2 ring-brand-cyan transition-all duration-300"
          style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: "0 0 0 9999px rgba(3,6,12,0.72)" }} />
      ) : <div className="fixed inset-0 bg-[rgba(3,6,12,0.72)]" />}
      <div className="fixed rounded-2xl border border-white/15 bg-[#11161f] p-5 text-left shadow-2xl" style={cardStyle}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-brand-cyan">
            <Compass className="h-3.5 w-3.5" /> {i + 1} of {steps.length}
          </div>
          <button onClick={finish} aria-label="Close tour" className="-m-1 rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white"><X className="h-4 w-4" /></button>
        </div>
        <h2 id="tour-title" className="mt-2 text-base font-bold text-white">{step.title}</h2>
        <p id="tour-body" className="mt-1.5 text-sm leading-relaxed text-slate-300">{step.body}</p>
        <div className="mt-4 flex items-center justify-between">
          <button onClick={finish} className="text-xs text-slate-400 hover:text-white">{last ? "" : "Skip tour"}</button>
          <div className="flex gap-2">
            {i > 0 && (
              <button onClick={() => setI(i - 1)} className="flex items-center gap-1 rounded-xl px-3 py-2 text-sm text-slate-300 hover:bg-white/5"><ArrowLeft className="h-4 w-4" /> Back</button>
            )}
            <button autoFocus onClick={() => (last ? finish() : setI(i + 1))}
              className="flex items-center gap-1 rounded-xl bg-brand-cyan px-4 py-2 text-sm font-bold text-ink-900 hover:opacity-90">
              {last ? "Done" : <>Next <ArrowRight className="h-4 w-4" /></>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
