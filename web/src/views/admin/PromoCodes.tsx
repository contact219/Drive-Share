import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Tag, Pencil, Trash2 } from "lucide-react";
import { adminGetPromos, adminCreatePromo, adminUpdatePromo, adminDeletePromo, PromoCode, PromoInput } from "../../lib/api";
import {
  PageHeader, Card, Button, Pill, Spinner, EmptyState, ErrorBanner, Modal, Field, inputClass, Toggle, useAdminUi, errMsg, fmtDate,
} from "../../components/admin/ui";
import { money } from "../../lib/format";

const describe = (p: PromoCode) => `${p.discountType === "percent" ? `${Number(p.amount)}% off` : `${money(p.amount)} off`}${p.maxDiscount ? ` (max ${money(p.maxDiscount)})` : ""}`;
const toLocal = (iso?: string | null) => (iso ? iso.slice(0, 10) : "");

function promoState(p: PromoCode): { label: string; tone: "green" | "amber" | "slate" | "red" } {
  const now = Date.now();
  if (!p.isActive) return { label: "Paused", tone: "slate" };
  if (p.endsAt && new Date(p.endsAt).getTime() < now) return { label: "Ended", tone: "slate" };
  if (p.startsAt && new Date(p.startsAt).getTime() > now) return { label: "Scheduled", tone: "amber" };
  if (p.maxRedemptions && p.redemptions >= p.maxRedemptions) return { label: "Used up", tone: "red" };
  return { label: "Live", tone: "green" };
}

