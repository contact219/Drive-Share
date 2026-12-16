import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck, BadgeCheck, XCircle, RotateCcw, FileText, Mail, Phone, Clock } from "lucide-react";
import { adminGetVerifications, adminVerifyDecision, Verification, DOCUMENT_TYPES, rates } from "../../lib/api";
import { money, titleCase } from "../../lib/format";
import {
  PageHeader, Button, StatusPill, Tabs, Spinner, EmptyState, Drawer, Field, inputClass,
  SearchInput, ErrorBanner, useAdminUi, errMsg, Card, fmtDate, timeAgo,
} from "../../components/admin/ui";

type Filter = "pending" | "approved" | "rejected" | "all";

const REJECTION_TEMPLATES = [
  "Photos are unclear or don't show the whole vehicle",
  "Registration or proof of ownership is missing",
  "Insurance document is missing or expired",
  "Listing details don't match the vehicle",
  "Vehicle doesn't meet age or condition requirements",
];

export default function AdminVerificationsPage() {
  const [filter, setFilter] = useState<Filter>("pending");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const { data: all = [], isLoading, error } = useQuery({ queryKey: ["admin-verifications"], queryFn: () => adminGetVerifications("all") });

  const counts = useMemo(() => ({
    pending: all.filter((v) => v.status === "pending").length,
    approved: all.filter((v) => v.status === "approved").length,
    rejected: all.filter((v) => v.status === "rejected").length,
    all: all.length,
  }), [all]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all
      .filter((v) => filter === "all" || v.status === filter)
      .filter((v) => !q || [v.vehicle?.name, v.ownerName, v.ownerEmail, v.vehicle?.locationAddress].some((f) => f?.toLowerCase().includes(q)))
      // Oldest pending first, so nothing waits too long.
      .sort((a, b) => filter === "pending"
        ? new Date(a.submittedAt ?? 0).getTime() - new Date(b.submittedAt ?? 0).getTime()
        : new Date(b.decidedAt ?? b.submittedAt ?? 0).getTime() - new Date(a.decidedAt ?? a.submittedAt ?? 0).getTime());
  }, [all, filter, search]);

  const open = all.find((v) => v.id === openId) ?? null;

  return (
    <div>
      <PageHeader title="Verifications" subtitle="Review host listings before they go live on the marketplace." />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Tabs<Filter> value={filter} onChange={setFilter} options={[
          { value: "pending", label: "Needs review", count: counts.pending },
          { value: "approved", label: "Approved", count: counts.approved },
          { value: "rejected", label: "Rejected", count: counts.rejected },
          { value: "all", label: "All", count: counts.all },
        ]} />
        <SearchInput value={search} onChange={setSearch} placeholder="Search vehicle, host, city…" className="min-w-[220px] flex-1" />
      </div>

      <div className="mt-5">
        {error ? <ErrorBanner error={error} />
          : isLoading ? <Spinner />
          : shown.length === 0 ? (
            <Card><EmptyState icon={filter === "pending" ? BadgeCheck : ShieldCheck}
              title={filter === "pending" ? "All caught up" : "Nothing here"}
              body={filter === "pending" ? "There are no listings waiting for review." : "No listings match this filter."} /></Card>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {shown.map((v) => {
                const ageDays = v.submittedAt ? (Date.now() - new Date(v.submittedAt).getTime()) / 864e5 : 0;
                return (
                  <button key={v.id} onClick={() => setOpenId(v.id)}
                    className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left transition hover:border-brand-cyan/40 hover:bg-white/[0.05]">
                    {v.vehicle?.imageUrl
                      ? <img src={v.vehicle.imageUrl} alt="" className="h-24 w-32 shrink-0 rounded-xl bg-white/5 object-cover" />
                      : <div className="flex h-24 w-32 shrink-0 items-center justify-center rounded-xl bg-white/5"><ShieldCheck className="h-6 w-6 text-slate-500" /></div>}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate font-bold text-white">{v.vehicle?.name ?? "Vehicle removed"}</div>
                          <div className="text-xs text-slate-400">{v.vehicle ? `${v.vehicle.year} · ${titleCase(v.vehicle.type)} · ${money(rates(v.vehicle).daily)}/day` : "—"}</div>
                        </div>
                        <StatusPill status={v.status} />
                      </div>
                      <div className="mt-2 truncate text-sm text-slate-300">{v.ownerName}</div>
                      <div className="truncate text-xs text-slate-500">{v.ownerEmail}</div>
                      <div className={`mt-2 flex items-center gap-1 text-xs ${v.status === "pending" && ageDays > 2 ? "text-amber-300" : "text-slate-500"}`}>
                        <Clock className="h-3 w-3" />
                        {v.status === "pending" ? `Submitted ${timeAgo(v.submittedAt)}` : `${titleCase(v.status)} ${timeAgo(v.decidedAt)}${v.reviewerName ? ` by ${v.reviewerName}` : ""}`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
      </div>

      {open && <ReviewDrawer v={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function ReviewDrawer({ v, onClose }: { v: Verification; onClose: () => void }) {
  const qc = useQueryClient();
  const { toast, confirm } = useAdminUi();
  const [mode, setMode] = useState<"view" | "reject">("view");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState(v.reviewNotes ?? "");

  const decide = useMutation({
    mutationFn: (status: "approved" | "rejected" | "pending") => adminVerifyDecision(v.id, status, notes || undefined, status === "rejected" ? reason : undefined),
    onSuccess: (_r, status) => {
      qc.invalidateQueries({ queryKey: ["admin-verifications"] });
      qc.invalidateQueries({ queryKey: ["admin-vehicles"] });
      qc.invalidateQueries({ queryKey: ["admin-overview"] });
      toast(status === "approved" ? `${v.vehicle?.name ?? "Listing"} approved and live` : status === "rejected" ? "Listing rejected — host notified" : "Moved back to review");
      onClose();
    },
    onError: (e) => toast(errMsg(e), "error"),
  });

  const docs = v.owner?.documents ?? [];
  const vehicle = v.vehicle;

  return (
    <Drawer
      title={vehicle?.name ?? "Listing review"}
      subtitle={<span className="inline-flex items-center gap-2"><StatusPill status={v.status} /> Submitted {fmtDate(v.submittedAt, true)}</span>}
      onClose={onClose}
      footer={mode === "reject" ? (<>
        <Button onClick={() => setMode("view")}>Back</Button>
        <Button variant="danger" icon={XCircle} loading={decide.isPending} disabled={!reason.trim()} onClick={() => decide.mutate("rejected")}>Reject and notify host</Button>
      </>) : v.status === "pending" ? (<>
        <Button variant="danger" icon={XCircle} onClick={() => setMode("reject")}>Reject</Button>
        <Button variant="success" icon={BadgeCheck} loading={decide.isPending} onClick={() => decide.mutate("approved")}>Approve and publish</Button>
      </>) : (<>
        <Button icon={RotateCcw} loading={decide.isPending && decide.variables === "pending"} onClick={async () => {
          if (await confirm({ title: "Reopen this review?", body: "The listing is hidden from the marketplace until it's approved again." })) decide.mutate("pending");
        }}>Reopen review</Button>
        {v.status === "rejected" && <Button variant="success" icon={BadgeCheck} loading={decide.isPending && decide.variables === "approved"} onClick={() => decide.mutate("approved")}>Approve instead</Button>}
      </>)}
    >
      {mode === "reject" ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-300">The host sees this reason in their dashboard and by email. Editing the listing sends it back to review.</p>
          <div className="flex flex-wrap gap-1.5">
            {REJECTION_TEMPLATES.map((t) => (
              <button key={t} onClick={() => setReason(t)} className={`rounded-full px-3 py-1 text-xs ${reason === t ? "bg-red-500/20 text-red-200" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}>{t}</button>
            ))}
          </div>
          <Field label="Reason shown to host *"><textarea rows={3} className={`${inputClass} resize-none`} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <Field label="Internal note" hint="Only visible to admins"><textarea rows={2} className={`${inputClass} resize-none`} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        </div>
      ) : (
        <div className="space-y-6">
          {vehicle?.imageUrl && <img src={vehicle.imageUrl} alt="" className="aspect-[16/9] w-full rounded-xl bg-white/5 object-cover" />}

          {vehicle ? (
            <section>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Vehicle</h4>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {[
                  ["Make / model", `${vehicle.brand} ${vehicle.model}`], ["Year", vehicle.year],
                  ["Type", titleCase(vehicle.type)], ["Seats", vehicle.seats],
                  ["Fuel", titleCase(vehicle.fuelType)], ["Transmission", titleCase(vehicle.transmission)],
                  ["Rates", `${money(rates(vehicle).daily)}/day · ${money(rates(vehicle).hourly)}/hr`], ["Pickup", vehicle.locationAddress],
                ].map(([k, val]) => (<div key={String(k)}><dt className="text-xs text-slate-500">{k}</dt><dd className="text-slate-200">{val}</dd></div>))}
              </dl>
              {vehicle.features?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">{vehicle.features.map((f) => <span key={f} className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-slate-300">{f}</span>)}</div>
              )}
            </section>
          ) : <ErrorBanner error="The vehicle for this verification no longer exists." />}

          <section>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Host</h4>
            <div className="rounded-xl border border-white/10 p-4">
              <div className="font-semibold text-white">{v.ownerName}</div>
              <div className="mt-1 space-y-0.5 text-sm text-slate-400">
                {v.ownerEmail && <div className="flex items-center gap-2"><Mail className="h-3.5 w-3.5" /><a href={`mailto:${v.ownerEmail}`} className="hover:text-brand-cyan">{v.ownerEmail}</a></div>}
                {v.owner?.phone && <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5" />{v.owner.phone}</div>}
                {v.owner?.createdAt && <div className="text-xs">Member since {fmtDate(v.owner.createdAt)}</div>}
              </div>
            </div>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Host documents</h4>
              <a href="/admin/documents" className="text-xs text-brand-cyan hover:underline">Open documents</a>
            </div>
            {docs.length === 0 ? (
              <p className="rounded-xl border border-dashed border-amber-400/30 bg-amber-500/5 p-3 text-sm text-amber-200">This host hasn't uploaded any documents yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {docs.map((d) => (
                  <li key={d.id} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2 text-sm">
                    <span className="flex items-center gap-2 text-slate-300"><FileText className="h-4 w-4 text-slate-500" />{DOCUMENT_TYPES[d.documentType] ?? d.documentType}</span>
                    <StatusPill status={d.verificationStatus} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {(v.rejectionReason || v.reviewNotes || v.reviewerName) && (
            <section>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Review history</h4>
              <div className="space-y-1 text-sm">
                {v.reviewerName && <p className="text-slate-400">Decided by {v.reviewerName} on {fmtDate(v.decidedAt, true)}</p>}
                {v.rejectionReason && <p className="text-red-300">Reason: {v.rejectionReason}</p>}
                {v.reviewNotes && <p className="text-slate-400">Note: {v.reviewNotes}</p>}
              </div>
            </section>
          )}

          {v.status === "pending" && (
            <Field label="Internal note (optional)"><textarea rows={2} className={`${inputClass} resize-none`} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Visible to admins only" /></Field>
          )}
        </div>
      )}
    </Drawer>
  );
}
