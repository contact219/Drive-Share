import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DollarSign, CalendarClock, LifeBuoy, Mail, Send, Save, Undo2 } from "lucide-react";
import { adminGetConfig, adminSaveConfig, adminSendTestEmail, PlatformConfig } from "../../lib/api";
import {
  PageHeader, Button, Spinner, Field, inputClass, ErrorBanner, useAdminUi, errMsg, Card, Toggle, Pill,
} from "../../components/admin/ui";

const money = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type Form = Omit<PlatformConfig, "smtpPassSet"> & { smtpPass: string };

function Section({ icon: Icon, title, description, children }: { icon: React.ComponentType<{ className?: string }>; title: string; description: string; children: React.ReactNode }) {
  return (
    <Card className="p-6">
      <div className="mb-5 flex items-start gap-3">
        <div className="rounded-xl bg-brand-cyan/10 p-2 text-brand-cyan"><Icon className="h-5 w-5" /></div>
        <div><h2 className="font-bold text-white">{title}</h2><p className="text-sm text-slate-400">{description}</p></div>
      </div>
      {children}
    </Card>
  );
}

export default function AdminConfigPage() {
  const qc = useQueryClient();
  const { toast } = useAdminUi();
  const { data, isLoading, error } = useQuery({ queryKey: ["admin-config"], queryFn: adminGetConfig });
  const [form, setForm] = useState<Form | null>(null);
  const [saveError, setSaveError] = useState("");

  useEffect(() => { if (data) setForm({ ...data, smtpPass: "" }); }, [data]);

  const dirty = useMemo(() => {
    if (!data || !form) return false;
    return form.smtpPass !== "" || (Object.keys(data) as (keyof PlatformConfig)[]).some((k) => k !== "smtpPassSet" && (form as any)[k] !== (data as any)[k]);
  }, [data, form]);

  const save = useMutation({
    mutationFn: () => adminSaveConfig(form!),
    onSuccess: (saved) => { qc.setQueryData(["admin-config"], saved); qc.invalidateQueries({ queryKey: ["admin-overview"] }); setSaveError(""); toast("Settings saved"); },
    onError: (e) => setSaveError(errMsg(e)),
  });
  const testEmail = useMutation({
    mutationFn: adminSendTestEmail,
    onSuccess: (r) => toast(`Test email sent to ${r.sentTo}`),
    onError: (e) => toast(errMsg(e), "error"),
  });

  if (error) return <ErrorBanner error={error} />;
  if (isLoading || !form) return <Spinner />;

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const num = (k: keyof Form) => ({
    type: "number", className: inputClass, value: String(form[k] ?? ""),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k, (e.target.value === "" ? "" : Number(e.target.value)) as any),
  });

  // Example: what a renter pays and a host earns on a 2-day, $60/day trip with protection.
  const base = 120;
  const exampleFee = base * (Number(form.renterServiceFeePercent) || 0) / 100;
  const exampleIns = 2 * (Number(form.insuranceRatePerDay) || 0);
  const hostCut = base * (Number(form.hostPlatformFeePercent) || 0) / 100;

  return (
    <div className="pb-24">
      <PageHeader title="Configuration" subtitle="Pricing, booking rules and system email. Changes apply immediately and are recorded in the audit log." />

      <div className="mt-6 space-y-5">
        <Section icon={DollarSign} title="Pricing & fees" description="Used for every new quote and checkout.">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Renter service fee (%)" hint="Added on top of the rental price"><input {...num("renterServiceFeePercent")} min={0} max={50} step="0.5" /></Field>
            <Field label="Host platform fee (%)" hint="Kept from the host's payout"><input {...num("hostPlatformFeePercent")} min={0} max={50} step="0.5" /></Field>
            <Field label="Protection plan ($/day)" hint="When the renter adds protection"><input {...num("insuranceRatePerDay")} min={0} step="1" /></Field>
          </div>
          <div className="mt-4 rounded-xl bg-white/[0.03] p-4 text-sm text-slate-300">
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Example: 2 days at $60/day with protection</div>
            Renter pays <b className="text-white">{money(base + exampleFee + exampleIns)}</b> ({money(base)} rental + {money(exampleFee)} fee + {money(exampleIns)} protection) · Host earns <b className="text-white">{money(base - hostCut)}</b> · Rush keeps <b className="text-brand-cyan">{money(exampleFee + hostCut)}</b> plus protection
          </div>
        </Section>

        <Section icon={CalendarClock} title="Booking rules" description="Limits checked when renters request a quote.">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Minimum booking (hours)"><input {...num("minBookingHours")} min={1} max={72} /></Field>
            <Field label="Maximum booking (days)"><input {...num("maxBookingDays")} min={1} max={365} /></Field>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 p-3">
            <div>
              <div className="text-sm font-semibold">Require approved documents to book</div>
              <div className="text-xs text-slate-500">Renters need an approved, unexpired driver's license before they can book.</div>
            </div>
            <Toggle checked={form.requireDocumentsToBook} onChange={(v) => set("requireDocumentsToBook", v)} label="Require approved documents to book" />
          </div>
        </Section>

        <Section icon={LifeBuoy} title="Support" description="Where customer replies and support notifications go.">
          <Field label="Support email" className="max-w-md"><input type="email" className={inputClass} value={form.supportEmail} onChange={(e) => set("supportEmail", e.target.value)} placeholder="support@rush-enterprise.com" /></Field>
        </Section>

        <Section icon={Mail} title="Email delivery (SMTP)" description="Booking confirmations, verification results and password resets are sent with these settings.">
          <div className="mb-4">{form.smtpHost && data?.smtpPassSet ? <Pill tone="green">Configured</Pill> : <Pill tone="amber">Not configured — emails are only logged on the server</Pill>}</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="SMTP host"><input className={inputClass} value={form.smtpHost} onChange={(e) => set("smtpHost", e.target.value)} placeholder="smtp.sendgrid.net" /></Field>
            <Field label="Port" hint="587 (STARTTLS) or 465 (SSL)"><input {...num("smtpPort")} /></Field>
            <Field label="Username"><input className={inputClass} value={form.smtpUser} onChange={(e) => set("smtpUser", e.target.value)} autoComplete="off" /></Field>
            <Field label="Password" hint={data?.smtpPassSet ? "Saved. Leave blank to keep it." : undefined}>
              <input type="password" className={inputClass} value={form.smtpPass} onChange={(e) => set("smtpPass", e.target.value)} placeholder={data?.smtpPassSet ? "••••••••" : ""} autoComplete="new-password" />
            </Field>
            <Field label="From address"><input className={inputClass} value={form.smtpFrom} onChange={(e) => set("smtpFrom", e.target.value)} placeholder="Rush <no-reply@rush-enterprise.com>" /></Field>
          </div>
          <div className="mt-4">
            <Button icon={Send} onClick={() => testEmail.mutate()} loading={testEmail.isPending} disabled={dirty} title={dirty ? "Save your changes first" : undefined}>Send test email to me</Button>
          </div>
        </Section>
      </div>

      {(dirty || saveError) && (
        <div className="fixed bottom-4 left-1/2 z-40 flex w-[min(640px,calc(100%-2rem))] -translate-x-1/2 items-center gap-3 rounded-2xl border border-white/15 bg-[#111827]/95 px-4 py-3 shadow-2xl backdrop-blur lg:left-[calc(50%+7rem)]">
          <div className="flex-1 text-sm">{saveError ? <ErrorBanner error={saveError} /> : <span className="text-slate-300">You have unsaved changes</span>}</div>
          <Button icon={Undo2} onClick={() => { setForm({ ...data!, smtpPass: "" }); setSaveError(""); }}>Discard</Button>
          <Button variant="primary" icon={Save} loading={save.isPending} onClick={() => save.mutate()}>Save changes</Button>
        </div>
      )}
    </div>
  );
}
