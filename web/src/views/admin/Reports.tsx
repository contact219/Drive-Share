import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, Table2, BarChart3, Wallet } from "lucide-react";
import { adminGetReport, adminDownloadReport, adminRecordPayout, Report } from "../../lib/api";
import {
  PageHeader, Card, Button, Spinner, ErrorBanner, Tabs, Modal, Field, inputClass, useAdminUi, errMsg,
} from "../../components/admin/ui";
import { money } from "../../lib/format";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => iso(new Date(Date.now() - n * 86_400_000));
type Range = "7" | "30" | "90" | "365";

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="p-4">
      <div className="text-xs font-semibold text-slate-400">{label}</div>
      <div className="mt-1 text-2xl font-extrabold tracking-tight text-white">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </Card>
  );
}

/** Clean axis maximum and ticks (0, 1/4, 1/2, 3/4, max). */
function niceScale(max: number) {
  if (max <= 0) return { top: 100, ticks: [0, 25, 50, 75, 100] };
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  return { top: step * 4, ticks: [0, 1, 2, 3, 4].map((i) => i * step) };
}
const axisMoney = (n: number) => (n >= 10_000 ? `$${Math.round(n / 1000)}K` : `$${n.toLocaleString()}`);

/** Daily revenue: one series, so no legend; hover shows the day's numbers. */
function DailyChart({ days }: { days: Report["days"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const { top, ticks } = niceScale(Math.max(...days.map((d) => d.revenue), 0));
  const H = 180;
  const peak = days.reduce((best, d, i) => (d.revenue > (days[best]?.revenue ?? -1) ? i : best), 0);
  const labelEvery = Math.ceil(days.length / 8);

  return (
    <div className="relative pl-12">
      {/* gridlines + y ticks */}
      <div className="absolute inset-y-0 left-0 right-0" style={{ height: H }}>
        {ticks.map((t) => (
          <div key={t} className="absolute left-12 right-0 border-t border-white/[0.07]" style={{ bottom: (t / top) * H }}>
            <span className="absolute -left-12 -translate-y-1/2 pr-2 text-[10px] text-slate-500" style={{ width: 44, textAlign: "right" }}>{axisMoney(t)}</span>
          </div>
        ))}
      </div>
      <div className="relative flex items-end" style={{ height: H, gap: 2 }} onMouseLeave={() => setHover(null)}>
        {days.map((d, i) => (
          <div key={d.date} className="relative flex h-full flex-1 cursor-default items-end justify-center" onMouseEnter={() => setHover(i)}>
            <div
              className={`w-full rounded-t-[4px] transition-opacity ${hover !== null && hover !== i ? "opacity-50" : ""}`}
              style={{ maxWidth: 24, height: d.revenue > 0 ? Math.max(2, (d.revenue / top) * H) : 0, background: "#22d3ee" }}
            />
            {i === peak && d.revenue > 0 && hover === null && (
              <span className="absolute text-[10px] font-semibold text-slate-200" style={{ bottom: (d.revenue / top) * H + 4 }}>{money(d.revenue)}</span>
            )}
          </div>
        ))}
        {hover !== null && (
          <div className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg border border-white/15 bg-[#111827] px-3 py-2 text-xs shadow-xl"
            style={{ left: `${((hover + 0.5) / days.length) * 100}%`, bottom: H + 8 }}>
            <div className="font-semibold text-white">{new Date(days[hover].date + "T12:00:00Z").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</div>
            <div className="text-slate-300">{money(days[hover].revenue)} · {days[hover].bookings} paid booking{days[hover].bookings === 1 ? "" : "s"}</div>
          </div>
        )}
      </div>
      <div className="mt-1.5 flex" style={{ gap: 2 }}>
        {days.map((d, i) => (
          <div key={d.date} className="flex-1 text-center text-[10px] text-slate-500">
            {i % labelEvery === 0 ? new Date(d.date + "T12:00:00Z").toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""}
          </div>
        ))}
      </div>
    </div>
  );
}

function Meter({ pct }: { pct: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/[0.07]">
        <div className="h-full rounded-full bg-brand-cyan" style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <span className="tabular-nums text-slate-300">{pct.toFixed(0)}%</span>
    </div>
  );
}

export default function AdminReports() {
  const qc = useQueryClient();
  const { toast } = useAdminUi();
  const [range, setRange] = useState<Range>("30");
  const [showTable, setShowTable] = useState(false);
  const [paying, setPaying] = useState<Report["hosts"][number] | null>(null);
  const from = daysAgo(Number(range) - 1);
  const to = iso(new Date());
  const { data: r, isLoading, error } = useQuery({ queryKey: ["admin-report", from, to], queryFn: () => adminGetReport(from, to) });

  const download = async (type: string) => {
    try { await adminDownloadReport(type, from, to); } catch (e) { toast(errMsg(e), "error"); }
  };

  const tripTotal = useMemo(() => r ? Object.values(r.summary.tripsByStatus).reduce((a, b) => a + b, 0) : 0, [r]);

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Money is counted when PayPal captures it. Utilisation is booked hours ÷ hours in the period."
        actions={<Tabs<Range> value={range} onChange={setRange} options={[
          { value: "7", label: "7 days" }, { value: "30", label: "30 days" }, { value: "90", label: "90 days" }, { value: "365", label: "12 months" },
        ]} />}
      />
      <ErrorBanner error={error} />
      {isLoading || !r ? <div className="flex justify-center py-20"><Spinner /></div> : (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Gross bookings" value={money(r.summary.grossBookings)} sub={`${r.summary.paidTrips} paid trips · ${money(r.summary.refunds)} refunded`} />
            <Stat label="Rush revenue" value={money(r.summary.platformRevenue)} sub={`${money(r.summary.serviceFees)} service fees · ${money(r.summary.insurance)} protection`} />
            <Stat label="Host earnings" value={money(r.summary.hostEarnings)} sub={`Owed now: ${money(r.summary.payoutsOwed)}`} />
            <Stat label="Fleet utilisation" value={`${r.summary.fleetUtilization.toFixed(1)}%`} sub={`${tripTotal} bookings made · ${money(r.summary.discounts)} promo discounts`} />
          </div>

          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">Revenue per day</h2>
              <div className="flex gap-2">
                <Button size="sm" icon={showTable ? BarChart3 : Table2} onClick={() => setShowTable(!showTable)}>{showTable ? "Chart" : "Table"}</Button>
                <Button size="sm" icon={Download} onClick={() => download("daily")}>CSV</Button>
              </div>
            </div>
            {showTable ? (
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-slate-400"><th className="py-2">Date</th><th className="py-2 text-right">Paid bookings</th><th className="py-2 text-right">Revenue</th></tr></thead>
                  <tbody>{r.days.map((d) => <tr key={d.date} className="border-t border-white/5"><td className="py-1.5">{d.date}</td><td className="py-1.5 text-right">{d.bookings}</td><td className="py-1.5 text-right">{money(d.revenue)}</td></tr>)}</tbody>
                </table>
              </div>
            ) : <DailyChart days={r.days} />}
          </Card>

          <Card className="overflow-x-auto">
            <div className="flex items-center justify-between px-5 pt-5"><h2 className="font-bold">Payouts owed to hosts</h2><Button size="sm" icon={Download} onClick={() => download("hosts")}>CSV</Button></div>
            <table className="mt-3 w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-white/10 text-left text-xs text-slate-400">
                <th className="px-5 py-2">Host</th><th className="px-5 py-2 text-right">Completed trips</th><th className="px-5 py-2 text-right">Earned</th><th className="px-5 py-2 text-right">Paid</th><th className="px-5 py-2 text-right">Owed</th><th className="px-5 py-2" />
              </tr></thead>
              <tbody>
                {r.hosts.length === 0 ? <tr><td colSpan={6} className="px-5 py-8 text-center text-slate-500">No completed host trips yet</td></tr> : r.hosts.map((h) => (
                  <tr key={h.ownerId} className="border-b border-white/[0.05] last:border-0">
                    <td className="px-5 py-2.5"><div className="font-medium">{h.host}</div><div className="text-xs text-slate-500">{h.email}</div></td>
                    <td className="px-5 py-2.5 text-right">{h.trips}</td>
                    <td className="px-5 py-2.5 text-right">{money(h.earned)}</td>
                    <td className="px-5 py-2.5 text-right text-slate-400">{money(h.paid)}</td>
                    <td className="px-5 py-2.5 text-right font-semibold text-white">{money(h.owed)}</td>
                    <td className="px-5 py-2.5 text-right">{h.owed > 0 && <Button size="sm" icon={Wallet} onClick={() => setPaying(h)}>Record payout</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <Card className="overflow-x-auto">
            <div className="flex items-center justify-between px-5 pt-5"><h2 className="font-bold">By city</h2><Button size="sm" icon={Download} onClick={() => download("cities")}>CSV</Button></div>
            <table className="mt-3 w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-white/10 text-left text-xs text-slate-400">
                <th className="px-5 py-2">City</th><th className="px-5 py-2 text-right">Cars (live)</th><th className="px-5 py-2 text-right">Trips</th><th className="px-5 py-2 text-right">Revenue</th><th className="px-5 py-2">Utilisation</th>
              </tr></thead>
              <tbody>{r.cities.map((c) => (
                <tr key={c.city} className="border-b border-white/[0.05] last:border-0">
                  <td className="px-5 py-2.5 font-medium">{c.city}</td>
                  <td className="px-5 py-2.5 text-right">{c.cars} ({c.liveCars})</td>
                  <td className="px-5 py-2.5 text-right">{c.trips}</td>
                  <td className="px-5 py-2.5 text-right">{money(c.revenue)}</td>
                  <td className="px-5 py-2.5"><Meter pct={c.utilization} /></td>
                </tr>
              ))}</tbody>
            </table>
          </Card>

          <Card className="overflow-x-auto">
            <div className="flex items-center justify-between px-5 pt-5">
              <h2 className="font-bold">By car</h2>
              <div className="flex gap-2"><Button size="sm" icon={Download} onClick={() => download("vehicles")}>Cars CSV</Button><Button size="sm" icon={Download} onClick={() => download("payments")}>Payments CSV</Button></div>
            </div>
            <table className="mt-3 w-full min-w-[760px] text-sm">
              <thead><tr className="border-b border-white/10 text-left text-xs text-slate-400">
                <th className="px-5 py-2">Car</th><th className="px-5 py-2">City</th><th className="px-5 py-2">Host</th><th className="px-5 py-2 text-right">Trips</th><th className="px-5 py-2 text-right">Booked hrs</th><th className="px-5 py-2 text-right">Revenue</th><th className="px-5 py-2">Utilisation</th>
              </tr></thead>
              <tbody>{r.vehicles.map((v) => (
                <tr key={v.vehicleId} className="border-b border-white/[0.05] last:border-0">
                  <td className="px-5 py-2.5 font-medium">{v.vehicle}{!v.live && <span className="ml-2 text-xs text-slate-500">hidden</span>}</td>
                  <td className="px-5 py-2.5 text-slate-400">{v.city}</td>
                  <td className="px-5 py-2.5 text-slate-400">{v.host}</td>
                  <td className="px-5 py-2.5 text-right">{v.trips}</td>
                  <td className="px-5 py-2.5 text-right">{v.bookedHours}</td>
                  <td className="px-5 py-2.5 text-right">{money(v.revenue)}</td>
                  <td className="px-5 py-2.5"><Meter pct={v.utilization} /></td>
                </tr>
              ))}</tbody>
            </table>
          </Card>
        </div>
      )}

      {paying && <PayoutModal host={paying} onClose={() => setPaying(null)} onDone={() => { setPaying(null); toast("Payout recorded"); qc.invalidateQueries({ queryKey: ["admin-report"] }); }} />}
    </div>
  );
}

function PayoutModal({ host, onClose, onDone }: { host: Report["hosts"][number]; onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState(String(host.owed));
  const [ref, setRef] = useState("");
  const save = useMutation({ mutationFn: () => adminRecordPayout(host.ownerId, Number(amount), ref), onSuccess: onDone });
  return (
    <Modal title={`Record payout to ${host.host}`} onClose={onClose} footer={<>
      <Button onClick={onClose}>Cancel</Button>
      <Button variant="primary" loading={save.isPending} disabled={!(Number(amount) > 0)} onClick={() => save.mutate()}>Record {Number(amount) > 0 ? money(amount) : ""}</Button>
    </>}>
      <p className="mb-4 text-sm text-slate-400">Send the money first (for example from PayPal), then record it here so the owed balance stays right. This doesn't move any money.</p>
      <div className="space-y-3">
        <Field label="Amount sent (USD)"><input className={inputClass} type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Reference" hint="e.g. PayPal transaction ID"><input className={inputClass} value={ref} onChange={(e) => setRef(e.target.value)} /></Field>
        {save.isError && <p className="text-sm text-red-300">{errMsg(save.error)}</p>}
      </div>
    </Modal>
  );
}
