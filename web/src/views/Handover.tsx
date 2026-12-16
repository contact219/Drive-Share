import { useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Camera, CheckCircle2, ChevronLeft, Fuel, Gauge, Loader2, Plus, AlertTriangle, X, Clock, FileWarning,
} from "lucide-react";
import {
  getHandover, uploadTripPhoto, submitInspection, fileClaim, InspectionPhoto, TripInspection, CLAIM_CATEGORIES,
} from "../lib/api";
import TripPhoto from "../components/TripPhoto";
import { money } from "../lib/format";

const fmt = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Pick photos from the camera or library and upload them right away. */
function PhotoPicker({ tripId, photos, setPhotos, angles }: {
  tripId: string; photos: InspectionPhoto[]; setPhotos: (p: InspectionPhoto[]) => void; angles: string[];
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pendingLabel, setPendingLabel] = useState("");
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState("");
  const taken = new Set(photos.map((p) => p.label));

  const pick = (label: string) => { setPendingLabel(label); input.current?.click(); };
  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setError("");
    const list = Array.from(files);
    setUploading((n) => n + list.length);
    const added: InspectionPhoto[] = [];
    for (const [i, f] of list.entries()) {
      try {
        const file = await uploadTripPhoto(tripId, f);
        added.push({ file, label: i === 0 && pendingLabel ? pendingLabel : pendingLabel ? `${pendingLabel} (${i + 1})` : "Other" });
      } catch (e: any) { setError(e.message || "Upload failed"); }
      setUploading((n) => n - 1);
    }
    setPhotos([...photos, ...added]);
    if (input.current) input.current.value = "";
  };

  return (
    <div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {angles.map((a) => {
          const p = photos.find((x) => x.label === a);
          return p ? (
            <div key={a} className="relative">
              <TripPhoto tripId={tripId} file={p.file} label={a} className="aspect-[4/3] w-full" />
              <button onClick={() => setPhotos(photos.filter((x) => x !== p))} aria-label={`Remove ${a} photo`} className="absolute right-1.5 top-1.5 rounded-full bg-black/70 p-1 text-white"><X className="h-3.5 w-3.5" /></button>
            </div>
          ) : (
            <button key={a} onClick={() => pick(a)} className="flex aspect-[4/3] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/20 text-xs text-slate-300 hover:border-brand-cyan/50 hover:text-brand-cyan">
              <Camera className="h-5 w-5" /> {a}
            </button>
          );
        })}
        {photos.filter((p) => !angles.includes(p.label)).map((p) => (
          <div key={p.file} className="relative">
            <TripPhoto tripId={tripId} file={p.file} label={p.label} className="aspect-[4/3] w-full" />
            <button onClick={() => setPhotos(photos.filter((x) => x !== p))} aria-label="Remove photo" className="absolute right-1.5 top-1.5 rounded-full bg-black/70 p-1 text-white"><X className="h-3.5 w-3.5" /></button>
          </div>
        ))}
        <button onClick={() => pick("")} className="flex aspect-[4/3] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/10 text-xs text-slate-400 hover:text-white">
          {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />} {uploading ? `Uploading ${uploading}…` : "More photos"}
        </button>
      </div>
      {angles.some((a) => !taken.has(a)) && <p className="mt-2 text-xs text-slate-500">Tip: add close-ups of any scratches, dents or warning lights too.</p>}
      {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
    </div>
  );
}

