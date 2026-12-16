import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import QRCode from "qrcode";
import { ShieldCheck, Loader2, Copy, Check, Download } from "lucide-react";
import { adminMfaSetup, adminMfaEnable, setToken } from "../../lib/api";

/** Recovery codes, shown once, with copy and download. */
export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = codes.join("\n");
  return (
    <div>
      <p className="text-sm text-slate-300">
        Save these recovery codes somewhere safe, like a password manager. Each one signs you in once if you lose your phone.
        <strong className="text-white"> You won't see them again.</strong>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/30 p-4 font-mono text-sm">
        {codes.map((c) => <span key={c}>{c}</span>)}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => { navigator.clipboard?.writeText(text); setCopied(true); }} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200 hover:bg-white/5">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? "Copied" : "Copy"}
        </button>
        <a href={`data:text/plain;charset=utf-8,${encodeURIComponent(`Rush Admin recovery codes\n\n${text}\n`)}`} download="rush-admin-recovery-codes.txt"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200 hover:bg-white/5">
          <Download className="h-3.5 w-3.5" /> Download
        </a>
      </div>
      <button onClick={onDone} className="btn-primary mt-5 w-full py-3">I've saved them</button>
    </div>
  );
}

/** Full-screen setup shown to admins who haven't turned on two-step login yet. */
export default function TwoStepSetup({ required, onEnabled }: { required: boolean; onEnabled: () => void }) {
  const [qr, setQr] = useState("");
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);

  const setup = useMutation({ mutationFn: adminMfaSetup });
  useEffect(() => { setup.mutate(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  useEffect(() => {
    if (setup.data) QRCode.toDataURL(setup.data.otpauthUrl, { margin: 1, width: 220 }).then(setQr).catch(() => setQr(""));
  }, [setup.data]);

  const enable = useMutation({
    mutationFn: () => adminMfaEnable(code),
    onSuccess: (res) => { setToken(res.token); setCodes(res.recoveryCodes); },
  });

  return (
    <div className="mx-auto max-w-lg py-6">
      <div className="panel p-6 sm:p-8">
        <ShieldCheck className="h-10 w-10 text-brand-cyan" />
        <h1 className="mt-4 text-2xl font-extrabold">{codes ? "Two-step login is on" : "Set up two-step login"}</h1>

        {codes ? (
          <div className="mt-4"><RecoveryCodes codes={codes} onDone={onEnabled} /></div>
        ) : (
          <>
            <p className="mt-2 text-sm text-slate-400">
              {required ? "The admin console needs a second step at sign-in to protect customer data and payments. " : ""}
              It takes a minute with an authenticator app such as Google Authenticator, Microsoft Authenticator, 1Password or Authy.
            </p>

            <ol className="mt-6 space-y-6 text-sm">
              <li>
                <div className="font-semibold">1. Scan this code with your authenticator app</div>
                <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                  <div className="flex h-[220px] w-[220px] items-center justify-center rounded-xl bg-white">
                    {qr ? <img src={qr} alt="QR code for your authenticator app" className="h-[220px] w-[220px] rounded-xl" /> : <Loader2 className="h-6 w-6 animate-spin text-slate-400" />}
                  </div>
                  {setup.data && (
                    <div className="min-w-0 text-xs text-slate-400">
                      <p>On this phone? <a href={setup.data.otpauthUrl} className="font-semibold text-brand-cyan underline">Open in authenticator app</a></p>
                      <p className="mt-3">Or type this key:</p>
                      <code className="mt-1 block break-all rounded-lg bg-black/40 px-2 py-1.5 font-mono text-slate-200">{setup.data.secret.match(/.{1,4}/g)?.join(" ")}</code>
                    </div>
                  )}
                </div>
                {setup.isError && <p className="mt-2 text-red-300">{(setup.error as Error).message}</p>}
              </li>
              <li>
                <div className="font-semibold">2. Enter the 6-digit code it shows</div>
                <form onSubmit={(e) => { e.preventDefault(); enable.mutate(); }} className="mt-3 flex gap-2">
                  <input className="field flex-1 text-center text-xl tracking-[0.35em]" inputMode="numeric" autoComplete="one-time-code" placeholder="000000"
                    value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} aria-label="6-digit code" />
                  <button disabled={code.length !== 6 || enable.isPending} className="btn-primary px-5 disabled:opacity-60">
                    {enable.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Turn on"}
                  </button>
                </form>
                {enable.isError && <p className="mt-2 text-red-300">{(enable.error as Error).message}</p>}
              </li>
            </ol>
          </>
        )}
      </div>
    </div>
  );
}
