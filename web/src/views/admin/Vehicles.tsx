import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Car, Plus, Pencil, Trash2, Eye, EyeOff, ImagePlus, Loader2, X } from "lucide-react";
import {
  adminGetVehicles, adminCreateVehicle, adminUpdateVehicle, adminDeleteVehicle, adminBulkVehicles,
  adminGetUsers, uploadVehicleImage, AdminVehicle, AdminVehicleInput,
  rates,
} from "../../lib/api";
import { money, titleCase, cityFrom } from "../../lib/format";
import {
  PageHeader, Button, StatusPill, Pill, SearchInput, Tabs, Spinner, EmptyState, Drawer, Field,
  inputClass, Toggle, ErrorBanner, useAdminUi, errMsg, Card,
} from "../../components/admin/ui";

const TYPES = ["sedan", "suv", "sports", "luxury", "electric", "compact", "coupe", "convertible", "van", "minivan", "truck"];
const FUELS = ["gas", "hybrid", "electric", "diesel"];
const COMMON_FEATURES = ["Bluetooth", "Apple CarPlay", "Android Auto", "Backup camera", "GPS", "Heated seats", "Sunroof", "USB charger", "Keyless entry", "AWD", "Pet friendly", "Child seat"];

type StatusFilter = "all" | "live" | "hidden" | "review";

function vehicleState(v: AdminVehicle): { key: StatusFilter; label: string; status: string } {
  if (v.verificationStatus === "pending") return { key: "review", label: "In review", status: "pending" };
  if (v.verificationStatus === "rejected") return { key: "hidden", label: "Rejected", status: "rejected" };
  return v.isAvailable ? { key: "live", label: "Live", status: "active" } : { key: "hidden", label: "Hidden", status: "hidden" };
}

