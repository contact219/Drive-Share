import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Plus, Pencil, Trash2 } from "lucide-react";
import {
  adminGetServiceAreas, adminCreateServiceArea, adminUpdateServiceArea, adminDeleteServiceArea,
  ServiceArea, ServiceAreaInput,
} from "../../lib/api";
import {
  PageHeader, Button, StatusPill, Spinner, EmptyState, Modal, Field, inputClass, SearchInput,
  ErrorBanner, useAdminUi, errMsg, Card, Toggle, fmtDate,
} from "../../components/admin/ui";

const STATES: [string, string][] = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"], ["CO", "Colorado"],
  ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "District of Columbia"], ["FL", "Florida"], ["GA", "Georgia"],
  ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"],
  ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"], ["MA", "Massachusetts"],
  ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"],
  ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"], ["NM", "New Mexico"],
  ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"], ["OK", "Oklahoma"],
  ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"], ["SD", "South Dakota"],
  ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"], ["VA", "Virginia"], ["WA", "Washington"],
  ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
];

export default function AdminServiceAreasPage() {
  const qc = useQueryClient();
  const { toast, confirm } = useAdminUi();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<ServiceArea | "new" | null>(null);

  const { data: areas = [], isLoading, error } = useQuery({ queryKey: ["admin-service-areas"], queryFn: adminGetServiceAreas });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-service-areas"] }); qc.invalidateQueries({ queryKey: ["admin-overview"] }); };

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return areas.filter((a) => !q || `${a.city} ${a.state} ${a.stateCode}`.toLowerCase().includes(q));
  }, [areas, search]);

  const toggle = useMutation({
    mutationFn: (a: ServiceArea) => adminUpdateServiceArea(a.id, { isActive: !a.isActive }),
    onSuccess: (a) => { refresh(); toast(`${a.city} is now ${a.isActive ? "active" : "paused"}`); },
    onError: (e) => toast(errMsg(e), "error"),
  });
  const del = useMutation({
    mutationFn: (a: ServiceArea) => adminDeleteServiceArea(a.id),
    onSuccess: (_r, a) => { refresh(); toast(`${a.city}, ${a.stateCode} removed`); },
    onError: (e) => toast(errMsg(e), "error"),
  });

  const active = areas.filter((a) => a.isActive).length;

  return (
    <div>
      <PageHeader
        title="Service areas"
        subtitle={`${active} active market${active === 1 ? "" : "s"} · ${areas.length - active} paused`}
        actions={<Button variant="primary" icon={Plus} onClick={() => setEditing("new")}>Add area</Button>}
      />

      <SearchInput value={search} onChange={setSearch} placeholder="Search city or state…" className="mt-6 max-w-md" />

      <Card className="mt-4 overflow-hidden">
        {error ? <div className="p-4"><ErrorBanner error={error} /></div>
          : isLoading ? <Spinner />
          : shown.length === 0 ? (
            <EmptyState icon={MapPin} title={areas.length ? "No areas match" : "No service areas yet"}
              body={areas.length ? "Try a different search." : "Add the cities where Rush operates. Active areas are published to the app and website."}
              action={!areas.length && <Button variant="primary" icon={Plus} onClick={() => setEditing("new")}>Add your first area</Button>} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-left text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-4 py-3 font-semibold">Market</th>
                    <th className="px-4 py-3 font-semibold">Coverage</th>
                    <th className="px-4 py-3 font-semibold">Vehicles</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((a) => (
                    <tr key={a.id} className="border-b border-white/[0.05] last:border-0 hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className={`rounded-lg p-2 ${a.isActive ? "bg-brand-cyan/10 text-brand-cyan" : "bg-white/5 text-slate-500"}`}><MapPin className="h-4 w-4" /></div>
                          <div>
                            <div className="font-semibold text-white">{a.city}, {a.stateCode}</div>
                            <div className="text-xs text-slate-500">{a.state} · added {fmtDate(a.createdAt)}</div>
                          </div>
                        </div>
                        {a.notes && <div className="mt-1 max-w-xs truncate pl-11 text-xs text-slate-500">{a.notes}</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-400">{a.radiusMiles ?? 25} mi radius{a.centerLat && a.centerLng ? "" : <span className="ml-1 text-xs text-slate-600">(no center set)</span>}</td>
                      <td className="px-4 py-3 text-slate-300">{a.liveVehicleCount ?? 0} live <span className="text-slate-500">/ {a.vehicleCount ?? 0}</span></td>
                      <td className="px-4 py-3"><StatusPill status={a.isActive ? "active" : "paused"} /></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Toggle checked={a.isActive} disabled={toggle.isPending} onChange={() => toggle.mutate(a)} label={a.isActive ? `Pause ${a.city}` : `Activate ${a.city}`} />
                          <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(a)} aria-label={`Edit ${a.city}`} />
                          <Button size="sm" variant="ghost" icon={Trash2} className="hover:text-red-300" aria-label={`Remove ${a.city}`} onClick={async () => {
                            if (await confirm({ title: `Remove ${a.city}, ${a.stateCode}?`, body: "Vehicles in this city stay listed. Pausing the area is usually the better option.", confirmLabel: "Remove area", danger: true })) del.mutate(a);
                          }} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </Card>

      {editing && <AreaEditor area={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={(msg) => { refresh(); setEditing(null); toast(msg); }} />}
    </div>
  );
}

function AreaEditor({ area, onClose, onSaved }: { area: ServiceArea | null; onClose: () => void; onSaved: (msg: string) => void }) {
  const [form, setForm] = useState<ServiceAreaInput>({
    city: area?.city ?? "", state: area?.state ?? "Texas", stateCode: area?.stateCode ?? "TX",
    isActive: area?.isActive ?? true, centerLat: area?.centerLat ?? "", centerLng: area?.centerLng ?? "",
    radiusMiles: area?.radiusMiles ?? 25, notes: area?.notes ?? "",
  });
  const [error, setError] = useState("");
  const set = <K extends keyof ServiceAreaInput>(k: K, v: ServiceAreaInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: () => area ? adminUpdateServiceArea(area.id, form) : adminCreateServiceArea(form),
    onSuccess: (a) => onSaved(area ? `${a.city} saved` : `${a.city}, ${a.stateCode} added`),
    onError: (e) => setError(errMsg(e)),
  });

  return (
    <Modal title={area ? `Edit ${area.city}` : "Add service area"} onClose={onClose} footer={<>
      <Button onClick={onClose}>Cancel</Button>
      <Button variant="primary" loading={save.isPending} disabled={!form.city.trim()} onClick={() => { setError(""); save.mutate(); }}>{area ? "Save" : "Add area"}</Button>
    </>}>
      <div className="space-y-4">
        {error && <ErrorBanner error={error} />}
        <div className="grid grid-cols-2 gap-3">
          <Field label="City *"><input className={inputClass} value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="Dallas" autoFocus /></Field>
          <Field label="State *">
            <select className={inputClass} value={form.stateCode} onChange={(e) => {
              const st = STATES.find(([c]) => c === e.target.value);
              setForm((f) => ({ ...f, stateCode: e.target.value, state: st?.[1] ?? f.state }));
            }}>
              {STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </select>
          </Field>
          <Field label="Center latitude" hint="Optional"><input className={inputClass} value={form.centerLat ?? ""} onChange={(e) => set("centerLat", e.target.value)} placeholder="32.7767" /></Field>
          <Field label="Center longitude"><input className={inputClass} value={form.centerLng ?? ""} onChange={(e) => set("centerLng", e.target.value)} placeholder="-96.7970" /></Field>
          <Field label="Coverage radius (miles)"><input type="number" min={1} max={500} className={inputClass} value={form.radiusMiles ?? 25} onChange={(e) => set("radiusMiles", Number(e.target.value))} /></Field>
        </div>
        <Field label="Notes" hint="Internal — e.g. launch date, airport pickup rules"><textarea rows={2} className={`${inputClass} resize-none`} value={form.notes ?? ""} onChange={(e) => set("notes", e.target.value)} /></Field>
        <div className="flex items-center justify-between rounded-xl border border-white/10 p-3">
          <div><div className="text-sm font-semibold">Active</div><div className="text-xs text-slate-500">Active areas are shown to customers.</div></div>
          <Toggle checked={form.isActive} onChange={(v) => set("isActive", v)} label="Active" />
        </div>
      </div>
    </Modal>
  );
}
