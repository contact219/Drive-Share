import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus, CarFront, ImagePlus, Trash2, Star, X, BadgeDollarSign, Undo2, ExternalLink, Phone, Mail, Inbox,
} from "lucide-react";
import {
  adminGetSales, adminGetSale, adminCreateSale, adminUpdateSale, adminDeleteSale, adminMarkSold, adminRefundSaleDeposit,
  adminGetSaleLeads, adminUpdateSaleLead, adminGetMe, uploadVehicleImage,
  type AdminSaleInput, type AdminSaleCar, type SaleLeadRow, type SaleStatus,
} from "../../lib/api";
import {
  PageHeader, Card, Button, Pill, StatusPill, SearchInput, Field, inputClass, Modal, Drawer, Spinner, EmptyState,
  ErrorBanner, Tabs, useAdminUi, errMsg, fmtDate, timeAgo,
} from "../../components/admin/ui";
import Tip from "../../components/Tip";
import { money, titleCase } from "../../lib/format";

const STATUS_LABEL: Record<SaleStatus, string> = { draft: "Draft", available: "For sale", on_hold: "On hold", sold: "Sold", withdrawn: "Withdrawn" };
const LEAD_TYPE: Record<SaleLeadRow["type"], string> = { inquiry: "Question", test_drive: "Test drive", deposit: "Deposit" };
const LEAD_STATUSES: SaleLeadRow["status"][] = ["new", "contacted", "scheduled", "won", "lost"];
const n = (v: unknown) => (v == null || v === "" ? 0 : Number(v));

