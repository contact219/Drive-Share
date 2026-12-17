import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Compass, ChevronDown, Car, KeyRound, ShieldCheck, BadgeDollarSign, LifeBuoy } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useReplayTour, type TourRole } from "../components/GuideTour";

type Topic = { q: string; a: React.ReactNode };
type Guide = { role: TourRole; label: string; icon: React.ElementType; intro: string; sections: { title: string; topics: Topic[] }[] };

const GUIDES: Guide[] = [
  {
    role: "renter", label: "Renters", icon: Car,
    intro: "Booking a car, picking it up, returning it, and buying a car from Rush.",
    sections: [
      { title: "Booking", topics: [
        { q: "How do I book a car?", a: <>Search by place and time on the home page or <Link className="text-brand-cyan" to="/cars">browse all cars</Link>. Open a car, choose your pickup and return times, pick an insurance option, and pay with PayPal. Your times are held for 30 minutes while you pay.</> },
        { q: "Hourly or daily?", a: "Every car has an hourly and a daily rate. Each full 24 hours costs the daily rate, and extra hours cost the hourly rate but never more than one more day. The price you see before paying is the price you pay." },
        { q: "What do I need before my first trip?", a: <>Upload your driver's license in your <Link className="text-brand-cyan" to="/profile">profile</Link>, or verify your identity there with your phone camera (about a minute). You can't book until one of them is done.</> },
        { q: "Promo codes and credit", a: "Enter a promo code at checkout. Credit you've earned from inviting friends is applied automatically to your next booking." },
      ] },
      { title: "Pickup and return", topics: [
        { q: "What happens at pickup?", a: <>Open the trip in <Link className="text-brand-cyan" to="/trips">My Trips</Link> and tap Check in. You'll take a few photos of the car and the fuel and mileage. Those photos protect you if anyone questions the car's condition later.</> },
        { q: "And at return?", a: "Tap Check out on the trip when you hand the car back and take the same photos. Return it on time with the same fuel level to avoid extra charges." },
        { q: "How do I cancel?", a: "Open the booking in My Trips and choose Cancel. Cancelling 24 hours or more before pickup gets a full refund." },
        { q: "The host says I damaged the car", a: "Hosts can file a claim for a short time after the trip. You'll be notified and can reply with your side and your own pickup and return photos. Our team reviews every claim." },
      ] },
      { title: "Buying a car from Rush", topics: [
        { q: "Where do the cars come from?", a: <>Rush buys cars at auction, inspects and reconditions them, then lists them under <Link className="text-brand-cyan" to="/cars-for-sale">Buy a car</Link>. Each listing shows the title status and a condition report.</> },
        { q: "How do I buy one?", a: "Ask a question or request a test drive from the car's page and our sales team will contact you. The purchase, paperwork and title transfer are done in person." },
        { q: "What is the deposit?", a: "A refundable deposit, paid with PayPal, takes the car off the market for you for a few days while you arrange financing or a visit. It counts toward the price, and it's refunded in full if the sale doesn't go ahead." },
        { q: "Where can I see my requests?", a: <>Under My car purchases in your <Link className="text-brand-cyan" to="/profile#purchases">profile</Link>.</> },
      ] },
    ],
  },
  {
    role: "host", label: "Hosts", icon: KeyRound,
    intro: "Listing a car, handling bookings, getting paid, and what to do if something goes wrong.",
    sections: [
      { title: "Listing your car", topics: [
        { q: "How do I list a car?", a: <>Go to your <Link className="text-brand-cyan" to="/host/dashboard">host dashboard</Link> and choose Add a car. Add photos, the details, your hourly and daily rates, and upload the registration, insurance card and proof of ownership.</> },
        { q: "How long does review take?", a: "Our team checks each new listing and its documents, usually within 1–2 business days. You'll get a notification when it's live, or a note saying what to fix." },
        { q: "Why was my car paused?", a: "Cars are paused automatically when the registration or insurance on file expires. Upload the new document from your profile and turn the car back on from the dashboard. You'll get reminders 30 and 7 days before anything expires." },
        { q: "Setting a good price", a: "Look at similar cars in your city. The hourly rate matters most for short local trips; the daily rate is what most renters compare." },
      ] },
      { title: "Bookings and trips", topics: [
        { q: "Approving requests", a: <>New requests appear under Incoming bookings and in <Link className="text-brand-cyan" to="/host/bookings">Bookings</Link>. Reply quickly: your response rate is shown to renters and affects how your cars rank.</> },
        { q: "Pickup and return photos", a: "At pickup and return you and the renter each take photos, from Check-in / out photos on the booking. Do it every time: they're your evidence if there's a dispute." },
        { q: "The car came back damaged", a: "Open the finished booking and choose Photos & claims within the claim window. Add photos and a repair estimate. The renter can respond, then our team decides." },
      ] },
      { title: "Getting paid", topics: [
        { q: "When are payouts sent?", a: "Payouts are processed 24 hours after a trip is completed. Allow 3–5 business days for the money to arrive." },
        { q: "What does Rush keep?", a: "A platform fee is taken from each booking. Your dashboard shows your earnings after the fee." },
      ] },
    ],
  },
  {
    role: "admin", label: "Admins", icon: ShieldCheck,
    intro: "Day-to-day admin work. You only see the parts of the admin panel your role allows.",
    sections: [
      { title: "Every day", topics: [
        { q: "Where do I start?", a: <>The <Link className="text-brand-cyan" to="/admin">dashboard</Link> lists everything waiting for someone: listings to review, documents to check, expiring documents, damage claims and new car buyers. Work through it top to bottom.</> },
        { q: "Reviewing a listing", a: "Open Verifications. Check the photos match the car, the plate and VIN match the registration, and the insurance names the host and is current. Approve, or reject with a clear reason the host can act on." },
        { q: "Checking documents", a: "Open Documents. Compare the name and dates with the user's profile. Reject blurry or cropped photos and say why." },
        { q: "Damage claims", a: "Open Damage claims. Read both sides, compare the pickup and return photos, and decide. Approving a claim records the amount owed; denying it closes it." },
      ] },
      { title: "Car sales", topics: [
        { q: "Adding a car bought at auction", a: <>In <Link className="text-brand-cyan" to="/admin/sales">Car sales</Link>, choose Add car. Fill in the auction house, lot number, winning bid, buyer's fees and transport, then add each reconditioning cost as you spend it. Keep it as a Draft until photos and pricing are ready, then set it to For sale.</> },
        { q: "How is profit worked out?", a: "Profit is the sale price (or the asking price, before it sells) minus the winning bid, buyer's fees, transport and every reconditioning line. Only admins see costs and profit; buyers never do." },
        { q: "Handling buyer leads", a: "Questions, test-drive requests and deposits arrive in Buyer leads and as a notification. Call or email the buyer, then move the lead along: Contacted, Scheduled, then Won or Lost. Keep notes on each lead so anyone can pick it up." },
        { q: "Deposits and holds", a: "When a buyer pays a deposit, the car goes On hold for the number of days set in Config. If the hold runs out, the car goes back on sale and you'll be told. Refund a deposit from the car's page if the sale falls through; the car is put back on sale." },
        { q: "Completing a sale", a: "Once the buyer has paid and signed in person, open the car and choose Mark sold. Enter the final price and buyer. A held deposit is counted toward the price automatically." },
      ] },
      { title: "Settings and safety", topics: [
        { q: "Changing fees and settings", a: "Config holds the renter service fee, host platform fee, insurance rate, claim window, referral rewards and car sale hold time. Changes apply to new bookings immediately and are recorded in the audit log." },
        { q: "Admin roles", a: "Operations: vehicles, listing reviews, documents, service areas, trips, claims and car sales. Support: users, trips, support messages, damage claims and buyer leads. Finance: payments, refunds, payouts, reports, promo codes and credits. Super admins can do everything, including settings and admin accounts." },
        { q: "Two-step sign-in", a: "Admins sign in with a code from an authenticator app. Keep your recovery codes somewhere safe and offline: they're the only way back in if you lose your phone." },
        { q: "Deleting a user", a: "Users with trips or listings can be deleted together with their records after you type their email to confirm. Anyone with a completed PayPal payment can't be deleted, so payment records stay intact." },
      ] },
    ],
  },
];

export default function Help({ adminView = false }: { adminView?: boolean }) {
  const { user, signedIn } = useAuth();
  const [params, setParams] = useSearchParams();
  const replay = useReplayTour();
  const guides = GUIDES.filter((g) => g.role !== "admin" || user?.isAdmin);
  const wanted = (params.get("role") as TourRole | null) ?? (adminView ? "admin" : "renter");
  const guide = guides.find((g) => g.role === wanted) ?? guides[0];

  return (
    <div className={adminView ? "" : "container-rush py-10"}>
      <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-brand-cyan"><LifeBuoy className="h-4 w-4" /> Help & guides</div>
      <h1 className="mt-2 text-3xl font-black tracking-tight">How to use Rush</h1>
      <p className="mt-2 max-w-2xl text-slate-400">Short answers to common questions. Can't find yours? <Link to="/support" className="text-brand-cyan">Contact support</Link>.</p>

      <div className="mt-6 flex flex-wrap gap-2" role="tablist">
        {guides.map((g) => (
          <button key={g.role} role="tab" aria-selected={g.role === guide.role}
            onClick={() => setParams((p) => { const q = new URLSearchParams(p); q.set("role", g.role); return q; }, { replace: true })}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${g.role === guide.role ? "bg-brand-cyan text-ink-900" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}>
            <g.icon className="h-4 w-4" /> {g.label}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand-cyan/20 bg-brand-cyan/[0.06] p-5">
        <div>
          <div className="font-semibold text-white">{guide.label}</div>
          <p className="mt-0.5 text-sm text-slate-300">{guide.intro}</p>
        </div>
        {signedIn ? (
          <button onClick={() => replay(guide.role)} className="flex items-center gap-2 rounded-xl bg-brand-cyan px-4 py-2 text-sm font-bold text-ink-900 hover:opacity-90">
            <Compass className="h-4 w-4" /> Take the tour
          </button>
        ) : (
          <Link to="/login?next=/help" className="text-sm font-semibold text-brand-cyan">Sign in to take the tour</Link>
        )}
      </div>

      <div className="mt-8 space-y-8">
        {guide.sections.map((s) => (
          <section key={s.title}>
            <h2 className="text-lg font-bold">{s.title}</h2>
            <div className="mt-3 divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10">
              {s.topics.map((t) => <TopicRow key={t.q} topic={t} />)}
            </div>
          </section>
        ))}
      </div>

      {guide.role === "renter" && (
        <p className="mt-10 flex items-center gap-2 text-sm text-slate-400"><BadgeDollarSign className="h-4 w-4 text-brand-cyan" /> Looking to buy instead of rent? <Link to="/cars-for-sale" className="text-brand-cyan">See cars for sale</Link></p>
      )}
    </div>
  );
}

function TopicRow({ topic }: { topic: Topic }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-100 hover:bg-white/[0.03]">
        {topic.q}
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="px-5 pb-4 text-sm leading-relaxed text-slate-300">{topic.a}</div>}
    </div>
  );
}
