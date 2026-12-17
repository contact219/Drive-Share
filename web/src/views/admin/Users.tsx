import { useState } from "react";
import Tip from "../../components/Tip";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, ShieldCheck, Trash2, KeyRound, Wallet, BadgeCheck, ShieldOff, Users as UsersIcon } from "lucide-react";
import {
  adminGetUsers, adminCreateUser, adminUpdateUser, adminResetPassword, adminDeleteUser,
  adminUserDeletePreview, adminGetMe, adminSetRole, adminResetUserMfa, adminGetUserCredits, adminAdjustCredit, adminSetIdentity,
  AdminUser, AdminRole, UserDeletePreview,
} from "../../lib/api";
import {
  PageHeader, Card, Button, Pill, SearchInput, Field, inputClass, Modal, Drawer, Spinner, EmptyState,
  ErrorBanner, Tabs, useAdminUi, errMsg, fmtDate,
} from "../../components/admin/ui";
import { money } from "../../lib/format";

const ROLE_ORDER: AdminRole[] = ["super", "operations", "support", "finance"];

export default function AdminUsersPage() {
  const qc = useQueryClient();
  const { toast, confirm } = useAdminUi();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "admins" | "hosts">("all");
  const [showCreate, setShowCreate] = useState(false);
  const [open, setOpen] = useState<AdminUser | null>(null);
  const [deleting, setDeleting] = useState<AdminUser | null>(null);

  const { data: me } = useQuery({ queryKey: ["admin-me"], queryFn: adminGetMe });
  const { data: users = [], isLoading, error } = useQuery({ queryKey: ["admin-users"], queryFn: adminGetUsers });
  const isSuper = me?.role === "super";
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-users"] });

  const q = search.toLowerCase();
  const filtered = users
    .filter((u) => filter === "all" || (filter === "admins" ? u.isAdmin : u.isOwner))
    .filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));

  return (
    <div>
      <PageHeader
        title="Users"
        subtitle={`${users.length} accounts · ${users.filter((u) => u.isAdmin).length} admins`}
        actions={isSuper && <Button variant="primary" icon={Plus} onClick={() => setShowCreate(true)}>Add user</Button>}
      />

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by name or email…" className="min-w-[220px] flex-1" />
        <Tabs<"all" | "admins" | "hosts"> value={filter} onChange={setFilter} options={[
          { value: "all", label: "All" }, { value: "admins", label: "Admins" }, { value: "hosts", label: "Hosts" },
        ]} />
      </div>

      <ErrorBanner error={error} />

      <Card className="mt-4 overflow-x-auto">
        {isLoading ? <div className="flex justify-center py-16"><Spinner /></div>
          : filtered.length === 0 ? <EmptyState icon={UsersIcon} title="No users found" />
          : (
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-xs text-slate-400">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Access</th>
                <th className="px-4 py-3">ID check</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} onClick={() => setOpen(u)} className="cursor-pointer border-b border-white/[0.05] last:border-0 hover:bg-white/[0.03]">
                  <td className="px-4 py-3">
                    <div className="font-medium">{u.name}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {u.isAdmin ? (
                        <Pill tone="cyan" icon={ShieldCheck}>{me?.roles[(u.adminRole || "super") as AdminRole]?.label ?? "Admin"}</Pill>
                      ) : <Pill>Renter</Pill>}
                      {u.isOwner && <Pill tone="violet">Host</Pill>}
                      {u.isAdmin && !u.totpEnabled && <Pill tone="amber">No 2-step</Pill>}
                    </div>
                  </td>
                  <td className="px-4 py-3">{u.identityStatus === "verified" ? <Pill tone="green" icon={BadgeCheck}>Verified</Pill> : u.identityStatus && u.identityStatus !== "none" ? <Pill tone={u.identityStatus === "failed" ? "red" : "amber"}>{u.identityStatus}</Pill> : <span className="text-xs text-slate-500">—</span>}</td>
                  <td className="px-4 py-3 text-slate-400">{fmtDate(u.createdAt)}</td>
                  <td className="px-4 py-3 text-right text-xs text-brand-cyan">Manage →</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {showCreate && <CreateUser onClose={() => setShowCreate(false)} onCreated={() => { refresh(); setShowCreate(false); toast("User created"); }} />}

      {open && (
        <UserDrawer
          user={users.find((u) => u.id === open.id) ?? open}
          isSuper={!!isSuper}
          meId={me?.id}
          canCredit={!!me && (me.role === "super" || me.role === "finance" || me.role === "support")}
          roles={me?.roles}
          onClose={() => setOpen(null)}
          onChanged={refresh}
          onDelete={(u) => setDeleting(u)}
        />
      )}
      {deleting && (
        <DeleteUserModal
          user={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={(msg) => { refresh(); qc.invalidateQueries(); toast(msg); setDeleting(null); setOpen(null); }}
        />
      )}
    </div>
  );
}

function CreateUser({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ name: "", email: "", password: "", isAdmin: false, adminRole: "operations" as AdminRole });
  const create = useMutation({ mutationFn: () => adminCreateUser(form), onSuccess: onCreated });
  return (
    <Modal title="Add user" onClose={onClose} footer={<>
      <Button onClick={onClose}>Cancel</Button>
      <Button variant="primary" loading={create.isPending} disabled={!form.name || !form.email || form.password.length < 8} onClick={() => create.mutate()}>Create user</Button>
    </>}>
      <div className="space-y-3">
        <Field label="Full name"><input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Email"><input className={inputClass} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Temporary password" hint="At least 8 characters"><input className={inputClass} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isAdmin} onChange={(e) => setForm({ ...form, isAdmin: e.target.checked })} className="accent-cyan-400" /> Admin console access</label>
        {form.isAdmin && (
          <Field label={<>Admin role <Tip>Operations: cars, reviews, trips, claims, car sales. Support: users, messages, claims, buyer leads. Finance: payments, payouts, reports. Super: everything, including settings and other admins. Give people the smallest role that covers their job.</Tip></>}>
            <select className={inputClass} value={form.adminRole} onChange={(e) => setForm({ ...form, adminRole: e.target.value as AdminRole })}>
              {ROLE_ORDER.map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)}
            </select>
          </Field>
        )}
        {create.isError && <p className="text-sm text-red-300">{errMsg(create.error)}</p>}
      </div>
    </Modal>
  );
}

