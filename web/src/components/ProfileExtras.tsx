import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Gift, Copy, Check, Share2, Wallet, ScanFace, BadgeCheck, Loader2, AlertCircle, BadgeDollarSign } from "lucide-react";
import { getMyReferral, getIdentityStatus, startIdentityCheck, getMyCarPurchases } from "../lib/api";
import { money } from "../lib/format";
import PushToggle from "./PushToggle";

/** "Verify my identity" with Stripe Identity (shown when the admin has turned it on). */
export function IdentityCard() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const back = params.get("identity") === "done";
  const { data } = useQuery({
    queryKey: ["identity"],
    queryFn: getIdentityStatus,
    // Just back from Stripe: check a few times while the result comes in.
    refetchInterval: (q) => (back && q.state.data?.status === "pending" ? 4000 : false),
  });
  useEffect(() => {
    if (back && data && data.status !== "pending") { params.delete("identity"); setParams(params, { replace: true }); }
  }, [back, data, params, setParams]);
  const start = useMutation({
    mutationFn: startIdentityCheck,
    onSuccess: (r) => { window.location.href = r.url; },
    onError: () => qc.invalidateQueries({ queryKey: ["identity"] }),
  });

  if (!data || (!data.available && data.status !== "verified")) return null;

  return (
    <div className="mt-6 panel p-5">
      <div className="flex items-start gap-3">
        {data.status === "verified" ? <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" /> : <ScanFace className="mt-0.5 h-5 w-5 shrink-0 text-brand-cyan" />}
        <div className="flex-1">
          <div className="font-semibold">{data.status === "verified" ? "Identity verified" : "Verify your identity"}</div>
          <p className="mt-0.5 text-sm text-slate-400">
            {data.status === "verified" ? "You can book any car right away."
              : data.status === "pending" ? "Checking your ID… this usually takes about a minute."
              : data.status === "failed" ? "The last check didn't go through. Make sure your license is clear, uncovered and not expired, then try again."
              : "Scan your driver's license and take a quick selfie. It takes about 2 minutes and lets you book without waiting for a manual review."}
          </p>
          {data.status !== "verified" && data.status !== "pending" && (
            <button onClick={() => start.mutate()} disabled={start.isPending} className="btn-primary mt-3 px-5 py-2 text-sm disabled:opacity-60">
              {start.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : data.status === "failed" ? "Try again" : "Verify now"}
            </button>
          )}
          {data.status === "pending" && <Loader2 className="mt-3 h-4 w-4 animate-spin text-slate-400" />}
          {start.isError && <p className="mt-2 flex items-center gap-1.5 text-sm text-red-300"><AlertCircle className="h-4 w-4" /> {(start.error as Error).message}</p>}
        </div>
      </div>
    </div>
  );
}

export function ReferralCard() {
  const { data: r } = useQuery({ queryKey: ["my-referral"], queryFn: getMyReferral });
  const [copied, setCopied] = useState(false);
  if (!r) return null;
  const share = async () => {
    const text = `Get $${r.friendDiscount} off your first Rush car rental:`;
    if (navigator.share) { try { await navigator.share({ title: "Rush", text, url: r.link }); return; } catch { /* cancelled */ } }
    await navigator.clipboard?.writeText(r.link);
    setCopied(true); setTimeout(() => setCopied(false), 2500);
  };
  return (
    <div className="mt-6 panel p-5">
      <div className="flex items-start gap-3">
        <Gift className="mt-0.5 h-5 w-5 shrink-0 text-brand-cyan" />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">Give ${r.friendDiscount}, get ${r.yourReward}</div>
          <p className="mt-0.5 text-sm text-slate-400">Friends get ${r.friendDiscount} off their first trip. You get ${r.yourReward} in Rush credit when they finish it.</p>
          <div className="mt-3 flex gap-2">
            <input readOnly value={r.link} className="field min-w-0 flex-1 text-xs" aria-label="Your invite link" onFocus={(e) => e.target.select()} />
            <button onClick={share} className="btn-primary shrink-0 px-4 text-sm">
              {copied ? <Check className="h-4 w-4" /> : typeof navigator !== "undefined" && "share" in navigator ? <Share2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied" : "Share"}
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500">Your code: <span className="font-mono text-slate-300">{r.code}</span></p>
          {r.invited.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-slate-400">
              {r.invited.map((i, n) => <li key={n}>{i.firstName} joined {i.completedTrip ? "· took a trip ✓" : "· no trip yet"}</li>)}
            </ul>
          )}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-sm">
        <span className="flex items-center gap-2 text-slate-300"><Wallet className="h-4 w-4 text-brand-cyan" /> Rush credit</span>
        <span className="font-bold text-white">{money(r.balance)}</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">Credit comes off your next booking automatically at checkout.</p>
    </div>
  );
}

export function NotificationsCard() {
  return <div className="mt-6"><PushToggle /></div>;
}

/** Questions, test drives and deposits on cars Rush is selling. Hidden until the user has one. */
export function CarPurchasesCard() {
  const { data } = useQuery({ queryKey: ["my-car-purchases"], queryFn: getMyCarPurchases });
  useEffect(() => {
    if (data && window.location.hash === "#purchases") document.getElementById("purchases")?.scrollIntoView({ behavior: "smooth" });
  }, [data]);
  if (!data || data.requests.length === 0) return null;
  const TYPE: Record<string, string> = { inquiry: "Question", test_drive: "Test drive", deposit: "Deposit" };
  const STATUS: Record<string, string> = { new: "Sent", contacted: "We've been in touch", scheduled: "Scheduled", won: "Purchased", lost: "Closed" };
  return (
    <div id="purchases" className="mt-6 panel scroll-mt-24 p-5">
      <div className="flex items-center gap-2 font-semibold"><BadgeDollarSign className="h-5 w-5 text-brand-cyan" /> My car purchases</div>
      <ul className="mt-4 space-y-3">
        {data.requests.map((r) => {
          const dep = r.type === "deposit" ? data.deposits.find((d) => d.saleVehicleId === r.car.id) : undefined;
          return (
            <li key={r.id}>
              <Link to={`/cars-for-sale/${r.car.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-white/5">
                {r.car.image ? <img src={r.car.image} alt="" className="h-12 w-16 rounded-lg object-cover" /> : <div className="h-12 w-16 rounded-lg bg-white/5" />}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{r.car.title}</div>
                  <div className="text-xs text-slate-400">
                    {TYPE[r.type]} · {new Date(r.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    {dep && ` · ${money(dep.amount)} ${dep.status === "held" ? "deposit holding the car" : dep.status === "applied" ? "deposit applied to the price" : "deposit refunded"}`}
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-white/5 px-2.5 py-1 text-xs text-slate-300">{r.car.status === "sold" && r.status !== "won" ? "Car sold" : STATUS[r.status] ?? r.status}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
