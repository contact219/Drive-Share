import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ShieldCheck, KeyRound, Loader2, UserCog } from "lucide-react";
import { adminGetMe, adminNewRecoveryCodes } from "../../lib/api";
import PushToggle from "../../components/PushToggle";
import { RecoveryCodes } from "../../components/admin/TwoStepSetup";

export default function AdminSecurity() {
  const { data: me } = useQuery({ queryKey: ["admin-me"], queryFn: adminGetMe });
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const regen = useMutation({ mutationFn: () => adminNewRecoveryCodes(code), onSuccess: (r) => { setCodes(r.recoveryCodes); setCode(""); } });

  if (!me) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-slate-500" /></div>;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">My account & security</h1>
        <p className="mt-1 text-sm text-slate-400">{me.name} · {me.email}</p>
      </div>

      <section className="panel p-5">
        <div className="flex items-center gap-2 font-semibold"><UserCog className="h-4 w-4 text-brand-cyan" /> Role: {me.roleLabel}</div>
        <p className="mt-1 text-sm text-slate-400">{me.roles[me.role].description}</p>
        {me.role !== "super" && <p className="mt-2 text-xs text-slate-500">Need more access? Ask a super admin to change your role in Users.</p>}
      </section>

      <section className="panel p-5">
        <div className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4 text-brand-cyan" /> Two-step login</div>
        <p className="mt-1 text-sm text-slate-400">
          {me.totpEnabled ? `On. You have ${me.recoveryCodesLeft} recovery code${me.recoveryCodesLeft === 1 ? "" : "s"} left.` : "Off."}
        </p>
        {me.totpEnabled && !codes && (
          <form onSubmit={(e) => { e.preventDefault(); regen.mutate(); }} className="mt-4">
            <label className="text-xs font-semibold text-slate-300"><KeyRound className="mr-1 inline h-3.5 w-3.5" /> New recovery codes (old ones stop working)</label>
            <div className="mt-2 flex gap-2">
              <input className="field flex-1" inputMode="numeric" placeholder="Current 6-digit code" value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} aria-label="Current authenticator code" />
              <button disabled={code.length !== 6 || regen.isPending} className="btn-ghost px-4 text-sm disabled:opacity-50">
                {regen.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Generate"}
              </button>
            </div>
            {regen.isError && <p className="mt-2 text-sm text-red-300">{(regen.error as Error).message}</p>}
          </form>
        )}
        {codes && <div className="mt-4"><RecoveryCodes codes={codes} onDone={() => setCodes(null)} /></div>}
      </section>

      <section>
        <PushToggle />
        <p className="mt-2 text-xs text-slate-500">Admins get alerts for new listings and documents to review, damage claims and failed refunds, depending on role.</p>
      </section>
    </div>
  );
}