function InspectionForm({ tripId, phase, angles, fuelLabel, onDone }: {
  tripId: string; phase: "check_in" | "check_out"; angles: string[]; fuelLabel: string; onDone: () => void;
}) {
  const [photos, setPhotos] = useState<InspectionPhoto[]>([]);
  const [fuel, setFuel] = useState(100);
  const [odo, setOdo] = useState("");
  const [notes, setNotes] = useState("");
  const missing = angles.filter((a) => !photos.some((p) => p.label === a));
  const save = useMutation({
    mutationFn: () => submitInspection(tripId, { phase, photos, fuelLevel: fuel, odometer: odo ? Number(odo) : null, notes }),
    onSuccess: onDone,
  });

  return (
    <div className="panel p-5 sm:p-6">
      <h2 className="text-lg font-bold">{phase === "check_in" ? "Check in: photograph the car before you drive" : "Check out: photograph the car where you parked it"}</h2>
      <p className="mt-1 text-sm text-slate-400">These photos protect you and the host if there's a question about damage later. Both of you can see them.</p>
      <div className="mt-5"><PhotoPicker tripId={tripId} photos={photos} setPhotos={setPhotos} angles={angles} /></div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400"><Fuel className="h-3.5 w-3.5" /> {fuelLabel}: {fuel}%</span>
          <input type="range" min={0} max={100} step={5} value={fuel} onChange={(e) => setFuel(Number(e.target.value))} className="w-full accent-cyan-400" aria-label={fuelLabel} />
        </label>
        <label className="block">
          <span className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400"><Gauge className="h-3.5 w-3.5" /> Odometer (optional)</span>
          <input className="field" inputMode="numeric" placeholder="e.g. 24180" value={odo} onChange={(e) => setOdo(e.target.value.replace(/\D/g, ""))} />
        </label>
      </div>
      <textarea className="field mt-4 min-h-[80px]" placeholder="Anything to note? (existing scratch on rear bumper, low tire, etc.)" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
      {save.isError && <p className="mt-3 text-sm text-red-300">{(save.error as Error).message}</p>}
      <button onClick={() => save.mutate()} disabled={missing.length > 0 || save.isPending} className="btn-primary mt-4 w-full py-3.5 disabled:opacity-50">
        {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" />
          : missing.length ? `Add ${missing.join(", ").toLowerCase()} photo${missing.length > 1 ? "s" : ""}`
          : phase === "check_in" ? "Start trip" : "End trip"}
      </button>
    </div>
  );
}

function InspectionView({ tripId, i }: { tripId: string; i: TripInspection }) {
  return (
    <div className="panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">{i.phase === "check_in" ? "Check-in" : "Check-out"}</h3>
        <span className="text-xs text-slate-400">{fmt(i.createdAt)} · by {i.submitterName} ({i.submitterRole})</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {i.photos.map((p) => <TripPhoto key={p.file} tripId={tripId} file={p.file} label={p.label} className="aspect-square w-full" />)}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-400">
        {i.fuelLevel != null && <span><Fuel className="mr-1 inline h-3.5 w-3.5" />{i.fuelLevel}%</span>}
        {i.odometer != null && <span><Gauge className="mr-1 inline h-3.5 w-3.5" />{i.odometer.toLocaleString()} mi</span>}
      </div>
      {i.notes && <p className="mt-2 text-sm text-slate-300">“{i.notes}”</p>}
    </div>
  );
}

