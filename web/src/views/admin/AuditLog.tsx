import { useEffect, useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { ClipboardList, Download, ChevronLeft, ChevronRight } from "lucide-react";
import { adminGetAuditLog, AuditEntry } from "../../lib/api";
import {
  PageHeader, Button, Spinner, EmptyState, SearchInput, ErrorBanner, Card, fmtDate, timeAgo, Pill, Tone, useAdminUi, errMsg,
} from "../../components/admin/ui";

const PAGE = 50;
const ENTITIES: { value: string; label: string }[] = [
  { value: "", label: "Everything" },
  { value: "vehicle", label: "Vehicles & listings" },
  { value: "document", label: "Documents" },
  { value: "user", label: "Users" },
  { value: "service_area", label: "Service areas" },
  { value: "config", label: "Configuration" },
  { value: "payment", label: "Payments" },
];

function actionTone(action: string): Tone {
  if (/(deleted|rejected|refunded)/.test(action)) return "red";
  if (/(approved|created|uploaded)/.test(action)) return "green";
  if (/(pending|reset)/.test(action)) return "amber";
  return "cyan";
}

function toCsv(rows: AuditEntry[]) {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return ["time,admin,action,area,record,detail", ...rows.map((r) => [r.createdAt, r.actorEmail, r.action, r.entityType, r.entityId, r.detail].map(esc).join(","))].join("\n");
}

export default function AdminAuditLogPage() {
  const { toast } = useAdminUi();
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [entity, setEntity] = useState("");
  const [page, setPage] = useState(0);

  useEffect(() => { const t = setTimeout(() => { setDebounced(q); setPage(0); }, 300); return () => clearTimeout(t); }, [q]);

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["admin-audit", debounced, entity, page],
    queryFn: () => adminGetAuditLog({ q: debounced, entity, limit: PAGE, offset: page * PAGE }),
    placeholderData: keepPreviousData,
  });
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));

  async function exportCsv() {
    try {
      const all = await adminGetAuditLog({ q: debounced, entity, limit: 500 });
      const blob = new Blob([toCsv(all.items)], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `rush-audit-log-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
      URL.revokeObjectURL(url);
      if (all.total > all.items.length) toast(`Exported the latest ${all.items.length} of ${all.total} entries`, "info");
    } catch (e) { toast(errMsg(e), "error"); }
  }

  return (
    <div>
      <PageHeader title="Audit log" subtitle="Every change made in the admin console, newest first."
        actions={<Button icon={Download} onClick={exportCsv} disabled={!total}>Export CSV</Button>} />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select value={entity} onChange={(e) => { setEntity(e.target.value); setPage(0); }} aria-label="Filter by area"
          className="w-52 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none [&>option]:bg-[#0d1117]">
          {ENTITIES.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
        </select>
        <SearchInput value={q} onChange={setQ} placeholder="Search admin, action or detail…" className="min-w-[240px] flex-1" />
      </div>

      <Card className="mt-4 overflow-hidden">
        {error ? <div className="p-4"><ErrorBanner error={error} /></div>
          : isLoading ? <Spinner />
          : items.length === 0 ? <EmptyState icon={ClipboardList} title="No activity found" body={debounced || entity ? "Try a different search or filter." : "Admin actions will be recorded here."} />
          : (
            <div className={`overflow-x-auto transition-opacity ${isFetching ? "opacity-60" : ""}`}>
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-left text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-4 py-3 font-semibold">When</th>
                    <th className="px-4 py-3 font-semibold">Admin</th>
                    <th className="px-4 py-3 font-semibold">Action</th>
                    <th className="px-4 py-3 font-semibold">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((e) => (
                    <tr key={e.id} className="border-b border-white/[0.05] align-top last:border-0 hover:bg-white/[0.02]">
                      <td className="whitespace-nowrap px-4 py-3"><div className="text-slate-200">{timeAgo(e.createdAt)}</div><div className="text-xs text-slate-500">{fmtDate(e.createdAt, true)}</div></td>
                      <td className="px-4 py-3 text-slate-300">{e.actorEmail ?? "System"}</td>
                      <td className="px-4 py-3"><Pill tone={actionTone(e.action)}>{e.action.replace(/[._]/g, " ")}</Pill></td>
                      <td className="px-4 py-3 text-slate-300">{e.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </Card>

      {total > PAGE && (
        <div className="mt-4 flex items-center justify-between text-sm text-slate-400">
          <span>{page * PAGE + 1}–{Math.min(total, (page + 1) * PAGE)} of {total}</span>
          <div className="flex gap-2">
            <Button size="sm" icon={ChevronLeft} disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Newer</Button>
            <Button size="sm" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>Older <ChevronRight className="h-3.5 w-3.5" /></Button>
          </div>
        </div>
      )}
    </div>
  );
}