export default function AdminVehiclesPage() {
  const qc = useQueryClient();
  const { toast, confirm } = useAdminUi();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [type, setType] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<AdminVehicle | "new" | null>(null);

  const { data: vehicles = [], isLoading, error } = useQuery({ queryKey: ["admin-vehicles"], queryFn: adminGetVehicles });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-vehicles"] });
    qc.invalidateQueries({ queryKey: ["admin-overview"] });
  };

  const counts = useMemo(() => {
    const c = { all: vehicles.length, live: 0, hidden: 0, review: 0 };
    vehicles.forEach((v) => { c[vehicleState(v).key]++; });
    return c;
  }, [vehicles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (status !== "all" && vehicleState(v).key !== status) return false;
      if (type && v.type !== type) return false;
      if (!q) return true;
      return [v.name, v.brand, v.model, v.locationAddress, v.owner?.name, v.owner?.email, String(v.year)]
        .some((f) => f?.toLowerCase().includes(q));
    });
  }, [vehicles, search, status, type]);

  const toggleMut = useMutation({
    mutationFn: (v: AdminVehicle) => adminUpdateVehicle(v.id, { isAvailable: !v.isAvailable }),
    onSuccess: (_d, v) => { refresh(); toast(`${v.name} is now ${v.isAvailable ? "hidden" : "live"}`); },
    onError: (e) => toast(errMsg(e), "error"),
  });

  const deleteMut = useMutation({
    mutationFn: (v: AdminVehicle) => adminDeleteVehicle(v.id),
    onSuccess: (_d, v) => { refresh(); toast(`${v.name} deleted`); },
    onError: (e) => toast(errMsg(e), "error"),
  });

  const bulkMut = useMutation({
    mutationFn: (action: "publish" | "hide") => adminBulkVehicles([...selected], action),
    onSuccess: (r, action) => { refresh(); setSelected(new Set()); toast(`${r.updated} vehicle(s) ${action === "publish" ? "published" : "hidden"}`); },
    onError: (e) => toast(errMsg(e), "error"),
  });

  async function onDelete(v: AdminVehicle) {
    const ok = await confirm({
      title: `Delete ${v.name}?`,
      body: v.tripCount > 0
        ? `This car has ${v.tripCount} trip(s) on record, so it can't be deleted. Hide it instead.`
        : "This permanently removes the vehicle, its favorites, reviews and listing record. This can't be undone.",
      confirmLabel: v.tripCount > 0 ? "OK" : "Delete vehicle",
      danger: v.tripCount === 0,
    });
    if (ok && v.tripCount === 0) deleteMut.mutate(v);
  }

  const allVisibleSelected = filtered.length > 0 && filtered.every((v) => selected.has(v.id));
  const toggleAll = () => setSelected(allVisibleSelected ? new Set() : new Set(filtered.map((v) => v.id)));
  const toggleOne = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <div>
      <PageHeader
        title="Vehicles"
        subtitle={`${counts.all} total · ${counts.live} live · ${counts.hidden} hidden · ${counts.review} in review`}
        actions={<Button variant="primary" icon={Plus} onClick={() => setEditing("new")}>Add vehicle</Button>}
      />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Tabs<StatusFilter> value={status} onChange={setStatus} options={[
          { value: "all", label: "All", count: counts.all },
          { value: "live", label: "Live", count: counts.live },
          { value: "hidden", label: "Hidden", count: counts.hidden },
          { value: "review", label: "In review", count: counts.review },
        ]} />
        <select value={type} onChange={(e) => setType(e.target.value)} className={`${inputClass} w-40`} aria-label="Filter by type">
          <option value="">All types</option>
          {TYPES.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}
        </select>
        <SearchInput value={search} onChange={setSearch} placeholder="Search make, model, city, host…" className="min-w-[220px] flex-1" />
      </div>

      {selected.size > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-brand-cyan/30 bg-brand-cyan/5 px-4 py-2.5 text-sm">
          <span className="font-semibold text-brand-cyan">{selected.size} selected</span>
          <Button size="sm" variant="success" icon={Eye} loading={bulkMut.isPending && bulkMut.variables === "publish"} onClick={() => bulkMut.mutate("publish")}>Publish</Button>
          <Button size="sm" icon={EyeOff} loading={bulkMut.isPending && bulkMut.variables === "hide"} onClick={() => bulkMut.mutate("hide")}>Hide</Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
        </div>
      )}

      <Card className="mt-4 overflow-hidden">
        {error ? <div className="p-4"><ErrorBanner error={error} /></div>
          : isLoading ? <Spinner />
          : filtered.length === 0 ? (
            <EmptyState icon={Car} title={vehicles.length ? "No vehicles match these filters" : "No vehicles yet"}
              body={vehicles.length ? "Try a different search or status." : "Add your first vehicle to start taking bookings."}
              action={!vehicles.length && <Button variant="primary" icon={Plus} onClick={() => setEditing("new")}>Add vehicle</Button>} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-left text-xs uppercase tracking-wide text-slate-400">
                    <th className="w-10 px-4 py-3"><input type="checkbox" checked={allVisibleSelected} onChange={toggleAll} aria-label="Select all" className="accent-cyan-400" /></th>
                    <th className="px-4 py-3 font-semibold">Vehicle</th>
                    <th className="px-4 py-3 font-semibold">Host</th>
                    <th className="px-4 py-3 font-semibold">Location</th>
                    <th className="px-4 py-3 font-semibold">Rate</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((v) => {
                    const st = vehicleState(v);
                    return (
                      <tr key={v.id} className="border-b border-white/[0.05] last:border-0 hover:bg-white/[0.02]">
                        <td className="px-4 py-3"><input type="checkbox" checked={selected.has(v.id)} onChange={() => toggleOne(v.id)} aria-label={`Select ${v.name}`} className="accent-cyan-400" /></td>
                        <td className="px-4 py-3">
                          <button onClick={() => setEditing(v)} className="flex items-center gap-3 text-left">
                            <img src={v.imageUrl} alt="" className="h-11 w-16 rounded-lg bg-white/5 object-cover" onError={(e) => ((e.target as HTMLImageElement).style.visibility = "hidden")} />
                            <div>
                              <div className="font-semibold text-white hover:text-brand-cyan">{v.name}</div>
                              <div className="text-xs text-slate-500">{v.year} · {titleCase(v.type)} · {v.seats} seats · {titleCase(v.fuelType)}</div>
                            </div>
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          {v.owner ? (<><div className="text-slate-200">{v.owner.name}</div><div className="text-xs text-slate-500">{v.owner.email}</div></>)
                            : <span className="text-xs text-slate-500">Rush fleet</span>}
                        </td>
                        <td className="px-4 py-3 text-slate-400">{cityFrom(v.locationAddress)}</td>
                        <td className="px-4 py-3 font-semibold text-brand-cyan">{money(rates(v).daily)}<span className="text-xs font-normal text-slate-500">/day</span><div className="text-xs font-normal text-slate-500">{money(rates(v).hourly)}/hr</div></td>
                        <td className="px-4 py-3"><StatusPill status={st.status} label={st.label} />{v.tripCount > 0 && <span className="ml-2 text-xs text-slate-500">{v.tripCount} trips</span>}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <Toggle checked={v.isAvailable} label={v.isAvailable ? "Hide vehicle" : "Publish vehicle"}
                              disabled={toggleMut.isPending || v.verificationStatus === "pending"} onChange={() => toggleMut.mutate(v)} />
                            <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(v)} aria-label={`Edit ${v.name}`} />
                            <Button size="sm" variant="ghost" icon={Trash2} onClick={() => onDelete(v)} aria-label={`Delete ${v.name}`} className="hover:text-red-300" />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
      </Card>

      {editing && (
        <VehicleEditor
          vehicle={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(name, isNew) => { refresh(); setEditing(null); toast(isNew ? `${name} added` : `${name} saved`); }}
        />
      )}
    </div>
  );
}

// ── Add / edit drawer ─────────────────────────────────────────────────────

function VehicleEditor({ vehicle, onClose, onSaved }: { vehicle: AdminVehicle | null; onClose: () => void; onSaved: (name: string, isNew: boolean) => void }) {
  const isNew = !vehicle;
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    brand: vehicle?.brand ?? "", model: vehicle?.model ?? "", name: vehicle?.name ?? "",
    year: String(vehicle?.year ?? new Date().getFullYear()), type: vehicle?.type ?? "sedan",
    seats: String(vehicle?.seats ?? 5), fuelType: vehicle?.fuelType ?? "gas", transmission: vehicle?.transmission ?? "automatic",
    pricePerDay: vehicle ? String(rates(vehicle).daily) : "", pricePerHour: vehicle ? String(Number(vehicle.pricePerHour)) : "", locationAddress: vehicle?.locationAddress ?? "",
    locationLat: vehicle?.locationLat ?? "", locationLng: vehicle?.locationLng ?? "",
    imageUrl: vehicle?.imageUrl ?? "", features: vehicle?.features ?? [] as string[],
    ownerUserId: "", publish: true,
  });
  const [customFeature, setCustomFeature] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const { data: users = [] } = useQuery({ queryKey: ["admin-users"], queryFn: adminGetUsers, enabled: isNew });

  const save = useMutation({
    mutationFn: () => {
      const payload: AdminVehicleInput = {
        brand: form.brand, model: form.model, name: form.name.trim() || undefined, year: Number(form.year), type: form.type,
        seats: Number(form.seats), fuelType: form.fuelType, transmission: form.transmission,
        pricePerDay: form.pricePerDay, pricePerHour: form.pricePerHour || (Number(form.pricePerDay) / 8).toFixed(2), locationAddress: form.locationAddress,
        locationLat: form.locationLat || null, locationLng: form.locationLng || null,
        imageUrl: form.imageUrl, features: form.features,
      };
      return isNew
        ? adminCreateVehicle({ ...payload, ownerUserId: form.ownerUserId || null, publish: form.publish })
        : adminUpdateVehicle(vehicle!.id, payload);
    },
    onSuccess: (v) => onSaved(v.name, isNew),
    onError: (e) => setError(errMsg(e)),
  });

  async function onPhoto(file?: File) {
    if (!file) return;
    setError(""); setUploading(true);
    try { set("imageUrl", await uploadVehicleImage(file)); }
    catch (e) { setError(errMsg(e)); }
    finally { setUploading(false); }
  }

  const toggleFeature = (f: string) => set("features", form.features.includes(f) ? form.features.filter((x) => x !== f) : [...form.features, f]);
  const missing = !form.brand || !form.model || !form.pricePerDay || !form.locationAddress || !form.imageUrl;

  return (
    <Drawer
      title={isNew ? "Add vehicle" : `Edit ${vehicle!.name}`}
      subtitle={isNew ? "Admin-added vehicles are approved automatically." : vehicle!.owner ? `Hosted by ${vehicle!.owner.name}` : "Rush fleet vehicle"}
      onClose={onClose}
      footer={<>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" loading={save.isPending} disabled={missing || uploading} onClick={() => { setError(""); save.mutate(); }}>
          {isNew ? "Add vehicle" : "Save changes"}
        </Button>
      </>}
    >
      <div className="space-y-5">
        {error && <ErrorBanner error={error} />}

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-slate-300">Photo</span>
          <button type="button" onClick={() => fileRef.current?.click()}
            className="relative flex aspect-[16/9] w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-white/15 bg-white/[0.03] hover:border-brand-cyan/50">
            {form.imageUrl ? <img src={form.imageUrl} alt="" className="h-full w-full object-cover" />
              : <div className="text-center text-sm text-slate-400"><ImagePlus className="mx-auto mb-2 h-6 w-6" />Upload a photo (JPG, PNG or WEBP, up to 10 MB)</div>}
            {uploading && <div className="absolute inset-0 flex items-center justify-center bg-black/60"><Loader2 className="h-6 w-6 animate-spin" /></div>}
            {form.imageUrl && !uploading && <span className="absolute bottom-2 right-2 rounded-lg bg-black/70 px-2 py-1 text-xs">Change photo</span>}
          </button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Make *"><input className={inputClass} value={form.brand} onChange={(e) => set("brand", e.target.value)} placeholder="Toyota" /></Field>
          <Field label="Model *"><input className={inputClass} value={form.model} onChange={(e) => set("model", e.target.value)} placeholder="Camry" /></Field>
          <Field label="Year *"><input className={inputClass} type="number" value={form.year} onChange={(e) => set("year", e.target.value)} /></Field>
          <Field label="Display name" hint="Defaults to make + model"><input className={inputClass} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder={`${form.brand} ${form.model}`.trim() || "Toyota Camry"} /></Field>
          <Field label="Type"><select className={inputClass} value={form.type} onChange={(e) => set("type", e.target.value)}>{TYPES.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}</select></Field>
          <Field label="Seats"><input className={inputClass} type="number" min={1} max={15} value={form.seats} onChange={(e) => set("seats", e.target.value)} /></Field>
          <Field label="Fuel"><select className={inputClass} value={form.fuelType} onChange={(e) => set("fuelType", e.target.value)}>{FUELS.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}</select></Field>
          <Field label="Transmission"><select className={inputClass} value={form.transmission} onChange={(e) => set("transmission", e.target.value)}><option value="automatic">Automatic</option><option value="manual">Manual</option></select></Field>
          <Field label="Daily rate (USD) *"><input className={inputClass} type="number" min={1} step="0.01" value={form.pricePerDay} onChange={(e) => set("pricePerDay", e.target.value)} placeholder="65" /></Field>
          <Field label="Hourly rate (USD)" hint="Blank = daily ÷ 8"><input className={inputClass} type="number" min={1} step="0.01" value={form.pricePerHour} onChange={(e) => set("pricePerHour", e.target.value)} placeholder={form.pricePerDay ? (Number(form.pricePerDay) / 8).toFixed(2) : "8"} /></Field>
        </div>

        <Field label="Pickup address *"><input className={inputClass} value={form.locationAddress} onChange={(e) => set("locationAddress", e.target.value)} placeholder="1200 Main St, Dallas, TX" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Latitude" hint="Optional — improves map search"><input className={inputClass} value={form.locationLat ?? ""} onChange={(e) => set("locationLat", e.target.value)} placeholder="32.7767" /></Field>
          <Field label="Longitude"><input className={inputClass} value={form.locationLng ?? ""} onChange={(e) => set("locationLng", e.target.value)} placeholder="-96.7970" /></Field>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-slate-300">Features</span>
          <div className="flex flex-wrap gap-1.5">
            {[...new Set([...COMMON_FEATURES, ...form.features])].map((f) => (
              <button key={f} type="button" onClick={() => toggleFeature(f)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${form.features.includes(f) ? "bg-brand-cyan text-ink-900" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}>
                {f}
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input className={inputClass} value={customFeature} onChange={(e) => setCustomFeature(e.target.value)} placeholder="Add another feature"
              onKeyDown={(e) => { if (e.key === "Enter" && customFeature.trim()) { e.preventDefault(); toggleFeature(customFeature.trim()); setCustomFeature(""); } }} />
            <Button type="button" onClick={() => { if (customFeature.trim()) { toggleFeature(customFeature.trim()); setCustomFeature(""); } }} icon={Plus}>Add</Button>
          </div>
        </div>

        {isNew && (
          <div className="space-y-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <Field label="Host" hint="Leave empty for a Rush-owned fleet vehicle. Choosing a user makes them a host.">
              <select className={inputClass} value={form.ownerUserId} onChange={(e) => set("ownerUserId", e.target.value)}>
                <option value="">Rush fleet (no host)</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.name} — {u.email}</option>)}
              </select>
            </Field>
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold">Publish now</div>
                <div className="text-xs text-slate-500">Off saves it hidden so you can finish details first.</div>
              </div>
              <Toggle checked={form.publish} onChange={(v) => set("publish", v)} label="Publish now" />
            </div>
          </div>
        )}

        {!isNew && vehicle && (
          <div className="flex flex-wrap gap-2 text-xs text-slate-500">
            <Pill tone="slate">{vehicle.tripCount} trips</Pill>
            {vehicle.verificationStatus && <StatusPill status={vehicle.verificationStatus} label={`Verification: ${vehicle.verificationStatus}`} />}
          </div>
        )}
        {missing && <p className="flex items-center gap-1 text-xs text-slate-500"><X className="h-3 w-3" />Photo, make, model, rate and address are required.</p>}
      </div>
    </Drawer>
  );
}