function ClaimForm({ tripId, onDone }: { tripId: string; onDone: () => void }) {
  const [category, setCategory] = useState("damage");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<InspectionPhoto[]>([]);
  const file = useMutation({ mutationFn: () => fileClaim(tripId, { category, description, amountRequested: Number(amount), photos }), onSuccess: onDone });
  return (
    <div className="panel p-5 sm:p-6">
      <h2 className="text-lg font-bold">Report a problem</h2>
      <p className="mt-1 text-sm text-slate-400">The renter can reply, and Rush support reviews every claim against the check-in and check-out photos.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">What happened</span>
          <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
            {Object.entries(CLAIM_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="block"><span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">Amount requested (USD)</span>
          <input className="field" type="number" min={1} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="250" />
        </label>
      </div>
      <textarea className="field mt-4 min-h-[110px]" placeholder="Describe the problem and how you worked out the amount (repair quote, cleaning invoice…)" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} />
      <div className="mt-4"><div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Evidence photos</div><PhotoPicker tripId={tripId} photos={photos} setPhotos={setPhotos} angles={[]} /></div>
      {file.isError && <p className="mt-3 text-sm text-red-300">{(file.error as Error).message}</p>}
      <button onClick={() => file.mutate()} disabled={file.isPending || description.trim().length < 10 || !(Number(amount) > 0)} className="btn-primary mt-4 w-full py-3 disabled:opacity-50">
        {file.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit claim"}
      </button>
    </div>
  );
}

export default function Handover() {
  const { id = "" } = useParams();
  const qc = useQueryClient();
  const [claiming, setClaiming] = useState(false);
  const { data: h, isLoading, error } = useQuery({ queryKey: ["handover", id], queryFn: () => getHandover(id) });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["handover", id] }); qc.invalidateQueries({ queryKey: ["my-trips"] }); };

  if (isLoading) return <div className="container-rush flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-slate-500" /></div>;
  if (error || !h) return <div className="container-rush py-20 text-center text-slate-400">{(error as Error)?.message || "Trip not found"}</div>;

  const t = h.trip;
  const checkIn = h.inspections.find((i) => i.phase === "check_in");
  const checkOut = h.inspections.find((i) => i.phase === "check_out");
  const fuelLabel = h.vehicle?.fuelType === "electric" ? "Battery" : "Fuel";
  const back = h.role === "host" ? "/host/bookings" : h.role === "admin" ? "/admin/trips" : "/trips";

  return (
    <div className="container-rush max-w-4xl py-8">
      <Link to={back} className="mb-5 inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white"><ChevronLeft className="h-4 w-4" /> Back</Link>

      <div className="flex flex-wrap items-center gap-4">
        {h.vehicle?.imageUrl && <img src={h.vehicle.imageUrl} alt="" className="h-16 w-24 rounded-xl object-cover" />}
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{h.vehicle?.name ?? "Trip"}</h1>
          <p className="text-sm text-slate-400">{fmt(t.startDate)} → {fmt(t.endDate)} · {h.vehicle?.locationAddress}</p>
        </div>
      </div>

      {/* Progress */}
      <ol className="mt-6 grid grid-cols-3 gap-2 text-xs">
        {[
          { label: "Check in", done: !!checkIn },
          { label: "On trip", done: t.status === "active" || t.status === "completed" },
          { label: "Check out", done: !!checkOut || t.status === "completed" },
        ].map((s) => (
          <li key={s.label} className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 font-semibold ${s.done ? "bg-emerald-500/15 text-emerald-300" : "bg-white/5 text-slate-400"}`}>
            {s.done ? <CheckCircle2 className="h-4 w-4" /> : <Clock className="h-4 w-4" />} {s.label}
          </li>
        ))}
      </ol>

      <div className="mt-6 space-y-5">
        {!checkIn && ["upcoming", "confirmed"].includes(t.status) && (
          h.canCheckIn ? <InspectionForm tripId={t.id} phase="check_in" angles={h.requiredAngles} fuelLabel={fuelLabel} onDone={refresh} />
            : <div className="panel p-5 text-sm text-slate-300"><Clock className="mr-1.5 inline h-4 w-4 text-brand-cyan" /> Check-in opens 2 hours before pickup ({fmt(t.startDate)}).</div>
        )}
        {h.canCheckOut && !checkOut && <InspectionForm tripId={t.id} phase="check_out" angles={h.requiredAngles} fuelLabel={fuelLabel} onDone={refresh} />}

        {checkIn && <InspectionView tripId={t.id} i={checkIn} />}
        {checkOut && <InspectionView tripId={t.id} i={checkOut} />}

        {h.claims.length > 0 && (
          <div className="panel p-5">
            <h2 className="font-bold">Claims</h2>
            <ul className="mt-3 divide-y divide-white/5">
              {h.claims.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span><FileWarning className="mr-1.5 inline h-4 w-4 text-amber-300" />{CLAIM_CATEGORIES[c.category]} · {money(c.amountRequested)}</span>
                  <Link to={`/claims/${c.id}`} className="text-brand-cyan hover:underline">{c.status.replace("_", " ")} →</Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {h.canFileClaim && (claiming
          ? <ClaimForm tripId={t.id} onDone={() => { setClaiming(false); refresh(); }} />
          : (
            <button onClick={() => setClaiming(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-400/30 bg-amber-500/10 py-3 text-sm font-semibold text-amber-200 hover:bg-amber-500/15">
              <AlertTriangle className="h-4 w-4" /> Report damage or another problem (until {fmt(h.claimWindowEndsAt)})
            </button>
          ))}
      </div>
    </div>
  );
}
