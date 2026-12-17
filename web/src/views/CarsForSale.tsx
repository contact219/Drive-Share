import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";
import {
  ArrowLeft, BadgeCheck, CalendarDays, Car, CheckCircle2, Clock, Fuel, Gauge, Loader2, MapPin, MessageSquare,
  Palette, Search, Settings2, ShieldCheck, Tag, AlertCircle, Lock,
} from "lucide-react";
import {
  getCarsForSale, getCarForSale, sendSaleLead, createSaleDepositOrder, captureSaleDeposit, getPayPalClientId,
  type SaleCar,
} from "../lib/api";
import { useAuth } from "../lib/auth";
import { money, titleCase } from "../lib/format";
import Tip from "../components/Tip";

const BODY_TYPES = ["sedan", "suv", "truck", "coupe", "hatchback", "van", "convertible", "wagon"];
const TITLE_LABEL: Record<SaleCar["titleStatus"], string> = { clean: "Clean title", rebuilt: "Rebuilt title", salvage: "Salvage title" };
const miles = (n: number | null) => (n == null ? "—" : `${n.toLocaleString()} mi`);
const shortDate = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });

// ── List ───────────────────────────────────────────────────────────────────
export default function CarsForSale() {
  const { data: cars = [], isLoading, error } = useQuery({ queryKey: ["cars-for-sale"], queryFn: getCarsForSale });
  const [q, setQ] = useState("");
  const [body, setBody] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<"newest" | "price-asc" | "price-desc" | "miles">("newest");

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = cars.filter((c) =>
      (!t || c.title.toLowerCase().includes(t)) &&
      (!body || c.bodyType === body) &&
      (!maxPrice || Number(c.askingPrice) <= Number(maxPrice)));
    const by = {
      newest: (a: SaleCar, b: SaleCar) => +new Date(b.createdAt) - +new Date(a.createdAt),
      "price-asc": (a: SaleCar, b: SaleCar) => Number(a.askingPrice) - Number(b.askingPrice),
      "price-desc": (a: SaleCar, b: SaleCar) => Number(b.askingPrice) - Number(a.askingPrice),
      miles: (a: SaleCar, b: SaleCar) => (a.mileage ?? 1e9) - (b.mileage ?? 1e9),
    }[sort];
    return [...list].sort(by);
  }, [cars, q, body, maxPrice, sort]);

  return (
    <div className="container-rush py-10">
      <span className="chip border-brand-cyan/30 bg-brand-cyan/10 text-brand-cyan">Rush Certified Sales</span>
      <h1 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">Buy a car</h1>
      <p className="mt-3 max-w-2xl text-slate-300">
        Hand-picked cars, inspected and reconditioned by Rush. Ask a question, book a test drive, or hold a car
        with a refundable deposit while you decide.
      </p>

      <div className="mt-8 flex flex-wrap items-center gap-3" data-tour="sales-filters">
        <label className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input className="field pl-11" placeholder="Search make or model" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search make or model" />
        </label>
        <select className="field w-auto" value={body} onChange={(e) => setBody(e.target.value)} aria-label="Body type">
          <option value="">All body types</option>
          {BODY_TYPES.map((b) => <option key={b} value={b}>{b === "suv" ? "SUV" : titleCase(b)}</option>)}
        </select>
        <select className="field w-auto" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} aria-label="Maximum price">
          <option value="">Any price</option>
          {[10000, 15000, 20000, 30000, 40000, 60000].map((p) => <option key={p} value={p}>Under {money(p)}</option>)}
        </select>
        <select className="field w-auto" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
          <option value="newest">Newest</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="miles">Lowest miles</option>
        </select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-brand-cyan" /></div>
      ) : error ? (
        <p className="mt-10 text-red-300">We couldn't load cars for sale. Please refresh.</p>
      ) : shown.length === 0 ? (
        <div className="panel mt-10 p-10 text-center">
          <Car className="mx-auto h-8 w-8 text-slate-500" />
          <p className="mt-3 font-bold">{cars.length ? "No cars match those filters" : "No cars for sale right now"}</p>
          <p className="mt-1 text-sm text-slate-400">{cars.length ? "Try widening your search." : "New cars arrive every week. Check back soon."}</p>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((c) => <SaleCard key={c.id} car={c} />)}
        </div>
      )}
    </div>
  );
}