export default function AdminPromoCodes() {
  const qc = useQueryClient();
  const { toast, confirm } = useAdminUi();
  const [editing, setEditing] = useState<PromoCode | "new" | null>(null);
  const { data: promos = [], isLoading, error } = useQuery({ queryKey: ["admin-promos"], queryFn: adminGetPromos });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-promos"] });

  const toggle = useMutation({
    mutationFn: (p: PromoCode) => adminUpdatePromo(p.id, { isActive: !p.isActive }),
    onSuccess: (p) => { refresh(); toast(`${p.code} ${p.isActive ? "is live" : "paused"}`); },
    onError: (e) => toast(errMsg(e), "error"),
  });
  const del = useMutation({
    mutationFn: (p: PromoCode) => adminDeletePromo(p.id),
    onSuccess: (r) => { refresh(); toast(r.paused ? "Code has been used, so it was paused instead (kept for reports)" : "Code deleted"); },
    onError: (e) => toast(errMsg(e), "error"),
  });

  return (
    <div>
      <PageHeader title="Promo codes" subtitle="Discounts renters enter at booking. Rush pays for the discount; host payouts aren't reduced."
        actions={<Button variant="primary" icon={Plus} onClick={() => setEditing("new")}>New code</Button>} />
      <ErrorBanner error={error} />
      <Card className="mt-6 overflow-x-auto">
        {isLoading ? <div className="flex justify-center py-16"><Spinner /></div>
          : promos.length === 0 ? <EmptyState icon={Tag} title="No promo codes yet" body="Create one for a launch, a partner or a win-back email." action={<Button variant="primary" icon={Plus} onClick={() => setEditing("new")}>New code</Button>} />
          : (
          <table className="w-full min-w-[760px] text-sm">
            <thead><tr className="border-b border-white/10 text-left text-xs text-slate-400">
              <th className="px-4 py-3">Code</th><th className="px-4 py-3">Discount</th><th className="px-4 py-3">Rules</th>
              <th className="px-4 py-3 text-right">Used</th><th className="px-4 py-3 text-right">Given</th><th className="px-4 py-3">Status</th><th className="px-4 py-3" />
            </tr></thead>
            <tbody>
              {promos.map((p) => {
                const st = promoState(p);
                return (
                  <tr key={p.id} className="border-b border-white/[0.05] last:border-0">
                    <td className="px-4 py-3"><div className="font-mono font-bold text-white">{p.code}</div>{p.description && <div className="text-xs text-slate-500">{p.description}</div>}</td>
                    <td className="px-4 py-3">{describe(p)}</td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {[p.minTripTotal && `min ${money(p.minTripTotal)}`, p.firstTripOnly && "first trip only", p.perUserLimit && `${p.perUserLimit}× per person`,
                        p.endsAt && `until ${fmtDate(p.endsAt)}`].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td className="px-4 py-3 text-right">{p.redemptions}{p.maxRedemptions ? ` / ${p.maxRedemptions}` : ""}</td>
                    <td className="px-4 py-3 text-right">{money(p.discountGiven)}</td>
                    <td className="px-4 py-3"><Pill tone={st.tone}>{st.label}</Pill></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Toggle checked={p.isActive} onChange={() => toggle.mutate(p)} label={`${p.code} active`} />
                        <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(p)} aria-label={`Edit ${p.code}`} />
                        <Button size="sm" variant="ghost" icon={Trash2} aria-label={`Delete ${p.code}`} onClick={async () => {
                          if (await confirm({ title: `Delete ${p.code}?`, body: p.redemptions ? "It has been used, so it will be paused instead and kept for reporting." : "Renters won't be able to use it.", confirmLabel: p.redemptions ? "Pause" : "Delete", danger: true })) del.mutate(p);
                        }} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
      {editing && <PromoEditor promo={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={(code) => { setEditing(null); refresh(); toast(`${code} saved`); }} />}
    </div>
  );
}

function PromoEditor({ promo, onClose, onSaved }: { promo: PromoCode | null; onClose: () => void; onSaved: (code: string) => void }) {
  const [f, setF] = useState({
    code: promo?.code ?? "", description: promo?.description ?? "", discountType: promo?.discountType ?? "percent" as "percent" | "fixed",
    amount: promo ? String(Number(promo.amount)) : "", maxDiscount: promo?.maxDiscount ? String(Number(promo.maxDiscount)) : "",
    minTripTotal: promo?.minTripTotal ? String(Number(promo.minTripTotal)) : "", startsAt: toLocal(promo?.startsAt), endsAt: toLocal(promo?.endsAt),
    maxRedemptions: promo?.maxRedemptions ? String(promo.maxRedemptions) : "", perUserLimit: promo?.perUserLimit ? String(promo.perUserLimit) : "1",
    firstTripOnly: promo?.firstTripOnly ?? false, isActive: promo?.isActive ?? true,
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const save = useMutation({
    mutationFn: () => {
      const body: PromoInput = {
        ...f, code: f.code.trim().toUpperCase(),
        startsAt: f.startsAt ? new Date(f.startsAt + "T00:00:00").toISOString() : null,
        endsAt: f.endsAt ? new Date(f.endsAt + "T23:59:59").toISOString() : null,
        maxRedemptions: f.maxRedemptions ? Number(f.maxRedemptions) : null,
        perUserLimit: f.perUserLimit ? Number(f.perUserLimit) : null,
      };
      return promo ? adminUpdatePromo(promo.id, body) : adminCreatePromo(body);
    },
    onSuccess: (p) => onSaved(p.code),
  });

  return (
    <Modal title={promo ? `Edit ${promo.code}` : "New promo code"} onClose={onClose} size="lg" footer={<>
      <Button onClick={onClose}>Cancel</Button>
      <Button variant="primary" loading={save.isPending} disabled={!f.code || !(Number(f.amount) > 0)} onClick={() => save.mutate()}>Save</Button>
    </>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Code" hint="Letters and numbers, e.g. SUMMER25"><input className={`${inputClass} font-mono uppercase`} value={f.code} disabled={!!promo} onChange={(e) => set("code", e.target.value.toUpperCase())} /></Field>
        <Field label="Internal note"><input className={inputClass} value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Instagram summer campaign" /></Field>
        <Field label="Discount type">
          <select className={inputClass} value={f.discountType} onChange={(e) => set("discountType", e.target.value as "percent" | "fixed")}>
            <option value="percent">Percent off the rental</option><option value="fixed">Dollar amount off</option>
          </select>
        </Field>
        <Field label={f.discountType === "percent" ? "Percent" : "Amount (USD)"}><input className={inputClass} type="number" min={0} step="0.01" value={f.amount} onChange={(e) => set("amount", e.target.value)} /></Field>
        {f.discountType === "percent" && <Field label="Maximum discount (USD)" hint="Optional cap"><input className={inputClass} type="number" min={0} value={f.maxDiscount} onChange={(e) => set("maxDiscount", e.target.value)} /></Field>}
        <Field label="Minimum rental (USD)" hint="Optional"><input className={inputClass} type="number" min={0} value={f.minTripTotal} onChange={(e) => set("minTripTotal", e.target.value)} /></Field>
        <Field label="Starts" hint="Optional"><input className={inputClass} type="date" value={f.startsAt} onChange={(e) => set("startsAt", e.target.value)} /></Field>
        <Field label="Ends" hint="Optional"><input className={inputClass} type="date" value={f.endsAt} onChange={(e) => set("endsAt", e.target.value)} /></Field>
        <Field label="Total uses allowed" hint="Blank = unlimited"><input className={inputClass} type="number" min={1} value={f.maxRedemptions} onChange={(e) => set("maxRedemptions", e.target.value)} /></Field>
        <Field label="Uses per person" hint="Blank = unlimited"><input className={inputClass} type="number" min={1} value={f.perUserLimit} onChange={(e) => set("perUserLimit", e.target.value)} /></Field>
      </div>
      <div className="mt-4 space-y-3">
        <div className="flex items-center justify-between rounded-xl border border-white/10 p-3 text-sm"><span>First trip only</span><Toggle checked={f.firstTripOnly} onChange={(v) => set("firstTripOnly", v)} label="First trip only" /></div>
        <div className="flex items-center justify-between rounded-xl border border-white/10 p-3 text-sm"><span>Active</span><Toggle checked={f.isActive} onChange={(v) => set("isActive", v)} label="Active" /></div>
      </div>
      {save.isError && <p className="mt-3 text-sm text-red-300">{errMsg(save.error)}</p>}
    </Modal>
  );
}