/** Shows what else a delete would remove; deleting with records needs the email typed in. */
function DeleteUserModal({ user: u, onClose, onDeleted }: { user: AdminUser; onClose: () => void; onDeleted: (msg: string) => void }) {
  const { data: p, isLoading, error } = useQuery({ queryKey: ["admin-user-delete-preview", u.id], queryFn: () => adminUserDeletePreview(u.id) });
  const [typed, setTyped] = useState("");
  const del = useMutation({
    mutationFn: () => adminDeleteUser(u.id, p?.hasRecords ? typed.trim() : undefined),
    onSuccess: (r) => onDeleted(r.trips || r.listings
      ? `Deleted ${u.name} with ${plural(r.trips ?? 0, "trip")} and ${plural(r.listings ?? 0, "listing")}`
      : `Deleted ${u.name}`),
  });
  const blocked = !!p && p.paypalPayments > 0;
  const confirmed = !p?.hasRecords || typed.trim().toLowerCase() === u.email.toLowerCase();

  return (
    <Modal title={`Delete ${u.name}?`} onClose={onClose} footer={<>
      <Button variant="ghost" onClick={onClose}>Cancel</Button>
      {p && !blocked && (
        <Button variant="danger" icon={Trash2} disabled={!confirmed || del.isPending} onClick={() => del.mutate()}>
          {del.isPending ? "Deleting…" : p.hasRecords ? "Delete user and records" : "Delete user"}
        </Button>
      )}
    </>}>
      {isLoading ? <div className="flex justify-center py-8"><Spinner /></div>
        : error ? <ErrorBanner error={error} />
        : p && blocked ? (
          <p className="text-sm text-slate-300">
            {u.email} has {plural(p.paypalPayments, "trip")} paid through PayPal. Those payment records are kept for
            accounting, so this account can't be deleted.
          </p>
        ) : p && !p.hasRecords ? (
          <p className="text-sm text-slate-300">{u.email} has no trips or other records. Their account is removed. This can't be undone.</p>
        ) : p && (
          <div className="space-y-4 text-sm text-slate-300">
            <p>{u.email} has records linked to their account. Deleting them removes all of this too:</p>
            <ul className="space-y-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-4">
              {([
                [p.trips, "trip", p.tripsOnTheirCars ? `(${p.tripsOnTheirCars} by other renters on their cars)` : ""],
                [p.listings, "car listing", ""],
                [p.payments, "payment record", ""],
                [p.claims, "damage claim", ""],
                [p.conversations, "conversation", ""],
                [p.reviews, "review", ""],
                [p.documents, "uploaded document", ""],
                [p.favorites, "saved car", ""],
                [p.hostProfile ? 1 : 0, "host profile", ""],
                [p.other, "other linked record", "insurance, push tokens, reset links"],
              ] as [number, string, string][]).filter(([n]) => n > 0).map(([n, label, note]) => (
                <li key={label} className="flex justify-between gap-3">
                  <span>{plural(n, label)}</span><span className="text-xs text-slate-500">{note}</span>
                </li>
              ))}
              <li className="text-xs text-slate-500">Plus their notifications and credit history.</li>
            </ul>
            <p className="text-rose-300">This can't be undone. Use it for sample or test accounts.</p>
            <Field label={`Type ${u.email} to confirm`}>
              <input className={inputClass} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} />
            </Field>
          </div>
        )}
      {del.error && <div className="mt-3"><ErrorBanner error={del.error} /></div>}
    </Modal>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function UserDrawer({ user: u, isSuper, meId, canCredit, roles, onClose, onChanged, onDelete }: {
  user: AdminUser; isSuper: boolean; meId?: string; canCredit: boolean;
  roles?: Record<AdminRole, { label: string; description: string }>;
  onClose: () => void; onChanged: () => void; onDelete: (u: AdminUser) => void;
}) {
  const { toast, confirm } = useAdminUi();
  const qc = useQueryClient();
  const [pwd, setPwd] = useState("");
  const [creditAmt, setCreditAmt] = useState("");
  const [creditNote, setCreditNote] = useState("");
  const isMe = u.id === meId;

  const { data: credits } = useQuery({ queryKey: ["admin-credits", u.id], queryFn: () => adminGetUserCredits(u.id), enabled: canCredit });

  const run = (fn: () => Promise<unknown>, ok: string) => async () => {
    try { await fn(); toast(ok); onChanged(); } catch (e) { toast(errMsg(e), "error"); }
  };

  const credit = useMutation({
    mutationFn: () => adminAdjustCredit(u.id, Number(creditAmt), creditNote),
    onSuccess: (r) => { toast(`Balance is now ${money(r.balance)}`); setCreditAmt(""); setCreditNote(""); qc.invalidateQueries({ queryKey: ["admin-credits", u.id] }); },
    onError: (e) => toast(errMsg(e), "error"),
  });

  return (
    <Drawer title={u.name} subtitle={u.email} onClose={onClose}
      footer={isSuper && !isMe && <Button variant="danger" icon={Trash2} onClick={() => onDelete(u)}>Delete user</Button>}>
      <div className="space-y-6">
        <section>
          <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500">Admin access</h4>
          {!isSuper ? (
            <p className="mt-2 text-sm text-slate-400">{u.isAdmin ? `Admin (${roles?.[(u.adminRole || "super") as AdminRole]?.label})` : "No admin access"}. Only super admins can change this.</p>
          ) : (
            <div className="mt-3 space-y-3">
              <Field label="Role" hint={u.isAdmin ? roles?.[(u.adminRole || "super") as AdminRole]?.description : "Choose a role to give this person admin console access"}>
                <select className={inputClass} value={u.isAdmin ? (u.adminRole || "super") : ""} disabled={isMe}
                  onChange={async (e) => {
                    const role = e.target.value as AdminRole | "";
                    if (!role) {
                      if (await confirm({ title: "Remove admin access?", body: `${u.name} will no longer be able to open the admin console.`, confirmLabel: "Remove", danger: true })) {
                        await run(() => adminUpdateUser(u.id, { isAdmin: false }), "Admin access removed")();
                      }
                      return;
                    }
                    await run(() => adminSetRole(u.id, role), `Role set to ${roles?.[role]?.label ?? role}`)();
                  }}>
                  <option value="">No admin access</option>
                  {ROLE_ORDER.map((r) => <option key={r} value={r}>{roles?.[r]?.label ?? r}</option>)}
                </select>
              </Field>
              {isMe && <p className="text-xs text-slate-500">You can't change your own role.</p>}
              {u.isAdmin && (
                <div className="flex items-center justify-between rounded-xl border border-white/10 px-4 py-3 text-sm">
                  <span>Two-step login: {u.totpEnabled ? <span className="text-emerald-300">on</span> : <span className="text-amber-300">not set up</span>}</span>
                  {u.totpEnabled && !isMe && (
                    <Button size="sm" variant="danger" icon={ShieldOff} onClick={async () => {
                      if (await confirm({ title: "Reset two-step login?", body: "Use this if they lost their phone. They'll set it up again next time they open the admin console.", confirmLabel: "Reset", danger: true })) {
                        await run(() => adminResetUserMfa(u.id), "Two-step login reset")();
                      }
                    }}>Reset</Button>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        <section>
          <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500">ID check</h4>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="mr-2">Status: <strong>{u.identityStatus || "none"}</strong></span>
            {u.identityStatus !== "verified" && <Button size="sm" variant="success" icon={BadgeCheck} onClick={run(() => adminSetIdentity(u.id, "verified"), "Marked as verified")}>Mark verified</Button>}
            {u.identityStatus && u.identityStatus !== "none" && <Button size="sm" onClick={run(() => adminSetIdentity(u.id, "none"), "ID status cleared")}>Clear</Button>}
          </div>
          <p className="mt-1 text-xs text-slate-500">Use "Mark verified" only after checking their ID yourself.</p>
        </section>

        {canCredit && (
          <section>
            <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500">Rush credit</h4>
            <p className="mt-2 text-sm">Balance: <strong className="text-brand-cyan">{credits ? money(credits.balance) : "…"}</strong></p>
            <div className="mt-3 grid grid-cols-[110px_1fr] gap-2">
              <input className={inputClass} type="number" step="0.01" placeholder="±20" value={creditAmt} onChange={(e) => setCreditAmt(e.target.value)} aria-label="Credit amount" />
              <input className={inputClass} placeholder="Reason (shown to the customer)" value={creditNote} onChange={(e) => setCreditNote(e.target.value)} aria-label="Reason" />
            </div>
            <Button className="mt-2" size="sm" icon={Wallet} loading={credit.isPending} disabled={!Number(creditAmt) || !creditNote.trim()} onClick={() => credit.mutate()}>
              {Number(creditAmt) < 0 ? "Remove credit" : "Add credit"}
            </Button>
            {credits && credits.entries.length > 0 && (
              <ul className="mt-3 divide-y divide-white/5 rounded-xl border border-white/10 text-xs">
                {credits.entries.slice(0, 8).map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="min-w-0 truncate text-slate-400">{fmtDate(c.createdAt)} · {c.note || c.reason.replace(/_/g, " ")}</span>
                    <span className={Number(c.amount) < 0 ? "text-slate-300" : "text-emerald-300"}>{Number(c.amount) > 0 ? "+" : ""}{money(c.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {isSuper && (
          <section>
            <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500">Password</h4>
            <div className="mt-3 flex gap-2">
              <input className={inputClass} type="password" placeholder="New password (min 8)" value={pwd} onChange={(e) => setPwd(e.target.value)} aria-label="New password" />
              <Button icon={KeyRound} disabled={pwd.length < 8} onClick={async () => { await run(() => adminResetPassword(u.id, pwd), "Password changed")(); setPwd(""); }}>Set</Button>
            </div>
          </section>
        )}
      </div>
    </Drawer>
  );
}