function SaleCard({ car: c }: { car: SaleCar }) {
  return (
    <Link to={`/cars-for-sale/${c.id}`} className="panel group overflow-hidden transition hover:-translate-y-0.5 hover:border-brand-cyan/40">
      <div className="relative aspect-[16/10] bg-white/5">
        {c.images[0] && <img src={c.images[0]} alt={c.title} loading="lazy" className="h-full w-full object-cover" />}
        {c.status === "on_hold" && (
          <span className="absolute left-3 top-3 rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-ink-900">On hold</span>
        )}
      </div>
      <div className="p-4">
        <div className="font-bold">{c.title}</div>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400">
          <span>{miles(c.mileage)}</span>
          {c.transmission && <span>{titleCase(c.transmission)}</span>}
          {c.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{c.location}</span>}
        </div>
        <div className="mt-3 flex items-end justify-between">
          <div className="text-2xl font-black text-brand-cyan">{money(c.askingPrice)}</div>
          <span className={`text-xs ${c.titleStatus === "clean" ? "text-emerald-400" : "text-amber-300"}`}>{TITLE_LABEL[c.titleStatus]}</span>
        </div>
      </div>
    </Link>
  );
}

// ── Detail ─────────────────────────────────────────────────────────────────
export function CarForSale() {
  const { id = "" } = useParams();
  const { data: car, isLoading, error } = useQuery({ queryKey: ["car-for-sale", id], queryFn: () => getCarForSale(id) });
  const [img, setImg] = useState(0);

  if (isLoading) return <div className="flex justify-center py-32"><Loader2 className="h-6 w-6 animate-spin text-brand-cyan" /></div>;
  if (error || !car) return (
    <div className="container-rush py-20 text-center">
      <p className="text-lg font-bold">This car isn't for sale anymore</p>
      <Link to="/cars-for-sale" className="btn-ghost mt-5">See cars for sale</Link>
    </div>
  );

  const specs: [React.ElementType, string, string | null][] = [
    [Gauge, "Mileage", miles(car.mileage)],
    [Settings2, "Transmission", car.transmission && titleCase(car.transmission)],
    [Fuel, "Fuel", car.fuelType && titleCase(car.fuelType)],
    [Car, "Drivetrain", car.drivetrain?.toUpperCase() ?? null],
    [Car, "Body", car.bodyType && (car.bodyType === "suv" ? "SUV" : titleCase(car.bodyType))],
    [Palette, "Exterior", car.exteriorColor],
    [Palette, "Interior", car.interiorColor],
    [MapPin, "Location", car.location],
  ];

  return (
    <div className="container-rush py-8">
      <Link to="/cars-for-sale" className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> All cars for sale</Link>
      <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <div className="panel overflow-hidden">
            <div className="aspect-[16/10] bg-white/5">
              {car.images[img] && <img src={car.images[img]} alt={`${car.title} photo ${img + 1}`} className="h-full w-full object-cover" />}
            </div>
            {car.images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto p-2">
                {car.images.map((src, i) => (
                  <button key={src + i} onClick={() => setImg(i)} aria-label={`Photo ${i + 1}`}
                    className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 ${i === img ? "border-brand-cyan" : "border-transparent opacity-70 hover:opacity-100"}`}>
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <h1 className="mt-6 text-3xl font-black tracking-tight">{car.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className={`chip ${car.titleStatus === "clean" ? "border-emerald-400/30 text-emerald-300" : "border-amber-400/30 text-amber-200"}`}>
              {TITLE_LABEL[car.titleStatus]}
              <Tip>
                {car.titleStatus === "clean" ? "The car has never been declared a total loss by an insurer."
                  : car.titleStatus === "rebuilt" ? "The car was once declared a total loss, then repaired and passed a state inspection. Rebuilt cars usually cost less and can be harder to insure."
                  : "The car was declared a total loss and isn't road-legal until it's repaired and inspected."}
              </Tip>
            </span>
            {car.vin && <span className="chip font-mono">VIN {car.vin}</span>}
            {car.status === "on_hold" && car.holdUntil && <span className="chip border-amber-400/30 text-amber-200">On hold until {shortDate(car.holdUntil)}</span>}
            {car.status === "sold" && <span className="chip border-white/20">Sold</span>}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {specs.filter(([, , v]) => v).map(([Icon, label, value]) => (
              <div key={label} className="panel p-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-500"><Icon className="h-3.5 w-3.5" />{label}</div>
                <div className="mt-1 text-sm font-semibold">{value}</div>
              </div>
            ))}
          </div>

          {car.description && <Section title="About this car"><p className="whitespace-pre-line">{car.description}</p></Section>}
          {car.features.length > 0 && (
            <Section title="Features">
              <ul className="grid gap-2 sm:grid-cols-2">
                {car.features.map((f) => <li key={f} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-brand-cyan" />{f}</li>)}
              </ul>
            </Section>
          )}
          {car.conditionNotes && <Section title="Condition report"><p className="whitespace-pre-line">{car.conditionNotes}</p></Section>}
          <Section title="Buying from Rush">
            <ul className="space-y-2">
              <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-cyan" />Every car is inspected and reconditioned before it's listed.</li>
              <li className="flex gap-2"><Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-cyan" />A deposit holds the car for you and is fully refundable if the sale doesn't go ahead.</li>
              <li className="flex gap-2"><BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-cyan" />You complete the purchase, paperwork and title transfer in person with our team.</li>
            </ul>
          </Section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <BuyPanel car={car} />
        </aside>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold">{title}</h2>
      <div className="mt-3 text-sm leading-relaxed text-slate-300">{children}</div>
    </section>
  );
}

function BuyPanel({ car }: { car: SaleCar }) {
  const [mode, setMode] = useState<"inquiry" | "test_drive" | "deposit">("inquiry");
  const open = car.status === "available";

  return (
    <div className="panel p-5" data-tour="sale-buy-panel">
      <div className="text-xs text-slate-400">Price</div>
      <div className="text-3xl font-black text-brand-cyan">{money(car.askingPrice)}</div>
      <p className="mt-1 text-xs text-slate-500">Plus tax, title and registration fees, paid at signing.</p>

      {car.status === "sold" ? (
        <p className="mt-5 rounded-xl bg-white/5 p-4 text-sm text-slate-300">This car has been sold. <Link to="/cars-for-sale" className="text-brand-cyan">See other cars</Link></p>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-white/5 p-1 text-xs font-semibold" role="tablist">
            {([["inquiry", "Ask a question"], ["test_drive", "Test drive"], ["deposit", "Hold it"]] as const).map(([k, label]) => (
              <button key={k} role="tab" aria-selected={mode === k} onClick={() => setMode(k)}
                className={`rounded-lg px-2 py-2 transition ${mode === k ? "bg-brand-cyan text-ink-900" : "text-slate-300 hover:text-white"}`}>{label}</button>
            ))}
          </div>
          <div className="mt-4">
            {mode === "deposit"
              ? <DepositBox car={car} available={open} />
              : <LeadForm key={mode} car={car} type={mode} />}
          </div>
        </>
      )}
    </div>
  );
}

function LeadForm({ car, type }: { car: SaleCar; type: "inquiry" | "test_drive" }) {
  const { user } = useAuth();
  const [form, setForm] = useState({ name: user?.name ?? "", email: user?.email ?? "", phone: user?.phone ?? "", message: "", date: "" });
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [err, setErr] = useState("");
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (state === "sent") return (
    <div className="rounded-xl bg-emerald-500/10 p-4 text-sm text-emerald-200">
      <CheckCircle2 className="mb-2 h-5 w-5" />
      {type === "test_drive" ? "Test-drive request sent." : "Question sent."} Our sales team will contact you shortly at {form.email}.
    </div>
  );

  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault(); setErr(""); setState("sending");
      try {
        await sendSaleLead(car.id, {
          type, name: form.name, email: form.email, phone: form.phone || undefined,
          message: form.message || undefined, preferredDate: type === "test_drive" && form.date ? new Date(form.date).toISOString() : null,
        });
        setState("sent");
      } catch (e2: any) { setErr(e2.message || "Couldn't send. Please try again."); setState("idle"); }
    }}>
      <input className="field" placeholder="Your name" required value={form.name} onChange={set("name")} aria-label="Your name" />
      <input className="field" type="email" placeholder="Email" required value={form.email} onChange={set("email")} aria-label="Email" />
      <input className="field" type="tel" placeholder="Phone (optional)" value={form.phone} onChange={set("phone")} aria-label="Phone" />
      {type === "test_drive" && (
        <label className="block text-xs text-slate-400">Preferred day and time
          <input className="field mt-1" type="datetime-local" required value={form.date} onChange={set("date")}
            min={new Date(Date.now() + 3_600_000).toISOString().slice(0, 16)} />
        </label>
      )}
      <textarea className="field min-h-[90px]" placeholder={type === "test_drive" ? "Anything we should know? (optional)" : "What would you like to know?"}
        required={type === "inquiry"} value={form.message} onChange={set("message")} aria-label="Message" />
      {err && <p className="flex items-start gap-2 text-sm text-red-300"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{err}</p>}
      <button className="btn-primary w-full" disabled={state === "sending"}>
        {state === "sending" ? <Loader2 className="h-4 w-4 animate-spin" /> : type === "test_drive" ? <CalendarDays className="h-4 w-4" /> : <MessageSquare className="h-4 w-4" />}
        {type === "test_drive" ? "Request test drive" : "Send question"}
      </button>
    </form>
  );
}

function DepositBox({ car, available }: { car: SaleCar; available: boolean }) {
  const { signedIn } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data: pp, isError } = useQuery({ queryKey: ["paypal-client-id"], queryFn: getPayPalClientId, enabled: signedIn && available, retry: false });
  const [err, setErr] = useState("");
  const [held, setHeld] = useState<string | null>(null);

  if (held) return (
    <div className="rounded-xl bg-emerald-500/10 p-4 text-sm text-emerald-200">
      <CheckCircle2 className="mb-2 h-5 w-5" />
      Deposit received. The car is held for you until {shortDate(held)}. We'll be in touch to arrange the sale.
      <Link to="/profile#purchases" className="mt-2 block font-semibold text-emerald-100 underline">See it in your profile</Link>
    </div>
  );

  return (
    <div className="space-y-3 text-sm text-slate-300">
      <div className="flex items-center justify-between rounded-xl bg-white/5 p-3">
        <span className="flex items-center gap-1.5"><Tag className="h-4 w-4 text-brand-cyan" /> Refundable deposit
          <Tip>Paying the deposit takes the car off the market for you while you arrange financing, a test drive or paperwork. It counts toward the price, and it's refunded in full if the sale doesn't go ahead.</Tip>
        </span>
        <span className="font-bold text-white">{money(car.depositAmount)}</span>
      </div>
      {!available ? (
        <p className="flex items-start gap-2 rounded-xl bg-amber-400/10 p-3 text-amber-200">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" />
          Another buyer is holding this car{car.holdUntil ? ` until ${shortDate(car.holdUntil)}` : ""}. Send a question to join the waiting list.
        </p>
      ) : !signedIn ? (
        <button className="btn-primary w-full" onClick={() => nav(`/login?next=${encodeURIComponent(`/cars-for-sale/${car.id}`)}`)}>Sign in to place a deposit</button>
      ) : isError ? (
        <p className="text-red-300">PayPal is unavailable right now. Send a question instead and we'll hold it for you.</p>
      ) : !pp ? (
        <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-brand-cyan" /></div>
      ) : (
        <PayPalScriptProvider options={{ clientId: pp.clientId, currency: "USD" }}>
          {err && <p className="flex items-start gap-2 text-red-300"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{err}</p>}
          <PayPalButtons
            style={{ layout: "vertical", color: "gold", shape: "rect", label: "pay", height: 44 }}
            createOrder={async () => {
              setErr("");
              try { return (await createSaleDepositOrder(car.id)).orderId; }
              catch (e: any) { setErr(e.message || "Couldn't start the payment."); throw e; }
            }}
            onApprove={async (data) => {
              try {
                const r = await captureSaleDeposit(car.id, data.orderID);
                setHeld(r.holdUntil ?? new Date().toISOString());
                qc.invalidateQueries({ queryKey: ["car-for-sale", car.id] });
              } catch (e: any) { setErr(e.message || "We couldn't confirm the payment."); }
            }}
            onCancel={() => setErr("Payment cancelled. You have not been charged.")}
            onError={() => setErr((p) => p || "Payment failed. Please try again.")}
          />
        </PayPalScriptProvider>
      )}
    </div>
  );
}
