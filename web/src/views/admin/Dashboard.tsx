import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Users, Car, Route, DollarSign, ShieldCheck, FileText, AlertTriangle, MapPin, ArrowRight, CheckCircle, BadgeDollarSign } from "lucide-react";
import { adminGetStats, adminGetOverview, adminGetTrips } from "../../lib/api";
import { money } from "../../lib/format";
import { PageHeader, Card, StatusPill, timeAgo, fmtDate, Spinner } from "../../components/admin/ui";

export default function Dashboard() {
  const { data: stats } = useQuery({ queryKey: ["admin-stats"], queryFn: adminGetStats, refetchInterval: 30_000 });
  const { data: overview, isLoading } = useQuery({ queryKey: ["admin-overview"], queryFn: adminGetOverview, refetchInterval: 30_000 });
  const { data: trips = [] } = useQuery({ queryKey: ["admin-trips"], queryFn: adminGetTrips });

  const recentTrips = [...trips].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 6);

  const tasks = overview ? [
    { to: "/admin/verifications", icon: ShieldCheck, n: overview.pendingVerifications, label: overview.pendingVerifications === 1 ? "listing waiting for review" : "listings waiting for review", tone: "amber" },
    { to: "/admin/documents", icon: FileText, n: overview.pendingDocuments, label: overview.pendingDocuments === 1 ? "document to verify" : "documents to verify", tone: "amber" },
    { to: "/admin/documents", icon: AlertTriangle, n: overview.expiringDocuments, label: overview.expiringDocuments === 1 ? "document expired or expiring within 30 days" : "documents expired or expiring within 30 days", tone: "red" },
    { to: "/admin/service-areas", icon: MapPin, n: overview.activeAreas === 0 ? 1 : 0, label: "no active service areas — add your markets", tone: "amber" },
    { to: "/admin/claims", icon: AlertTriangle, n: overview.openClaims ?? 0, label: overview.openClaims === 1 ? "damage claim to review" : "damage claims to review", tone: "amber" },
    { to: "/admin/sales?tab=leads", icon: BadgeDollarSign, n: overview.newSaleLeads ?? 0, label: overview.newSaleLeads === 1 ? "new car buyer to contact" : "new car buyers to contact", tone: "amber" },
    { to: "/admin/config", icon: AlertTriangle, n: overview.emailConfigured === false ? 1 : 0, label: "Email isn't set up: customers aren't getting booking emails or password resets", tone: "red" },
  ].filter((t) => t.n > 0) : [];

  return (
    <div>
      <PageHeader title="Dashboard" subtitle={`Platform overview · ${new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}`} />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Users" value={stats?.totalUsers ?? "—"} color="cyan" to="/admin/users" />
        <StatCard icon={Car} label="Live vehicles" value={stats ? `${stats.availableVehicles}` : "—"} sub={stats ? `of ${stats.totalVehicles}` : undefined} color="amber" to="/admin/vehicles" />
        <StatCard icon={Route} label="Active trips" value={stats?.activeTrips ?? "—"} sub={`${stats?.upcomingTrips ?? 0} upcoming`} color="emerald" to="/admin/trips" />
        <StatCard icon={DollarSign} label="Gross bookings" value={stats ? money(stats.totalRevenue) : "—"} sub={`${stats?.completedTrips ?? 0} completed`} color="purple" to="/admin/payments" />
      </div>

      <div data-tour="admin-tasks">
      <h2 className="mb-3 mt-8 text-sm font-bold uppercase tracking-wide text-slate-400">Needs attention</h2>
      {isLoading ? <Spinner className="py-6" /> : tasks.length === 0 ? (
        <Card className="flex items-center gap-3 p-4 text-sm text-slate-300"><CheckCircle className="h-5 w-5 text-emerald-400" />Nothing waiting on you. Reviews and documents are up to date.</Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {tasks.map((t) => (
            <Link key={t.label} to={t.to} className={`group flex items-center gap-3 rounded-2xl border p-4 transition ${t.tone === "red" ? "border-red-500/25 bg-red-500/5 hover:bg-red-500/10" : "border-amber-400/25 bg-amber-500/5 hover:bg-amber-500/10"}`}>
              <t.icon className={`h-5 w-5 ${t.tone === "red" ? "text-red-300" : "text-amber-300"}`} />
              <span className="flex-1 text-sm text-slate-200">{t.label.startsWith("no active") || t.label.startsWith("Email") ? <b>{t.label}</b> : <><b className="text-white">{t.n}</b> {t.label}</>}</span>
              <ArrowRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-white" />
            </Link>
          ))}
        </div>
      )}
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_380px]">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">Recent bookings</h2>
            <Link to="/admin/trips" className="text-xs text-brand-cyan hover:underline">All trips</Link>
          </div>
          <Card className="overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.03] text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-4 py-3 font-semibold">Trip</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Starts</th>
                  <th className="px-4 py-3 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {recentTrips.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-500">No bookings yet</td></tr>
                ) : recentTrips.map((t) => (
                  <tr key={t.id} className="border-b border-white/[0.05] last:border-0">
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">#{t.id.slice(0, 8)}</td>
                    <td className="px-4 py-3"><StatusPill status={t.status} /></td>
                    <td className="px-4 py-3 text-slate-300">{fmtDate(t.startDate)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-brand-cyan">{money(t.totalCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">Recent admin activity</h2>
            <Link to="/admin/audit-log" className="text-xs text-brand-cyan hover:underline">Audit log</Link>
          </div>
          <Card className="divide-y divide-white/[0.05]">
            {(overview?.recentActivity ?? []).length === 0 ? (
              <p className="p-4 text-sm text-slate-500">No admin activity yet.</p>
            ) : overview!.recentActivity.map((e) => (
              <div key={e.id} className="px-4 py-3">
                <p className="text-sm text-slate-200">{e.detail}</p>
                <p className="mt-0.5 text-xs text-slate-500">{e.actorEmail ?? "System"} · {timeAgo(e.createdAt)}</p>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub, color, to }: { icon: any; label: string; value: string | number; sub?: string; color: string; to: string }) {
  const colors: Record<string, string> = {
    cyan: "text-brand-cyan bg-brand-cyan/10",
    amber: "text-brand-amber bg-brand-amber/10",
    emerald: "text-emerald-400 bg-emerald-500/10",
    purple: "text-purple-400 bg-purple-500/10",
  };
  return (
    <Link to={to} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition hover:border-white/20 hover:bg-white/[0.05]">
      <div className={`inline-flex rounded-xl p-2 ${colors[color]}`}><Icon className="h-5 w-5" /></div>
      <div className="mt-3 text-2xl font-black text-white">{value}{sub && <span className="ml-1.5 text-sm font-medium text-slate-500">{sub}</span>}</div>
      <div className="text-xs text-slate-400">{label}</div>
    </Link>
  );
}
