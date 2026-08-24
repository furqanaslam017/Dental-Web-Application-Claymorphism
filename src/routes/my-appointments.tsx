import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useRealtimeTable } from "@/hooks/use-realtime";
import { cancelAppointment, rescheduleAppointment } from "@/lib/appointments.functions";
import { getDeliveryStatus, sendTestAlert, type ChannelResult } from "@/lib/notifications.functions";
import { googleCalendarUrl, downloadIcs, type CalendarEvent } from "@/lib/calendar";
import { useServerFn } from "@tanstack/react-start";
import { Calendar, Clock, User, XCircle, Plus, Loader2, Ticket, Radio, MessageCircle, Receipt, CalendarClock, Bell, Mail, Smartphone, History, X, CalendarPlus, Download, CheckCircle2, AlertTriangle, Send } from "lucide-react";
import { patientsAhead, etaLabel } from "@/lib/queue-eta";
import { clinic, timeSlots } from "@/lib/site-data";
import { format, isBefore, parseISO } from "date-fns";
import { toast } from "sonner";


export const Route = createFileRoute("/my-appointments")({
  head: () => ({
    meta: [
      { title: "My Appointments — Verdant Dental" },
      { name: "description", content: "View, reschedule and cancel your upcoming dental visits at Verdant Dental." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MyAppointmentsPage,
});

type Appointment = {
  id: string;
  appointment_date: string;
  time_slot: string;
  status: string;
  reason: string | null;
  service_id: string | null;
  doctor_id: string;
  token_number: number | null;
  services: { title: string } | null;
  doctors: { name: string; specialization: string } | null;
};

/** Maps an appointment to a calendar event for iCal / Google Calendar export. */
function apptEvent(a: Appointment): CalendarEvent {
  return {
    uid: a.id,
    title: `${a.services?.title ?? "Dental consultation"} — Verdant Dental`,
    description: `${a.doctors?.name ? `With ${a.doctors.name}. ` : ""}${a.token_number != null ? `Token #${a.token_number}. ` : ""}Live queue: ${typeof window !== "undefined" ? window.location.origin : ""}/queue`,
    location: clinic.address,
    date: a.appointment_date,
    time: a.time_slot,
    durationMinutes: 30,
  };
}

type QueueRow = { doctor_id: string; queue_date: string; current_token: number };


type Prefs = { notify_inapp: boolean; notify_email: boolean; notify_sms: boolean };

type NotificationRow = {
  id: string;
  title: string;
  message: string | null;
  type: string;
  created_at: string;
};

function MyAppointmentsPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const cancelFn = useServerFn(cancelAppointment);
  const rescheduleFn = useServerFn(rescheduleAppointment);
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null);

  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/portal/login", search: { redirect: "/my-appointments" }, replace: true });
  }, [authLoading, user, navigate]);

  const [queue, setQueue] = useState<Record<string, number>>({});
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [invoices, setInvoices] = useState<any[]>([]);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [history, setHistory] = useState<NotificationRow[]>([]);
  const [delivery, setDelivery] = useState<Awaited<ReturnType<typeof getDeliveryStatus>> | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResults, setTestResults] = useState<ChannelResult[]>([]);
  const deliveryFn = useServerFn(getDeliveryStatus);
  const testFn = useServerFn(sendTestAlert);
  const [, setTick] = useState(0);
  const today = format(new Date(), "yyyy-MM-dd");


  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("appointments")
      .select("id, appointment_date, time_slot, status, reason, service_id, doctor_id, token_number, services(title), doctors(name, specialization)")
      .order("appointment_date", { ascending: false })
      .order("time_slot", { ascending: true });
    setItems((data as unknown as Appointment[]) ?? []);
    setLoading(false);
  }, []);

  const loadQueue = useCallback(async () => {
    const { data } = await supabase
      .from("clinic_queue")
      .select("doctor_id, queue_date, current_token")
      .eq("queue_date", today);
    const map: Record<string, number> = {};
    ((data as QueueRow[]) ?? []).forEach((q) => { map[q.doctor_id] = q.current_token; });
    setQueue(map);
  }, [today]);

  const loadInvoices = useCallback(async () => {
    const { data } = await supabase
      .from("invoices")
      .select("id, amount, status, payment_method, notes, created_at")
      .order("created_at", { ascending: false });
    setInvoices(data ?? []);
  }, []);

  const loadPrefs = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("profiles")
      .select("notify_inapp, notify_email, notify_sms")
      .eq("id", user.id)
      .maybeSingle();
    if (data) setPrefs(data as Prefs);
  }, [user]);

  const loadHistory = useCallback(async () => {
    const { data } = await supabase
      .from("notifications")
      .select("id, title, message, type, created_at")
      .order("created_at", { ascending: false })
      .limit(40);
    setHistory((data as unknown as NotificationRow[]) ?? []);
  }, []);

  const loadDelivery = useCallback(async () => {
    try {
      setDelivery(await deliveryFn({}));
    } catch {
      setDelivery(null);
    }
  }, [deliveryFn]);

  useEffect(() => {
    if (user) { load(); loadQueue(); loadInvoices(); loadPrefs(); loadHistory(); loadDelivery(); }
  }, [user, load, loadQueue, loadInvoices, loadPrefs, loadHistory, loadDelivery]);


  // Refresh the ETA clock every minute.
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  // Live updates — appointment changes made by clinic staff appear instantly.
  useRealtimeTable("appointments", () => load(), { enabled: !!user });
  useRealtimeTable("invoices", () => loadInvoices(), { enabled: !!user });
  useRealtimeTable("notifications", () => loadHistory(), { enabled: !!user });

  // Live token queue — "now serving" ticks up in realtime.
  useRealtimeTable(
    "clinic_queue",
    (change) => {
      const row = (change.new ?? change.old) as QueueRow | null;
      if (!row || row.queue_date !== today) return;
      setQueue((prev) => ({ ...prev, [row.doctor_id]: row.current_token ?? 0 }));
    },
    { enabled: !!user },
  );

  if (authLoading || !user) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const now = new Date();
  const upcoming = items.filter((a) => !isBefore(parseISO(`${a.appointment_date}T${a.time_slot}`), now) && a.status !== "cancelled");
  const past = items.filter((a) => isBefore(parseISO(`${a.appointment_date}T${a.time_slot}`), now) || a.status === "cancelled");
  const todays = items.filter((a) => a.appointment_date === today && a.status !== "cancelled" && a.status !== "completed");

  const doCancel = async (id: string) => {
    try {
      await cancelFn({ data: { id } });
      toast.success("Appointment cancelled");
      load();
    } catch (e) { toast.error((e as Error).message); }
  };

  const doReschedule = async (id: string, date: string, slot: string) => {
    try {
      const res = await rescheduleFn({ data: { id, appointment_date: date, time_slot: slot } });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const token = (res as any)?.token_number;
      toast.success(token ? `Rescheduled — your new token is #${token}` : "Appointment rescheduled");
      setRescheduling(null);
      load();
      loadQueue();
    } catch (e) { toast.error((e as Error).message); }
  };

  const savePref = async (key: keyof Prefs, value: boolean) => {
    if (!prefs) return;
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    const { error } = await supabase
      .from("profiles")
      .update({ notify_inapp: next.notify_inapp, notify_email: next.notify_email, notify_sms: next.notify_sms })
      .eq("id", user.id);
    if (error) {
      setPrefs(prefs);
      toast.error("Couldn't save that preference");
    } else {
      toast.success("Alert preferences updated");
    }
  };

  const runTest = async () => {
    setTesting(true);
    try {
      const res = await testFn({});
      setTestResults(res.results);
      const sent = res.results.filter((r) => r.status === "sent").length;
      const failed = res.results.filter((r) => r.status === "failed").length;
      if (failed > 0) toast.warning(`${sent} channel(s) delivered, ${failed} couldn't send`);
      else toast.success(`Test alert sent on ${sent} channel${sent === 1 ? "" : "s"}`);
      loadHistory();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setTesting(false);
    }
  };



  const name = profile?.full_name?.split(" ")[0] || "there";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
      <div className="mb-8">
        <div className="text-xs font-semibold uppercase tracking-widest text-primary/80">Your care</div>
        <h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Hi {name}, here are your visits</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">Keep track of your upcoming appointments, view your history, and book new visits — all in one place.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Upcoming" value={upcoming.length} tint="teal" />
        <Stat label="Total visits" value={items.length} tint="mint" />
        <Link to="/book" className="flex items-center gap-3 rounded-3xl clay-teal p-6 lift lift-hover">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/60"><Plus className="h-5 w-5" /></span>
          <div>
            <div className="font-display text-lg font-semibold">Book a new visit</div>
            <div className="text-sm text-foreground/70">Four quick steps</div>
          </div>
        </Link>
      </div>

      {todays.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
            Live queue today
            <span className="inline-flex items-center gap-1 rounded-full bg-mint/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
              <Radio className="h-3 w-3 animate-pulse" /> Live
            </span>
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {todays.map((a) => {
              const serving = queue[a.doctor_id] ?? 0;
              const ahead = patientsAhead(a.token_number, serving);
              const isYourTurn = a.token_number != null && serving === a.token_number;

              return (
                <div key={a.id} className={`rounded-3xl p-6 ${isYourTurn ? "clay-teal" : "clay-mint"}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Your token</div>
                      <div className="font-display text-4xl font-semibold">#{a.token_number ?? "—"}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Now serving</div>
                      <div className="font-display text-4xl font-semibold">{serving > 0 ? `#${serving}` : "—"}</div>
                    </div>
                  </div>
                  <div className="mt-4 text-sm text-foreground/70">
                    {isYourTurn
                      ? "It's your turn — please head to the treatment room."
                      : ahead != null
                        ? `${ahead} ${ahead === 1 ? "patient" : "patients"} ahead of you • estimated ${etaLabel(ahead)} • ${a.doctors?.name}`
                        : `Waiting to start • ${a.doctors?.name}`}
                  </div>
                  <a
                    href={`/queue?d=${a.doctor_id}${a.token_number != null ? `&t=${a.token_number}` : ""}`}
                    className="mt-4 inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-xs font-semibold"
                  >
                    <Radio className="h-3 w-3" /> Open live tracker
                  </a>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
          <Bell className="h-4 w-4 text-primary" /> Token &amp; appointment alerts
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <PrefSwitch
            icon={Bell}
            label="In-app alerts"
            hint="Call-next and ETA updates inside the portal"
            checked={prefs?.notify_inapp ?? true}
            disabled={!prefs}
            onChange={(v) => savePref("notify_inapp", v)}
          />
          <PrefSwitch
            icon={Mail}
            label="Email alerts"
            hint="Confirmations and reminders by email"
            checked={prefs?.notify_email ?? false}
            disabled={!prefs}
            onChange={(v) => savePref("notify_email", v)}
          />
          <PrefSwitch
            icon={Smartphone}
            label="SMS alerts"
            hint="Text message when your token is called"
            checked={prefs?.notify_sms ?? false}
            disabled={!prefs}
            onChange={(v) => savePref("notify_sms", v)}
          />
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <VerifyCard
            icon={Mail}
            label="Email delivery"
            value={delivery?.email ?? "No email on file"}
            ok={Boolean(delivery?.emailVerified && delivery?.email)}
            okText="Verified — emails will reach you"
            badText={delivery?.email ? "Not verified yet — confirm the link we emailed you" : "Add an email to your profile"}
          />
          <VerifyCard
            icon={Smartphone}
            label="SMS delivery"
            value={delivery?.phone ?? "No mobile number on file"}
            ok={Boolean(delivery?.phone && delivery?.smsConfigured)}
            okText={delivery?.phoneVerified ? "Verified — texts will reach you" : "Number on file — texts will be sent here"}
            badText={delivery?.phone ? "Texting isn't switched on at the clinic yet" : "Add a mobile number to your profile"}
          />
        </div>

        <div className="mt-3 rounded-3xl clay-sm p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="min-w-0 flex-1">
              <div className="font-display font-semibold">Test your alerts</div>
              <div className="text-xs text-foreground/60">Sends a real message on every channel you&apos;ve switched on.</div>
            </div>
            <button
              onClick={runTest}
              disabled={testing}
              className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground lift lift-hover disabled:opacity-60"
            >
              {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send test alert
            </button>
          </div>
          {testResults.length > 0 && (
            <ul className="mt-4 space-y-2">
              {testResults.map((r) => (
                <li key={r.channel} className="flex flex-wrap items-center gap-2 rounded-2xl bg-white/60 px-3 py-2 text-sm">
                  <span className="w-16 font-semibold uppercase text-[11px] tracking-wider text-foreground/60">{r.channel}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${r.status === "sent" ? "bg-mint/50 text-emerald-800" : r.status === "skipped" ? "bg-secondary text-foreground/70" : "bg-rose-100 text-rose-700"}`}>{r.status}</span>
                  <span className="text-foreground/70">{r.detail}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>


      {upcoming.length > 0 && (
        <div className="mt-10 flex flex-col gap-3 rounded-3xl clay-sm p-5 sm:flex-row sm:flex-wrap sm:items-center">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/60 text-primary"><CalendarPlus className="h-4 w-4" /></span>
          <div className="min-w-0 flex-1">
            <div className="font-display font-semibold">Add your visits to your calendar</div>
            <div className="text-xs text-foreground/60">Downloads all {upcoming.length} upcoming visit{upcoming.length === 1 ? "" : "s"} with a reminder one day before.</div>
          </div>
          <button
            onClick={() => downloadIcs("verdant-appointments.ics", upcoming.map(apptEvent))}
            className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground lift lift-hover"
          >
            <Download className="h-4 w-4" /> Download .ics
          </button>
        </div>
      )}

      <Section title="Upcoming" empty="You don't have any upcoming visits yet.">

        {loading ? <Skeleton /> : upcoming.map((a) => (
          <ApptRow key={a.id} a={a} onCancel={() => doCancel(a.id)} onReschedule={() => setRescheduling(a)} allowCancel />
        ))}
      </Section>

      <Section title="History" empty="No past visits yet.">
        {past.map((a) => <ApptRow key={a.id} a={a} />)}
      </Section>

      <section className="mt-12">
        <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
          <History className="h-4 w-4 text-primary" /> Token &amp; ETA update history
        </h2>
        <div className="space-y-2">
          {history.length === 0 && (
            <div className="rounded-3xl clay-sm p-6 text-sm text-muted-foreground">No queue updates yet — you&apos;ll see every call-next and wait-time change here.</div>
          )}
          {history.map((n) => (
            <div key={n.id} className="flex flex-col gap-2 rounded-2xl soft-card px-4 py-3 text-sm sm:flex-row sm:flex-wrap sm:items-center">
              <span className={`w-fit rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${n.type === "queue" ? "bg-teal/30 text-teal-800" : "clay-sm text-foreground/70"}`}>{n.type}</span>
              <span className="font-display font-semibold">{n.title}</span>
              <span className="min-w-0 flex-1 text-foreground/70">{n.message}</span>
              <span className="text-xs text-muted-foreground sm:ml-auto">{format(new Date(n.created_at), "MMM d, HH:mm")}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12">
        <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
          <Receipt className="h-4 w-4 text-primary" /> Bills &amp; invoices
        </h2>
        <div className="space-y-2">
          {invoices.length === 0 && (
            <div className="rounded-3xl clay-sm p-6 text-sm text-muted-foreground">No invoices yet.</div>
          )}
          {invoices.map((inv) => (
            <div key={inv.id} className="flex flex-col gap-2 rounded-2xl soft-card px-4 py-3 text-sm sm:flex-row sm:flex-wrap sm:items-center">
              <span className="font-display font-semibold">Rs {Number(inv.amount ?? 0).toFixed(2)}</span>
              <span className={`w-fit rounded-full px-3 py-1 text-[11px] font-semibold ${inv.status === "paid" ? "clay-mint" : "clay-sm text-foreground/70"}`}>{inv.status}</span>
              <span className="min-w-0 flex-1 text-foreground/70">{inv.notes ?? "Treatment"}</span>
              <span className="text-xs text-muted-foreground sm:ml-auto">{format(new Date(inv.created_at), "MMM d, yyyy")}</span>
            </div>
          ))}
        </div>
      </section>

      {rescheduling && (
        <RescheduleDialog
          appt={rescheduling}
          onClose={() => setRescheduling(null)}
          onSubmit={(date, slot) => doReschedule(rescheduling.id, date, slot)}
        />
      )}
    </div>
  );
}

function VerifyCard({
  icon: Icon, label, value, ok, okText, badText,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string; value: string; ok: boolean; okText: string; badText: string;
}) {
  return (
    <div className={`flex items-start gap-3 rounded-3xl p-5 ${ok ? "clay-mint" : "clay-sm"}`}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/60 text-primary"><Icon className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="font-display font-semibold">{label}</span>
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${ok ? "bg-white/70 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
            {ok ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />} {ok ? "Verified" : "Action needed"}
          </span>
        </div>
        <div className="mt-1 truncate text-sm text-foreground/70">{value}</div>
        <div className="mt-0.5 text-xs text-foreground/60">{ok ? okText : badText}</div>
      </div>
    </div>
  );
}

function PrefSwitch({

  icon: Icon, label, hint, checked, disabled, onChange,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string; hint: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`flex items-center gap-3 rounded-3xl p-5 text-left transition disabled:opacity-60 ${checked ? "clay-mint" : "clay-sm"}`}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/60 text-primary"><Icon className="h-4 w-4" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-display font-semibold">{label}</span>
        <span className="block text-xs text-foreground/60">{hint}</span>
      </span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-primary" : "bg-foreground/20"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[1.375rem]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

function RescheduleDialog({
  appt, onClose, onSubmit,
}: { appt: Appointment; onClose: () => void; onSubmit: (date: string, slot: string) => void }) {
  const [date, setDate] = useState(appt.appointment_date);
  const [slot, setSlot] = useState(appt.time_slot);
  const [busy, setBusy] = useState(false);
  const minDate = format(new Date(), "yyyy-MM-dd");

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-background p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-xl font-semibold">Reschedule your visit</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {appt.services?.title ?? "Consultation"} with {appt.doctors?.name}. You&apos;ll get a fresh token and live queue position.
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full clay-sm"><X className="h-4 w-4" /></button>
        </div>

        <label className="mt-5 block text-xs font-semibold uppercase tracking-wider text-foreground/60">New date</label>
        <input
          type="date"
          value={date}
          min={minDate}
          onChange={(e) => setDate(e.target.value)}
          className="mt-2 w-full rounded-2xl clay-sm bg-transparent px-4 py-3 text-sm font-semibold outline-none"
        />

        <div className="mt-5 text-xs font-semibold uppercase tracking-wider text-foreground/60">New time</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {timeSlots.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSlot(s)}
              className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${slot === s ? "bg-primary text-primary-foreground" : "clay-sm text-foreground/70"}`}
            >
              {s}
            </button>
          ))}
        </div>

        <button
          disabled={busy}
          onClick={() => { setBusy(true); onSubmit(date, slot); setBusy(false); }}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground lift lift-hover disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarClock className="h-4 w-4" />} Confirm new slot
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value, tint }: { label: string; value: number; tint: "teal" | "mint" }) {
  return (
    <div className={`rounded-3xl p-6 ${tint === "teal" ? "clay" : "clay-mint"}`}>
      <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">{label}</div>
      <div className="mt-2 font-display text-4xl font-semibold">{value}</div>
    </div>
  );
}
function Section({ title, children, empty }: { title: string; children: React.ReactNode; empty: string }) {
  const arr = Array.isArray(children) ? children : [children];
  const hasKids = arr.some(Boolean) && arr.length > 0;
  return (
    <section className="mt-10">
      <h2 className="mb-3 font-display text-lg font-semibold">{title}</h2>
      <div className="space-y-3">
        {hasKids ? children : <div className="rounded-3xl clay-sm p-6 text-sm text-muted-foreground">{empty}</div>}
      </div>
    </section>
  );
}
function ApptRow({ a, onCancel, onReschedule, allowCancel }: { a: Appointment; onCancel?: () => void; onReschedule?: () => void; allowCancel?: boolean }) {
  return (
    <div className="flex flex-col gap-4 rounded-3xl soft-card p-4 sm:flex-row sm:flex-wrap sm:items-center sm:p-5">
      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl clay-sm text-primary"><Calendar className="h-5 w-5" /></div>
      <div className="min-w-0 flex-1">
        <div className="font-display font-semibold">{a.services?.title ?? "Consultation"}</div>
        <div className="text-sm text-muted-foreground flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {format(parseISO(a.appointment_date), "MMM d, yyyy")} • {a.time_slot}</span>
        </div>
      </div>
      <div className="text-sm">
        <div className="inline-flex items-center gap-1 text-foreground/70"><User className="h-3 w-3" /> {a.doctors?.name}</div>
      </div>
      {a.token_number != null && (
        <span className="inline-flex items-center gap-1 rounded-full clay-sm px-3 py-1 text-xs font-semibold text-primary">
          <Ticket className="h-3 w-3" /> Token #{a.token_number}
        </span>
      )}
      <StatusPill status={a.status} />

      {a.status !== "cancelled" && (
        <>
          <a
            href={googleCalendarUrl(apptEvent(a))}
            target="_blank"
            rel="noreferrer"
            title="Add to Google Calendar"
            className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-sm font-semibold text-primary lift lift-hover"
          >
            <CalendarPlus className="h-4 w-4" /> Google
          </a>
          <button
            onClick={() => downloadIcs(`verdant-appointment-${a.appointment_date}.ics`, [apptEvent(a)])}
            title="Download .ics for Apple/Outlook Calendar"
            className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-sm font-semibold text-foreground/70 lift lift-hover"
          >
            <Download className="h-4 w-4" /> .ics
          </button>
        </>
      )}


      {allowCancel && a.status !== "cancelled" && (
        <a
          href={`https://wa.me/${clinic.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Hi Verdant Dental, about my ${a.services?.title ?? "appointment"} on ${a.appointment_date} at ${a.time_slot}${a.token_number != null ? ` (token #${a.token_number})` : ""}.`)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-2xl clay-mint px-3 py-2 text-sm font-semibold lift lift-hover"
        >
          <MessageCircle className="h-4 w-4" /> WhatsApp
        </a>
      )}
      {allowCancel && onReschedule && a.status !== "cancelled" && (
        <button onClick={onReschedule} className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-sm font-semibold text-primary lift lift-hover">
          <CalendarClock className="h-4 w-4" /> Reschedule
        </button>
      )}
      {allowCancel && a.status !== "cancelled" && (
        <button onClick={onCancel} className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-sm font-semibold text-foreground/70 lift lift-hover">
          <XCircle className="h-4 w-4" /> Cancel
        </button>
      )}
    </div>
  );
}
function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    confirmed: "bg-mint/40 text-emerald-800",
    pending: "bg-amber-100 text-amber-800",
    completed: "bg-sky/30 text-sky-800",
    cancelled: "bg-rose-100 text-rose-700",
    no_show: "bg-rose-100 text-rose-700",
    checked_in: "bg-teal/30 text-teal-800",
    in_progress: "bg-teal/30 text-teal-800",
  };
  return <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${map[status] ?? "bg-secondary text-foreground/70"}`}>{status.replace("_", " ")}</span>;
}
function Skeleton() { return <div className="h-20 rounded-3xl clay-sm animate-pulse" />; }
