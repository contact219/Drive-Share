import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Loader2, Send } from "lucide-react";
import { getClaim, respondToClaim, CLAIM_CATEGORIES } from "../lib/api";
import { useAuth } from "../lib/auth";
import TripPhoto from "../components/TripPhoto";
import { money } from "../lib/format";

const fmt = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const TONE: Record<string, string> = {
  open: "bg-amber-500/15 text-amber-300", under_review: "bg-brand-cyan/15 text-brand-cyan", approved: "bg-emerald-500/15 text-emerald-300",
  paid: "bg-emerald-500/15 text-emerald-300", denied: "bg-red-500/15 text-red-300", closed: "bg-white/5 text-slate-400",
};

export default function Claim() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const { data: c, isLoading, error } = useQuery({ queryKey: ["claim", id], queryFn: () => getClaim(id) });
  const reply = useMutation({
    mutationFn: () => respondToClaim(id, text),
    onSuccess: (updated) => { qc.setQueryData(["claim", id], updated); setText(""); },
  });

  if (isLoading) return <div className="container-rush flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-slate-500" /></div>;
  if (error || !c) return <div className="container-rush py-20 text-center text-slate-400">{(error as Error)?.message || "Claim not found"}</div>;
  const closed = ["denied", "paid", "closed"].includes(c.status);
  const iAmRenter = c.againstUserId === user?.id;

  return (
    <div className="container-rush max-w-3xl py-8">
      <Link to={iAmRenter ? "/trips" : "/host/bookings"} className="mb-5 inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white"><ChevronLeft className="h-4 w-4" /> Back</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{CLAIM_CATEGORIES[c.category]} claim · {money(c.amountRequested)}</h1>
          <p className="mt-1 text-sm text-slate-400">{c.vehicle?.name} · trip {c.trip ? `${fmt(c.trip.startDate)} → ${fmt(c.trip.endDate)}` : ""}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${TONE[c.status] ?? TONE.closed}`}>{c.status.replace("_", " ")}</span>
      </div>
      {c.amountApproved && <p className="mt-3 rounded-xl bg-emerald-500/10 px-4 py-2 text-sm text-emerald-200">Approved amount: {money(c.amountApproved)}</p>}
      {iAmRenter && !closed && (
        <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-300">
          The host filed this claim. Add your side below, with photos if you have them. Rush support compares it with the check-in and check-out photos before deciding.
        </p>
      )}

      {c.photos.length > 0 && (
        <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {c.photos.map((p) => <TripPhoto key={p.file} tripId={c.tripId} file={p.file} label={p.label} className="aspect-square w-full" />)}
        </div>
      )}

      <ol className="mt-6 space-y-3">
        {c.events.map((e, i) => (
          <li key={i} className={`panel p-4 ${e.role === "admin" ? "border-brand-cyan/30" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span className="font-semibold text-slate-200">{e.role === "admin" ? "Rush support" : e.byName} <span className="font-normal text-slate-500">({e.role})</span></span>
              <span>{fmt(e.at)}</span>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-200">{e.text}</p>
          </li>
        ))}
      </ol>

      {!closed && (
        <form onSubmit={(e) => { e.preventDefault(); reply.mutate(); }} className="mt-5">
          <textarea className="field min-h-[100px]" placeholder="Write your reply…" value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} />
          {reply.isError && <p className="mt-2 text-sm text-red-300">{(reply.error as Error).message}</p>}
          <button disabled={text.trim().length < 2 || reply.isPending} className="btn-primary mt-3 px-6 py-2.5 text-sm disabled:opacity-50">
            {reply.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Send className="h-4 w-4" /> Send</>}
          </button>
        </form>
      )}
    </div>
  );
}
