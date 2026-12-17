import { useEffect, useMemo, useState } from "react";
import Tip from "../../components/Tip";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DollarSign, CalendarClock, LifeBuoy, Mail, Send, Save, Undo2, ShieldCheck, Gift, ScanFace } from "lucide-react";
import { adminGetConfig, adminSaveConfig, adminSendTestEmail, PlatformConfig } from "../../lib/api";
import {
  PageHeader, Button, Spinner, Field, inputClass, ErrorBanner, useAdminUi, errMsg, Card, Toggle, Pill,
} from "../../components/admin/ui";

const money = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const SECRETS = ["smtpPass", "stripeSecretKey", "stripeWebhookSecret"] as const;
const SET_FLAGS = ["smtpPassSet", "stripeSecretKeySet", "stripeWebhookSecretSet"];
type Form = Omit<PlatformConfig, "smtpPassSet" | "stripeSecretKeySet" | "stripeWebhookSecretSet"> & { smtpPass: string; stripeSecretKey: string; stripeWebhookSecret: string };
const blankSecrets = { smtpPass: "", stripeSecretKey: "", stripeWebhookSecret: "" };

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

  useEffect(() => { if (data) setForm({ ...data, ...blankSecrets }); }, [data]);

  const dirty = useMemo(() => {
    if (!data || !form) return false;
    return SECRETS.some((k) => form[k] !== "") ||
      (Object.keys(data) as (keyof PlatformConfig)[]).some((k) => !SET_FLAGS.includes(k) && !(SECRETS as readonly string[]).includes(k) && (form as any)[k] !== (data as any)[k]);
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
            <Field label={<>Renter service fee (%) <Tip>Charged to the renter on top of the car's price, shown as a separate line at checkout. Applies to new bookings only.</Tip></>} hint="Added on top of the rental price"><input {...num("renterServiceFeePercent")} min={0} max={50} step="0.5" /></Field>
            <Field label={<>Host platform fee (%) <Tip>Rush's cut of the rental price, taken before the host is paid. Example: at 15%, a $100 trip pays the host $85.</Tip></>} hint="Kept from the host's payout"><input {...num("hostPlatformFeePercent")} min={0} max={50} step="0.5" /></Field>
            <Field label={<>Protection plan ($/day) <Tip>The daily price of the insurance option renters can tick at checkout. Charged per started day of the trip.</Tip></>} hint="When the renter adds protection"><input {...num("insuranceRatePerDay")} min={0} step="1" /></Field>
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

        <Section icon={ShieldCheck} title="Security & trips" description="Admin sign-in protection and damage claim rules.">
          <div className="flex items-center justify-between rounded-xl border border-white/10 p-3">
            <div>
              <div className="text-sm font-semibold">Require two-step login for admins</div>
              <div className="text-xs text-slate-500">Admins must set up an authenticator app before using the console. Strongly recommended.</div>
            </div>
            <Toggle checked={form.requireAdminTwoFactor} onChange={(v) => set("requireAdminTwoFactor", v)} label="Require two-step login for admins" />
          </div>
          <Field label={<>Damage claim window (hours after return) <Tip>After this, hosts can no longer file a damage claim for a trip. Too short and hosts miss damage; too long and renters wait for closure. 24–72 hours is typical.</Tip></>} className="mt-4 max-w-xs" hint="Hosts can file claims until this long after check-out">
            <input {...num("claimWindowHours")} min={1} max={720} />
          </Field>
          <Field label={<>Car sale hold (days) <Tip>When a buyer pays a deposit on a car in Car sales, it's marked On hold for this many days. When the hold ends the car goes back on sale and admins are told, so they can refund or keep the deposit.</Tip></>} className="mt-4 max-w-xs" hint="How long a buyer's deposit keeps a car off the market">
            <input {...num("saleHoldDays")} min={1} max={60} />
          </Field>
        </Section>

        <Section icon={Gift} title="Referrals" description="Customers share an invite link from their profile.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="New customer discount ($)" hint="Off their first trip"><input {...num("referralNewUserDiscount")} min={0} max={500} step="1" /></Field>
            <Field label={<>Reward for the referrer ($) <Tip>Account credit, not cash. It's used automatically on the referrer's next booking.</Tip></>} hint="Added as credit after the friend's first completed trip"><input {...num("referralReferrerCredit")} min={0} max={500} step="1" /></Field>
          </div>
          <p className="mt-3 text-xs text-slate-500">Rush pays for referral discounts and credit; host payouts aren't reduced.</p>
        </Section>

        <Section icon={ScanFace} title="Automatic ID checks (Stripe Identity)" description="Renters scan their driver's license and take a selfie; Stripe confirms it in about a minute.">
          <div className="mb-4">{data?.identityEnabled && data?.stripeSecretKeySet ? <Pill tone="green">On</Pill> : data?.stripeSecretKeySet ? <Pill tone="amber">Keys saved, turned off</Pill> : <Pill tone="slate">Not set up</Pill>}</div>
          <ol className="mb-4 list-decimal space-y-1 pl-5 text-xs text-slate-400">
            <li>In the Stripe dashboard, turn on Identity and copy your secret key (starts with sk_live_ or sk_test_).</li>
            <li>Add a webhook endpoint for <code className="text-slate-200">{typeof window !== "undefined" ? window.location.origin : ""}/api/webhooks/stripe</code> with the events <code className="text-slate-200">identity.verification_session.*</code>, then copy its signing secret (whsec_…).</li>
            <li>Paste both below, turn it on, and save.</li>
          </ol>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Secret key" hint={data?.stripeSecretKeySet ? "Saved. Leave blank to keep it." : undefined}>
              <input type="password" className={inputClass} value={form.stripeSecretKey} onChange={(e) => set("stripeSecretKey", e.target.value)} placeholder={data?.stripeSecretKeySet ? "••••••••" : "sk_live_…"} autoComplete="off" />
            </Field>
            <Field label="Webhook signing secret" hint={data?.stripeWebhookSecretSet ? "Saved. Leave blank to keep it." : undefined}>
              <input type="password" className={inputClass} value={form.stripeWebhookSecret} onChange={(e) => set("stripeWebhookSecret", e.target.value)} placeholder={data?.stripeWebhookSecretSet ? "••••••••" : "whsec_…"} autoComplete="off" />
            </Field>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 p-3">
            <div>
              <div className="text-sm font-semibold">Offer automatic ID checks</div>
              <div className="text-xs text-slate-500">A verified ID lets renters book without waiting for a manual license review.</div>
            </div>
            <Toggle checked={form.identityEnabled} onChange={(v) => set("identityEnabled", v)} label="Offer automatic ID checks" />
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
          <Button icon={Undo2} onClick={() => { setForm({ ...data!, ...blankSecrets }); setSaveError(""); }}>Discard</Button>
          <Button variant="primary" icon={Save} loading={save.isPending} onClick={() => save.mutate()}>Save changes</Button>
        </div>
      )}
    </div>
  );
}
