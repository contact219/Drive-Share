import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { adminGetClaims, adminGetClaim, adminDecideClaim, CLAIM_CATEGORIES, DamageClaim } from "../../lib/api";
import {
  PageHeader, Card, Button, StatusPill, Tabs, Spinner, EmptyState, ErrorBanner, Drawer, Field, inputClass, useAdminUi, errMsg, fmtDate,
} from "../../components/admin/ui";
import TripPhoto from "../../components/TripPhoto";
import { money } from "../../lib/format";

type Filter = "active" | "approved" | "closed" | "";

export default function AdminClaims() {
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<Filter>("active");
  const openId = params.get("open");
  const { data: claims = [], isLoading, error } = useQuery({
    queryKey: ["admin-claims", filter],
    queryFn: () => adminGetClaims(filter === "closed" ? "" : filter),
  });
  const list = filter === "closed" ? claims.filter((c) => ["denied", "paid", "closed"].includes(c.status)) : claims;

  return (
    <div>
      <PageHeader title="Damage claims" subtitle="Claims hosts file after a trip. Compare with the check-in and check-out photos, then decide." />
      <div className="mt-5">
        <Tabs<Filter> value={filter} onChange={setFilter} options={[
          { value: "active", label: "Needs attention" }, { value: "approved", label: "Approved (to pay)" },
          { value: "closed", label: "Closed" }, { value: "", label: "All" },
        ]} />
      </div>
      <ErrorBanner error={error} />
      <Card className="mt-4 overflow-x-auto">
        {isLoading ? <div className="flex justify-center py-16"><Spinner /></div>
          : list.length === 0 ? <EmptyState icon={AlertTriangle} title="No claims here" body="When a host reports damage after a trip, it shows up here." />
          : (
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-white/10 text-left text-xs text-slate-400">
              <th className="px-4 py-3">Filed</th><th className="px-4 py-3">Car</th><th className="px-4 py-3">Host → renter</th>
              <th className="px-4 py-3">Type</th><th className="px-4 py-3 text-right">Requested</th><th className="px-4 py-3">Status</th>
            </tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} onClick={() => setParams({ open: c.id })} className="cursor-pointer border-b border-white/[0.05] last:border-0 hover:bg-white/[0.03]">
                  <td className="px-4 py-3 text-slate-400">{fmtDate(c.createdAt)}</td>
                  <td className="px-4 py-3 font-medium">{c.vehicle?.name ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-300">{c.filer?.name ?? "—"} → {c.against?.name ?? "—"}</td>
                  <td className="px-4 py-3">{CLAIM_CATEGORIES[c.category]}</td>
                  <td className="px-4 py-3 text-right font-semibold">{money(c.amountRequested)}</td>
                  <td className="px-4 py-3"><StatusPill status={c.status} label={c.status.replace("_", " ")} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {openId && <ClaimDrawer id={openId} onClose={() => setParams({})} />}
    </div>
  );
}

function ClaimDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const { toast } = useAdminUi();
  const { data: c, isLoading } = useQuery({ queryKey: ["admin-claim", id], queryFn: () => adminGetClaim(id) });
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => { if (c) setAmount(c.amountApproved ?? c.amountRequested); }, [c]);

  const decide = useMutation({
    mutationFn: (status: string) => adminDecideClaim(id, { status, amountApproved: status === "approved" ? Number(amount) : undefined, note }),
    onSuccess: (updated: DamageClaim) => {
      toast(`Claim ${updated.status.replace("_", " ")}`);
      setNote("");
      qc.invalidateQueries({ queryKey: ["admin-claims"] });
      qc.invalidateQueries({ queryKey: ["admin-claim", id] });
      qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (e) => toast(errMsg(e), "error"),
  });

  return (
    <Drawer title={c ? `${CLAIM_CATEGORIES[c.category]} · ${money(c.amountRequested)}` : "Claim"} subtitle={c ? `${c.vehicle?.name} · ${c.filer?.name} → ${c.against?.name}` : undefined} onClose={onClose}
      footer={c && !["paid", "closed"].includes(c.status) && <>
        {["open", "under_review"].includes(c.status) && <Button variant="danger" loading={decide.isPending} onClick={() => decide.mutate("denied")} disabled={!note.trim()} title={!note.trim() ? "Add a note explaining why" : undefined}>Deny</Button>}
        {c.status === "open" && <Button onClick={() => decide.mutate("under_review")} loading={decide.isPending}>Mark under review</Button>}
        {["open", "under_review"].includes(c.status) && <Button variant="success" loading={decide.isPending} disabled={!(Number(amount) > 0)} onClick={() => decide.mutate("approved")}>Approve {Number(amount) > 0 ? money(amount) : ""}</Button>}
        {c.status === "approved" && <Button variant="primary" loading={decide.isPending} onClick={() => decide.mutate("paid")}>Mark as paid</Button>}
        {["approved", "denied"].includes(c.status) && <Button onClick={() => decide.mutate("closed")} loading={decide.isPending}>Close</Button>}
      </>}>
      {isLoading || !c ? <Spinner /> : (
        <div className="space-y-6 text-sm">
          <div className="flex items-center gap-3"><StatusPill status={c.status} label={c.status.replace("_", " ")} />{c.amountApproved && <span className="text-emerald-300">Approved {money(c.amountApproved)}</span>}</div>

          {(c.inspections ?? []).map((i) => (
            <section key={i.id}>
              <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500">{i.phase === "check_in" ? "Check-in" : "Check-out"} · {fmtDate(i.createdAt, true)}</h4>
              <div className="mt-2 grid grid-cols-4 gap-2">{i.photos.map((p) => <TripPhoto key={p.file} tripId={c.tripId} file={p.file} label={p.label} className="aspect-square w-full" />)}</div>
              <p className="mt-1 text-xs text-slate-400">Fuel {i.fuelLevel ?? "—"}%{i.odometer != null ? ` · ${i.odometer.toLocaleString()} mi` : ""}{i.notes ? ` · “${i.notes}”` : ""}</p>
            </section>
          ))}
          {(c.inspections ?? []).length === 0 && <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-amber-200">No check-in or check-out photos were taken for this trip.</p>}

          {c.photos.length > 0 && (
            <section>
              <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500">Claim evidence</h4>
              <div className="mt-2 grid grid-cols-4 gap-2">{c.photos.map((p) => <TripPhoto key={p.file} tripId={c.tripId} file={p.file} label={p.label} className="aspect-square w-full" />)}</div>
            </section>
          )}

          <section>
            <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500">Timeline</h4>
            <ol className="mt-2 space-y-2">
              {c.events.map((e, i) => (
                <li key={i} className="rounded-xl border border-white/10 p-3">
                  <div className="flex justify-between text-xs text-slate-400"><span className="font-semibold text-slate-200">{e.byName} ({e.role})</span><span>{fmtDate(e.at, true)}</span></div>
                  <p className="mt-1 whitespace-pre-wrap text-slate-200">{e.text}</p>
                </li>
              ))}
            </ol>
          </section>

          {!["paid", "closed"].includes(c.status) && (
            <section className="space-y-3">
              {["open", "under_review"].includes(c.status) && (
                <Field label="Approved amount (USD)" hint={`Requested ${money(c.amountRequested)}`}><input className={inputClass} type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
              )}
              <Field label="Note to both parties" hint="Required to deny. Sent with the decision.">
                <textarea className={`${inputClass} min-h-[80px]`} value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
              {c.status === "approved" && <p className="text-xs text-slate-500">Collect the approved amount from the renter (e.g. a PayPal invoice or Payments → manual charge), pay the host, then mark as paid.</p>}
            </section>
          )}
        </div>
      )}
    </Drawer>
  );
}