export default function AdminSalesPage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") === "leads" ? "leads" : "inventory") as "inventory" | "leads";
  const openId = params.get("open");
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<"stock" | "sold" | "all">("stock");
  const [search, setSearch] = useState("");

  const { data: me } = useQuery({ queryKey: ["admin-me"], queryFn: adminGetMe });
  const { data, isLoading, error } = useQuery({ queryKey: ["admin-sales"], queryFn: adminGetSales });
  const role = me?.role;
  const canEdit = role === "super" || role === "operations";

  const setParam = (k: string, v: string | null) => setParams((p) => { const q = new URLSearchParams(p); v ? q.set(k, v) : q.delete(k); return q; });

  const cars = useMemo(() => (data?.cars ?? [])
    .filter((c) => filter === "all" || (filter === "sold" ? c.status === "sold" : !["sold", "withdrawn"].includes(c.status)))
    .filter((c) => !search || `${c.title} ${c.vin ?? ""} ${c.lotNumber ?? ""}`.toLowerCase().includes(search.toLowerCase())),
  [data, filter, search]);
  const s = data?.summary;

  return (
    <div>
      <PageHeader
        title="Car sales"
        subtitle="Cars bought at auction and resold by Rush. Costs and profit are visible to admins only."
        actions={canEdit && tab === "inventory" && <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>Add car</Button>}
      />

      {s && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-tour="sales-summary">
          <Stat label="In stock" value={String(s.inStock)} sub={`${money(s.inventoryCost)} invested`} />
          <Stat label="Listed value" value={money(s.listedValue)} sub="asking prices of cars on sale" />
          <Stat label="Sold" value={String(s.soldCount)} sub={`${money(s.soldRevenue)} revenue${s.avgDaysToSell != null ? ` · ${s.avgDaysToSell} days avg` : ""}`} />
          <Stat label="Profit on sold cars" value={money(s.soldProfit)} tone={s.soldProfit < 0 ? "bad" : "good"}
            sub="sale price minus all costs" tip="Sale price minus the auction price, buyer's fees, transport and every reconditioning cost you recorded." />
        </div>
      )}

      <div className="mt-5">
        <Tabs<"inventory" | "leads"> value={tab} onChange={(v) => setParam("tab", v === "leads" ? "leads" : null)} options={[
          { value: "inventory", label: "Inventory" },
          { value: "leads", label: `Buyer leads${s?.openLeads ? ` (${s.openLeads})` : ""}` },
        ]} />
      </div>

      <ErrorBanner error={error} />

      {tab === "leads" ? <LeadsTab canEdit={role === "super" || role === "operations" || role === "support"} /> : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <SearchInput value={search} onChange={setSearch} placeholder="Search car, VIN or lot number…" className="min-w-[220px] flex-1" />
            <Tabs<"stock" | "sold" | "all"> value={filter} onChange={setFilter} options={[
              { value: "stock", label: "In stock" }, { value: "sold", label: "Sold" }, { value: "all", label: "All" },
            ]} />
          </div>
          <Card className="mt-4 overflow-x-auto">
            {isLoading ? <div className="flex justify-center py-16"><Spinner /></div>
              : cars.length === 0 ? (
                <EmptyState icon={CarFront} title={data?.cars.length ? "No cars match" : "No cars yet"}
                  body={data?.cars.length ? undefined : "Add a car you bought at auction. Keep it as a draft until photos and pricing are ready."}
                  action={canEdit && !data?.cars.length ? <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>Add car</Button> : undefined} />
              ) : (
                <table className="w-full min-w-[860px] text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr className="border-b border-white/10">
                      <th className="px-4 py-3">Car</th><th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Price</th><th className="px-4 py-3 text-right">All-in cost</th>
                      <th className="px-4 py-3 text-right">Profit</th><th className="px-4 py-3 text-right">Days</th>
                      <th className="px-4 py-3 text-right">Leads</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cars.map((c) => (
                      <tr key={c.id} onClick={() => setParam("open", c.id)} className="cursor-pointer border-b border-white/5 hover:bg-white/[0.03]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {c.images[0] ? <img src={c.images[0]} alt="" className="h-11 w-16 rounded-lg object-cover" /> : <div className="h-11 w-16 rounded-lg bg-white/5" />}
                            <div>
                              <div className="font-semibold text-white">{c.title}</div>
                              <div className="text-xs text-slate-500">{[c.vin, c.auctionHouse && `${c.auctionHouse}${c.lotNumber ? ` #${c.lotNumber}` : ""}`].filter(Boolean).join(" · ") || "No VIN yet"}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3"><StatusPill status={c.status} label={STATUS_LABEL[c.status]} /></td>
                        <td className="px-4 py-3 text-right font-semibold">{money(c.status === "sold" && c.soldPrice ? c.soldPrice : c.askingPrice)}</td>
                        <td className="px-4 py-3 text-right text-slate-300">{c.costBasis ? money(c.costBasis) : "—"}</td>
                        <td className={`px-4 py-3 text-right font-semibold ${c.profit < 0 ? "text-red-300" : "text-emerald-300"}`}>{c.costBasis ? money(c.profit) : "—"}</td>
                        <td className="px-4 py-3 text-right text-slate-400">{c.daysInStock ?? "—"}</td>
                        <td className="px-4 py-3 text-right">{c.openLeads ? <Pill tone="cyan">{c.openLeads} open</Pill> : <span className="text-slate-500">{c.leads || "—"}</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
          </Card>
        </>
      )}

      {creating && <SaleEditor onClose={() => setCreating(false)} onSaved={(id) => { setCreating(false); setParam("open", id); }} canEdit={canEdit} />}
      {openId && tab === "inventory" && (
        <SaleEditor id={openId} onClose={() => setParam("open", null)} onSaved={() => {}} canEdit={canEdit}
          canRefund={role === "super" || role === "operations" || role === "finance"} />
      )}
    </div>
  );
}

function Stat({ label, value, sub, tone, tip }: { label: string; value: string; sub?: string; tone?: "good" | "bad"; tip?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}{tip && <Tip>{tip}</Tip>}</div>
      <div className={`mt-1 text-2xl font-black ${tone === "bad" ? "text-red-300" : tone === "good" ? "text-emerald-300" : "text-white"}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </Card>
  );
}

// ── Car editor ─────────────────────────────────────────────────────────────
type Form = {
  year: string; make: string; model: string; trim: string; vin: string; mileage: string; bodyType: string; fuelType: string;
  transmission: string; drivetrain: string; exteriorColor: string; interiorColor: string; titleStatus: "clean" | "rebuilt" | "salvage";
  description: string; conditionNotes: string; features: string[]; images: string[]; location: string;
  askingPrice: string; depositAmount: string; status: SaleStatus;
  auctionHouse: string; lotNumber: string; purchaseDate: string; purchasePrice: string; buyerFees: string; transportCost: string;
  reconCosts: { label: string; amount: string }[];
};

function toForm(c?: AdminSaleCar): Form {
  const v = (x: unknown) => (x == null ? "" : String(x));
  return {
    year: v(c?.year ?? new Date().getFullYear()), make: v(c?.make), model: v(c?.model), trim: v(c?.trim), vin: v(c?.vin), mileage: v(c?.mileage),
    bodyType: v(c?.bodyType), fuelType: v(c?.fuelType), transmission: v(c?.transmission), drivetrain: v(c?.drivetrain),
    exteriorColor: v(c?.exteriorColor), interiorColor: v(c?.interiorColor), titleStatus: c?.titleStatus ?? "clean",
    description: v(c?.description), conditionNotes: v(c?.conditionNotes), features: c?.features ?? [], images: c?.images ?? [],
    location: v(c?.location), askingPrice: v(c?.askingPrice), depositAmount: v(c?.depositAmount ?? 500), status: c?.status ?? "draft",
    auctionHouse: v(c?.auctionHouse), lotNumber: v(c?.lotNumber), purchaseDate: c?.purchaseDate ? c.purchaseDate.slice(0, 10) : "",
    purchasePrice: v(c?.purchasePrice), buyerFees: v(c?.buyerFees), transportCost: v(c?.transportCost),
    reconCosts: (c?.reconCosts ?? []).map((r) => ({ label: r.label, amount: String(r.amount) })),
  };
}

function toInput(f: Form): AdminSaleInput {
  const t = (s: string) => s.trim() || null;
  const m = (s: string) => (s.trim() === "" ? null : s.trim());
  return {
    year: Number(f.year), make: f.make.trim(), model: f.model.trim(), trim: t(f.trim), vin: t(f.vin),
    mileage: f.mileage.trim() === "" ? null : Number(f.mileage), bodyType: t(f.bodyType), fuelType: t(f.fuelType),
    transmission: t(f.transmission), drivetrain: t(f.drivetrain), exteriorColor: t(f.exteriorColor), interiorColor: t(f.interiorColor),
    titleStatus: f.titleStatus, description: t(f.description), conditionNotes: t(f.conditionNotes), features: f.features, images: f.images,
    location: t(f.location), askingPrice: f.askingPrice, depositAmount: f.depositAmount, status: f.status,
    auctionHouse: t(f.auctionHouse), lotNumber: t(f.lotNumber), purchaseDate: f.purchaseDate ? new Date(f.purchaseDate + "T12:00:00").toISOString() : null,
    purchasePrice: m(f.purchasePrice), buyerFees: m(f.buyerFees), transportCost: m(f.transportCost),
    reconCosts: f.reconCosts.filter((r) => r.label.trim() && r.amount !== "").map((r) => ({ label: r.label.trim(), amount: Number(r.amount) })),
  };
}

function SaleEditor({ id, onClose, onSaved, canEdit, canRefund = false }: {
  id?: string; onClose: () => void; onSaved: (id: string) => void; canEdit: boolean; canRefund?: boolean;
}) {
  const qc = useQueryClient();
  const { toast, confirm } = useAdminUi();
  const { data: car, isLoading, error } = useQuery({ queryKey: ["admin-sale", id], queryFn: () => adminGetSale(id!), enabled: !!id });
  const [f, setF] = useState<Form>(() => toForm());
  const [uploading, setUploading] = useState(false);
  const [featureDraft, setFeatureDraft] = useState("");
  const [selling, setSelling] = useState(false);
  useEffect(() => { if (car) setF(toForm(car)); }, [car]);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-sales"] }); qc.invalidateQueries({ queryKey: ["admin-sale", id] }); qc.invalidateQueries({ queryKey: ["admin-overview"] }); };

  const save = useMutation({
    mutationFn: () => (id ? adminUpdateSale(id, toInput(f)) : adminCreateSale(toInput(f))),
    onSuccess: (c) => { refresh(); toast(id ? "Car saved" : "Car added"); onSaved(c.id); },
  });
  const remove = useMutation({
    mutationFn: () => adminDeleteSale(id!),
    onSuccess: () => { refresh(); toast("Car deleted"); onClose(); },
    onError: (e) => toast(errMsg(e), "error"),
  });
  const refund = useMutation({
    mutationFn: (depId: string) => adminRefundSaleDeposit(depId),
    onSuccess: () => { refresh(); toast("Deposit refunded and car put back on sale"); },
    onError: (e) => toast(errMsg(e), "error"),
  });

  const recon = f.reconCosts.reduce((s, r) => s + n(r.amount), 0);
  const allIn = n(f.purchasePrice) + n(f.buyerFees) + n(f.transportCost) + recon;
  const profit = n(f.askingPrice) - allIn;
  const locked = car?.status === "on_hold" || car?.status === "sold";
  const readOnly = !canEdit;
  const held = car?.deposits.find((d) => d.status === "held");

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files).slice(0, 30 - f.images.length)) urls.push(await uploadVehicleImage(file));
      set("images", [...f.images, ...urls]);
    } catch (e) { toast(errMsg(e), "error"); } finally { setUploading(false); }
  };

  const title = id ? (car?.title ?? "Car") : "Add a car";
  return (
    <Modal title={title} onClose={onClose} size="xl" footer={readOnly ? <Button onClick={onClose}>Close</Button> : <>
      {id && car && !locked && (
        <Button variant="danger" icon={Trash2} className="mr-auto" onClick={async () => {
          if (await confirm({ title: `Delete ${car.title}?`, body: "Only cars with no buyer activity can be deleted. Otherwise set the status to Withdrawn.", confirmLabel: "Delete", danger: true })) remove.mutate();
        }}>Delete</Button>
      )}
      <Button onClick={onClose}>Cancel</Button>
      {id && car && car.status !== "sold" && <Button icon={BadgeDollarSign} onClick={() => setSelling(true)}>Mark sold</Button>}
      <Button variant="primary" loading={save.isPending} onClick={() => save.mutate()}>{id ? "Save changes" : "Add car"}</Button>
    </>}>
      {id && isLoading ? <div className="flex justify-center py-16"><Spinner /></div> : error ? <ErrorBanner error={error} /> : (
        <div className="space-y-7">
          {save.error && <ErrorBanner error={save.error} />}

          {car && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm">
              <StatusPill status={car.status} label={STATUS_LABEL[car.status]} />
              {car.status === "on_hold" && car.holdUntil && <span className="text-slate-300">Held until {fmtDate(car.holdUntil)}</span>}
              {car.status === "sold" && <span className="text-slate-300">Sold {fmtDate(car.soldAt)} to {car.buyerName} for {money(car.soldPrice ?? 0)}</span>}
              {held && canRefund && (
                <Button size="sm" icon={Undo2} className="ml-auto" loading={refund.isPending} onClick={async () => {
                  if (await confirm({ title: `Refund the ${money(held.amount)} deposit?`, body: "The buyer gets the money back through PayPal and the car goes back on sale. This can't be undone.", confirmLabel: "Refund deposit", danger: true })) refund.mutate(held.id);
                }}>Refund deposit</Button>
              )}
              {["available", "on_hold", "sold"].includes(car.status) && (
                <a href={`/cars-for-sale/${car.id}`} target="_blank" rel="noreferrer" className={`flex items-center gap-1 text-xs text-brand-cyan ${held && canRefund ? "" : "ml-auto"}`}>View listing <ExternalLink className="h-3 w-3" /></a>
              )}
            </div>
          )}

          <fieldset disabled={readOnly} className="space-y-7">
            <Group title="Photos" tip="The first photo is the cover on the listing. At least one photo is needed before a car can go on sale.">
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {f.images.map((src, i) => (
                  <div key={src + i} className="group relative aspect-[4/3] overflow-hidden rounded-lg bg-white/5">
                    <img src={src} alt="" className="h-full w-full object-cover" />
                    {i === 0 && <span className="absolute left-1 top-1 rounded bg-brand-cyan px-1.5 text-[10px] font-bold text-ink-900">Cover</span>}
                    {!readOnly && (
                      <div className="absolute inset-x-1 bottom-1 flex justify-end gap-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                        {i > 0 && <button type="button" aria-label="Make cover photo" onClick={() => set("images", [src, ...f.images.filter((_, j) => j !== i)])} className="rounded bg-black/70 p-1"><Star className="h-3.5 w-3.5" /></button>}
                        <button type="button" aria-label="Remove photo" onClick={() => set("images", f.images.filter((_, j) => j !== i))} className="rounded bg-black/70 p-1"><X className="h-3.5 w-3.5" /></button>
                      </div>
                    )}
                  </div>
                ))}
                {!readOnly && f.images.length < 30 && (
                  <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-white/20 text-xs text-slate-400 hover:border-brand-cyan/50">
                    {uploading ? <Spinner /> : <><ImagePlus className="h-5 w-5" />Add photos</>}
                    <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
                  </label>
                )}
              </div>
            </Group>

            <Group title="Car details">
              <div className="grid gap-3 sm:grid-cols-4">
                <Field label="Year"><input className={inputClass} inputMode="numeric" value={f.year} onChange={(e) => set("year", e.target.value)} /></Field>
                <Field label="Make"><input className={inputClass} value={f.make} onChange={(e) => set("make", e.target.value)} placeholder="Toyota" /></Field>
                <Field label="Model"><input className={inputClass} value={f.model} onChange={(e) => set("model", e.target.value)} placeholder="Camry" /></Field>
                <Field label="Trim"><input className={inputClass} value={f.trim} onChange={(e) => set("trim", e.target.value)} placeholder="SE" /></Field>
                <Field label="VIN" className="sm:col-span-2"><input className={`${inputClass} font-mono uppercase`} maxLength={17} value={f.vin} onChange={(e) => set("vin", e.target.value)} /></Field>
                <Field label="Mileage"><input className={inputClass} inputMode="numeric" value={f.mileage} onChange={(e) => set("mileage", e.target.value.replace(/\D/g, ""))} /></Field>
                <Field label={<>Title <Tip>Clean: never declared a total loss. Rebuilt: was a total loss, repaired and passed state inspection. Salvage: total loss, not yet road-legal. Buyers see an explanation on the listing.</Tip></>}>
                  <select className={inputClass} value={f.titleStatus} onChange={(e) => set("titleStatus", e.target.value as Form["titleStatus"])}>
                    <option value="clean">Clean</option><option value="rebuilt">Rebuilt</option><option value="salvage">Salvage</option>
                  </select>
                </Field>
                <Field label="Body type"><Select value={f.bodyType} onChange={(v) => set("bodyType", v)} options={["sedan", "suv", "truck", "coupe", "hatchback", "van", "convertible", "wagon"]} /></Field>
                <Field label="Fuel"><Select value={f.fuelType} onChange={(v) => set("fuelType", v)} options={["gas", "hybrid", "electric", "diesel"]} /></Field>
                <Field label="Transmission"><Select value={f.transmission} onChange={(v) => set("transmission", v)} options={["automatic", "manual"]} /></Field>
                <Field label="Drivetrain"><Select value={f.drivetrain} onChange={(v) => set("drivetrain", v)} options={["fwd", "rwd", "awd", "4wd"]} upper /></Field>
                <Field label="Exterior color"><input className={inputClass} value={f.exteriorColor} onChange={(e) => set("exteriorColor", e.target.value)} /></Field>
                <Field label="Interior color"><input className={inputClass} value={f.interiorColor} onChange={(e) => set("interiorColor", e.target.value)} /></Field>
                <Field label="Location" className="sm:col-span-2"><input className={inputClass} value={f.location} onChange={(e) => set("location", e.target.value)} placeholder="Philadelphia, PA" /></Field>
              </div>
              <Field label="Description" className="mt-3"><textarea className={`${inputClass} min-h-[90px]`} value={f.description} onChange={(e) => set("description", e.target.value)} /></Field>
              <Field label={<>Condition report <Tip>Be upfront about wear, repairs and anything found in inspection. It builds trust and avoids disputes after the sale.</Tip></>} className="mt-3">
                <textarea className={`${inputClass} min-h-[70px]`} value={f.conditionNotes} onChange={(e) => set("conditionNotes", e.target.value)} />
              </Field>
              <Field label="Features" className="mt-3" hint="Press Enter to add each feature.">
                <div className="flex flex-wrap gap-1.5">
                  {f.features.map((x) => (
                    <span key={x} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs">
                      {x}{!readOnly && <button type="button" aria-label={`Remove ${x}`} onClick={() => set("features", f.features.filter((y) => y !== x))}><X className="h-3 w-3" /></button>}
                    </span>
                  ))}
                  <input className={`${inputClass} w-48 flex-1`} value={featureDraft} placeholder="Backup camera"
                    onChange={(e) => setFeatureDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && featureDraft.trim()) {
                        e.preventDefault();
                        if (!f.features.includes(featureDraft.trim())) set("features", [...f.features, featureDraft.trim()]);
                        setFeatureDraft("");
                      }
                    }} />
                </div>
              </Field>
            </Group>

            <Group title="Auction purchase" tip="Only admins see this section. It's used to work out the all-in cost and the profit on each car.">
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Auction house"><input className={inputClass} value={f.auctionHouse} onChange={(e) => set("auctionHouse", e.target.value)} placeholder="Manheim" /></Field>
                <Field label="Lot number"><input className={inputClass} value={f.lotNumber} onChange={(e) => set("lotNumber", e.target.value)} /></Field>
                <Field label="Purchase date"><input type="date" className={inputClass} value={f.purchaseDate} onChange={(e) => set("purchaseDate", e.target.value)} /></Field>
                <Field label="Winning bid"><MoneyInput value={f.purchasePrice} onChange={(v) => set("purchasePrice", v)} /></Field>
                <Field label={<>Buyer's fees <Tip>The auction's buyer premium, gate and documentation fees.</Tip></>}><MoneyInput value={f.buyerFees} onChange={(v) => set("buyerFees", v)} /></Field>
                <Field label="Transport"><MoneyInput value={f.transportCost} onChange={(v) => set("transportCost", v)} /></Field>
              </div>
              <div className="mt-4">
                <div className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-300">
                  Reconditioning <Tip>Every cost to get the car ready to sell: repairs, parts, detailing, tires, inspection. Each line adds to the all-in cost.</Tip>
                </div>
                <div className="space-y-2">
                  {f.reconCosts.map((r, i) => (
                    <div key={i} className="flex gap-2">
                      <input className={inputClass} placeholder="Brake pads and rotors" value={r.label}
                        onChange={(e) => set("reconCosts", f.reconCosts.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                      <div className="w-36 shrink-0"><MoneyInput value={r.amount} onChange={(v) => set("reconCosts", f.reconCosts.map((x, j) => (j === i ? { ...x, amount: v } : x)))} /></div>
                      {!readOnly && <button type="button" aria-label="Remove cost" onClick={() => set("reconCosts", f.reconCosts.filter((_, j) => j !== i))} className="rounded-lg px-2 text-slate-400 hover:bg-white/5 hover:text-white"><X className="h-4 w-4" /></button>}
                    </div>
                  ))}
                  {!readOnly && <Button size="sm" icon={Plus} onClick={() => set("reconCosts", [...f.reconCosts, { label: "", amount: "" }])}>Add cost</Button>}
                </div>
              </div>
            </Group>

            <Group title="Pricing and listing">
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Asking price"><MoneyInput value={f.askingPrice} onChange={(v) => set("askingPrice", v)} /></Field>
                <Field label={<>Deposit <Tip>What a buyer pays online to hold the car. It's refundable and counts toward the price. Buyers hold a car for the number of days set in Config.</Tip></>}>
                  <MoneyInput value={f.depositAmount} onChange={(v) => set("depositAmount", v)} />
                </Field>
                <Field label={<>Status <Tip>Draft: only admins see it. For sale: shown to buyers. Withdrawn: taken off sale. On hold and Sold are set by deposits and Mark sold.</Tip></>}>
                  <select className={inputClass} value={f.status} disabled={locked} onChange={(e) => set("status", e.target.value as SaleStatus)}>
                    <option value="draft">Draft</option><option value="available">For sale</option><option value="withdrawn">Withdrawn</option>
                    {locked && <option value={f.status}>{STATUS_LABEL[f.status]}</option>}
                  </select>
                </Field>
              </div>
              <div className="mt-4 grid gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm sm:grid-cols-3">
                <div><div className="text-xs text-slate-500">All-in cost</div><div className="font-bold">{money(allIn)}</div></div>
                <div><div className="text-xs text-slate-500">Profit at asking price</div><div className={`font-bold ${profit < 0 ? "text-red-300" : "text-emerald-300"}`}>{money(profit)}</div></div>
                <div><div className="text-xs text-slate-500">Margin</div><div className="font-bold">{n(f.askingPrice) > 0 ? `${Math.round((profit / n(f.askingPrice)) * 100)}%` : "—"}</div></div>
              </div>
            </Group>
          </fieldset>

          {car && car.leads.length > 0 && (
            <Group title={`Buyer activity (${car.leads.length})`}>
              <ul className="divide-y divide-white/5 rounded-xl border border-white/10">
                {car.leads.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                    <Pill tone={l.type === "deposit" ? "amber" : l.type === "test_drive" ? "violet" : "cyan"}>{LEAD_TYPE[l.type]}</Pill>
                    <span className="font-semibold">{l.name}</span>
                    <a href={`mailto:${l.email}`} className="text-slate-400 hover:text-white">{l.email}</a>
                    <span className="ml-auto text-xs text-slate-500">{timeAgo(l.createdAt)}</span>
                    <StatusPill status={l.status} />
                  </li>
                ))}
              </ul>
            </Group>
          )}
        </div>
      )}
      {selling && car && <MarkSoldModal car={car} defaultBuyer={car.leads.find((l) => l.id === held?.leadId)} onClose={() => setSelling(false)} onDone={() => { setSelling(false); refresh(); toast("Marked as sold"); }} />}
    </Modal>
  );
}

function MarkSoldModal({ car, defaultBuyer, onClose, onDone }: {
  car: AdminSaleCar; defaultBuyer?: SaleLeadRow; onClose: () => void; onDone: () => void;
}) {
  const [price, setPrice] = useState(String(car.askingPrice));
  const [name, setName] = useState(defaultBuyer?.name ?? "");
  const [email, setEmail] = useState(defaultBuyer?.email ?? "");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const sold = useMutation({
    mutationFn: () => adminMarkSold(car.id, { soldPrice: price, buyerName: name, buyerEmail: email, soldAt: new Date(date + "T12:00:00").toISOString() }),
    onSuccess: onDone,
  });
  const profit = n(price) - car.costBasis;
  return (
    <Modal title={`Mark ${car.title} sold`} onClose={onClose} footer={<>
      <Button onClick={onClose}>Cancel</Button>
      <Button variant="primary" loading={sold.isPending} disabled={!name.trim() || !n(price)} onClick={() => sold.mutate()}>Mark sold</Button>
    </>}>
      <div className="space-y-3">
        {sold.error && <ErrorBanner error={sold.error} />}
        <Field label="Final sale price"><MoneyInput value={price} onChange={setPrice} /></Field>
        <Field label="Buyer name"><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Buyer email (optional)"><input type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Sale date"><input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <p className="rounded-xl bg-white/[0.04] p-3 text-sm text-slate-300">
          Profit on this sale: <b className={profit < 0 ? "text-red-300" : "text-emerald-300"}>{money(profit)}</b>
          {car.heldDeposit || car.status === "on_hold" ? " · The buyer's deposit is counted toward the price." : ""}
        </p>
      </div>
    </Modal>
  );
}

// ── Leads ──────────────────────────────────────────────────────────────────
function LeadsTab({ canEdit }: { canEdit: boolean }) {
  const [params, setParams] = useSearchParams();
  const { data: leads = [], isLoading, error } = useQuery({ queryKey: ["admin-sale-leads"], queryFn: adminGetSaleLeads });
  const [show, setShow] = useState<"open" | "all">("open");
  const openId = params.get("lead");
  const list = leads.filter((l) => show === "all" || ["new", "contacted", "scheduled"].includes(l.status));
  const lead = leads.find((l) => l.id === openId);
  const close = () => setParams((p) => { const q = new URLSearchParams(p); q.delete("lead"); return q; });

  return (
    <>
      <div className="mt-4"><Tabs<"open" | "all"> value={show} onChange={setShow} options={[{ value: "open", label: "Open" }, { value: "all", label: "All" }]} /></div>
      <ErrorBanner error={error} />
      <Card className="mt-4 overflow-x-auto">
        {isLoading ? <div className="flex justify-center py-16"><Spinner /></div>
          : list.length === 0 ? <EmptyState icon={Inbox} title="No open leads" body="Questions, test-drive requests and deposits from buyers show up here." />
          : (
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                <tr className="border-b border-white/10"><th className="px-4 py-3">Buyer</th><th className="px-4 py-3">Car</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Received</th><th className="px-4 py-3">Status</th></tr>
              </thead>
              <tbody>
                {list.map((l) => (
                  <tr key={l.id} onClick={() => setParams((p) => { const q = new URLSearchParams(p); q.set("lead", l.id); return q; })}
                    className="cursor-pointer border-b border-white/5 hover:bg-white/[0.03]">
                    <td className="px-4 py-3"><div className="font-semibold text-white">{l.name}</div><div className="text-xs text-slate-500">{l.email}</div></td>
                    <td className="px-4 py-3 text-slate-300">{l.car?.title}</td>
                    <td className="px-4 py-3"><Pill tone={l.type === "deposit" ? "amber" : l.type === "test_drive" ? "violet" : "cyan"}>{LEAD_TYPE[l.type]}</Pill></td>
                    <td className="px-4 py-3 text-slate-400">{timeAgo(l.createdAt)}</td>
                    <td className="px-4 py-3"><StatusPill status={l.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </Card>
      {lead && <LeadDrawer lead={lead} canEdit={canEdit} onClose={close} />}
    </>
  );
}

function LeadDrawer({ lead, canEdit, onClose }: { lead: SaleLeadRow; canEdit: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { toast } = useAdminUi();
  const [notes, setNotes] = useState(lead.notes ?? "");
  const update = useMutation({
    mutationFn: (data: { status?: SaleLeadRow["status"]; notes?: string }) => adminUpdateSaleLead(lead.id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-sale-leads"] }); qc.invalidateQueries({ queryKey: ["admin-sales"] }); qc.invalidateQueries({ queryKey: ["admin-overview"] }); toast("Lead updated"); },
    onError: (e) => toast(errMsg(e), "error"),
  });
  return (
    <Drawer title={lead.name} subtitle={`${LEAD_TYPE[lead.type]} · ${lead.car?.title ?? ""}`} onClose={onClose}
      footer={canEdit && <Button variant="primary" loading={update.isPending} onClick={() => update.mutate({ notes })}>Save notes</Button>}>
      <div className="space-y-5 text-sm">
        <div className="space-y-2">
          <a href={`mailto:${lead.email}`} className="flex items-center gap-2 text-brand-cyan"><Mail className="h-4 w-4" />{lead.email}</a>
          {lead.phone && <a href={`tel:${lead.phone}`} className="flex items-center gap-2 text-brand-cyan"><Phone className="h-4 w-4" />{lead.phone}</a>}
          {lead.preferredDate && <div className="text-slate-300">Preferred test drive: <b>{fmtDate(lead.preferredDate, true)}</b></div>}
          <div className="text-xs text-slate-500">Received {fmtDate(lead.createdAt, true)}</div>
        </div>
        {lead.message && <p className="whitespace-pre-line rounded-xl bg-white/[0.04] p-3 text-slate-200">{lead.message}</p>}
        <Field label={<>Status <Tip>New: nobody has replied yet. Contacted: you've reached the buyer. Scheduled: a visit or test drive is booked. Won or Lost closes the lead.</Tip></>}>
          <select className={inputClass} disabled={!canEdit} value={lead.status} onChange={(e) => update.mutate({ status: e.target.value as SaleLeadRow["status"] })}>
            {LEAD_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </select>
        </Field>
        <Field label="Internal notes"><textarea className={`${inputClass} min-h-[120px]`} disabled={!canEdit} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Called, wants financing info…" /></Field>
        {lead.car && <a href={`/admin/sales?open=${lead.car.id}`} className="inline-flex items-center gap-1 text-xs text-brand-cyan">Open the car <ExternalLink className="h-3 w-3" /></a>}
      </div>
    </Drawer>
  );
}

// ── Small inputs ───────────────────────────────────────────────────────────
function Group({ title, tip, children }: { title: string; tip?: string; children: React.ReactNode }) {
  return (
    <section>
      <h4 className="mb-3 flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-slate-400">{title}{tip && <Tip>{tip}</Tip>}</h4>
      {children}
    </section>
  );
}

function MoneyInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">$</span>
      <input className={`${inputClass} pl-6`} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ""))} />
    </div>
  );
}

function Select({ value, onChange, options, upper }: { value: string; onChange: (v: string) => void; options: string[]; upper?: boolean }) {
  return (
    <select className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">—</option>
      {options.map((o) => <option key={o} value={o}>{upper ? o.toUpperCase() : o === "suv" ? "SUV" : titleCase(o)}</option>)}
    </select>
  );
}
