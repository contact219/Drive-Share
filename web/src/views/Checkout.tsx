import { useState, useRef } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";
import { ChevronLeft, ShieldCheck, Loader2, CalendarDays, MapPin, AlertCircle, BadgeCheck } from "lucide-react";
import {
  createTrip, getPayPalClientId, createPayPalOrder, capturePayPalOrder, quoteTrip,
  ApiError, TripQuote, Vehicle, QuoteInput, Trip,
} from "../lib/api";
import { money } from "../lib/format";
import { tripLabel } from "./VehicleDetail";

interface CheckoutState {
  quote: TripQuote;
  start: string;
  end: string;
  vehicle: Vehicle;
  insurance: boolean;
  promoCode?: string;
  useCredit?: boolean;
}

function fmt(iso: string) {
  return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function Checkout() {
  const { state } = useLocation() as { state: CheckoutState | null };
  const nav = useNavigate();

  const input: QuoteInput | null = state ? {
    vehicleId: state.vehicle.id, startDate: state.start, endDate: state.end,
    includeInsurance: state.insurance, promoCode: state.promoCode || undefined, useCredit: state.useCredit ?? true,
  } : null;

  // Always show the price the server will actually charge.
  const { data: fresh } = useQuery({
    queryKey: ["checkout-quote", input],
    queryFn: () => quoteTrip(input!),
    enabled: !!input,
    retry: false,
  });

  const { data: ppData, isError: ppError } = useQuery({
    queryKey: ["paypal-client-id"],
    queryFn: getPayPalClientId,
    retry: false,
  });

  if (!state?.quote || !state?.vehicle || !input) {
    return (
      <div className="container-rush py-20 text-center">
        <p className="text-slate-400">Nothing to check out. <Link to="/cars" className="text-brand-cyan hover:underline">Browse cars</Link></p>
      </div>
    );
  }

  const quote = fresh ?? state.quote;
  const { vehicle: v, start, end } = state;
  const free = Number(quote.totalCost) <= 0;

  return (
    <div className="container-rush py-10">
      <Link to={`/cars/${v.id}`} className="mb-6 inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white">
        <ChevronLeft className="h-4 w-4" /> Back to car
      </Link>

      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Confirm your trip</h1>
          <p className="mt-2 text-slate-400">Review your booking details before paying.</p>

          <div className="mt-8 panel overflow-hidden">
            <div className="flex gap-4 border-b border-white/10 p-5">
              <img src={v.imageUrl} alt={v.name} className="h-28 w-40 rounded-xl object-cover" />
              <div>
                <h2 className="text-lg font-bold">{v.name}</h2>
                <div className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-400">
                  <MapPin className="h-3.5 w-3.5 shrink-0" /> {v.locationAddress}
                </div>
              </div>
            </div>
            <div className="p-5">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Trip dates</h3>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:gap-8">
                <DateBlock label="Pickup" value={fmt(start)} />
                <DateBlock label="Return" value={fmt(end)} />
              </div>
            </div>
          </div>

          <div className="mt-6 panel p-5">
            <h3 className="font-semibold">Price breakdown</h3>
            <div className="mt-4 space-y-2 text-sm text-slate-300">
              <Row label={tripLabel(quote.hours, quote.dailyRate, quote.hourlyRate)} value={money(quote.baseCost)} />
              {quote.discount && <Row label={quote.discount.label} value={`−${money(quote.discount.amount)}`} accent />}
              {Number(quote.insuranceCost) > 0 && <Row label="Insurance protection" value={money(quote.insuranceCost)} />}
              <Row label="Service fee" value={money(quote.serviceFee)} />
              {Number(quote.creditApplied) > 0 && <Row label="Rush credit" value={`−${money(quote.creditApplied)}`} accent />}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-base font-bold">
              <span>Total due</span>
              <span className="text-xl text-brand-cyan">{money(quote.totalCost)}</span>
            </div>
            {fresh && Number(fresh.totalCost) !== Number(state.quote.totalCost) && (
              <p className="mt-3 text-xs text-amber-300">The price was updated since you started. This is the amount you'll pay.</p>
            )}
            {quote.promoError && <p className="mt-3 text-xs text-amber-300">{quote.promoError}</p>}
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-xl bg-white/5 px-4 py-3 text-sm text-slate-400">
            <ShieldCheck className="h-4 w-4 shrink-0 text-brand-cyan" />
            Free cancellation before pickup, refunded to your original payment method.
          </div>
        </div>

        <div>
          <div className="panel sticky top-20 p-6">
            <h2 className="text-lg font-bold">{free ? "Confirm booking" : "Payment"}</h2>
            <p className="mt-1 text-sm text-slate-400">{free ? "Your credit and discounts cover this trip." : "Secure checkout powered by PayPal."}</p>
            {fresh && !fresh.available && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
                <AlertCircle className="h-4 w-4 shrink-0" /> This car was just booked for those dates. <Link to={`/cars/${v.id}`} className="underline">Pick new dates</Link>
              </div>
            )}

            <div className="mt-5">
              {free ? (
                <FreeBooking input={input} onSuccess={() => nav("/trips?booked=1")} />
              ) : ppData?.clientId ? (
                <PayPalScriptProvider options={{ clientId: ppData.clientId, currency: "USD" }}>
                  <PayPalCheckout input={input} onSuccess={() => nav("/trips?booked=1")} />
                </PayPalScriptProvider>
              ) : ppError ? (
                <div className="flex items-center gap-2 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
                  <AlertCircle className="h-4 w-4 shrink-0" /> PayPal unavailable right now. Please try again later.
                </div>
              ) : (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function bookingError(e: unknown) {
  if (e instanceof ApiError && e.code === "documents_required") {
    return <>{e.message} <Link to="/profile" className="underline">Go to your profile</Link></>;
  }
  return (e as Error)?.message || "Something went wrong. Please try again.";
}

function FreeBooking({ input, onSuccess }: { input: QuoteInput; onSuccess: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<React.ReactNode>(null);
  return (
    <div>
      {error && <ErrorBox>{error}</ErrorBox>}
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true); setError(null);
          try {
            const trip = await createTrip(input);
            if (trip.paymentRequired) throw new Error("The price changed. Reload the page to pay the new total.");
            onSuccess();
          } catch (e) { setError(bookingError(e)); setBusy(false); }
        }}
        className="btn-primary w-full py-3.5 disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <><BadgeCheck className="h-4 w-4" /> Book now</>}
      </button>
    </div>
  );
}

function PayPalCheckout({ input, onSuccess }: { input: QuoteInput; onSuccess: () => void }) {
  const [error, setError] = useState<React.ReactNode>(null);
  // One trip per checkout: if the buyer closes PayPal and tries again, reuse it.
  const tripRef = useRef<Trip | null>(null);
  const pendingRef = useRef<{ tripId: string; paymentId: string } | null>(null);

  return (
    <div>
      {error && <ErrorBox>{error}</ErrorBox>}

      <PayPalButtons
        style={{ layout: "vertical", color: "gold", shape: "rect", label: "pay", height: 48 }}
        createOrder={async () => {
          setError(null);
          try {
            if (!tripRef.current) {
              const trip = await createTrip(input);
              if (!trip.paymentRequired) { onSuccess(); throw new Error("No payment needed"); }
              tripRef.current = trip;
            }
            const pp = await createPayPalOrder(tripRef.current.id);
            pendingRef.current = { tripId: tripRef.current.id, paymentId: pp.paymentId };
            return pp.orderId;
          } catch (e) {
            setError(bookingError(e));
            throw e;
          }
        }}
        onApprove={async (data) => {
          try {
            const { tripId, paymentId } = pendingRef.current!;
            await capturePayPalOrder(data.orderID, paymentId, tripId);
            onSuccess();
          } catch (e: any) {
            setError(e.message || "Payment captured but confirmation failed. Contact support.");
          }
        }}
        onError={(err) => {
          console.error("PayPal error", err);
          setError((prev: React.ReactNode) => prev ?? "Payment failed. Please try again or use a different payment method.");
        }}
        onCancel={() => setError("Payment cancelled. Your dates are held for 30 minutes.")}
      />

      <p className="mt-4 text-center text-xs text-slate-500">
        By paying you agree to Rush's terms of service.
      </p>
    </div>
  );
}

function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-start gap-2 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> <span>{children}</span>
    </div>
  );
}

function DateBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <CalendarDays className="h-4 w-4 text-brand-cyan" />
      <div>
        <div className="text-xs text-slate-400">{label}</div>
        <div className="font-semibold">{value}</div>
      </div>
    </div>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${accent ? "text-emerald-300" : ""}`}>
      <span>{label}</span><span>{value}</span>
    </div>
  );
}
