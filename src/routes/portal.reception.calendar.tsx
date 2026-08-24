import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { useRealtimeTable } from "@/hooks/use-realtime";
import { advanceToken, setCurrentToken, setQueuePaused, setQueueAvgMinutes } from "@/lib/queue.functions";
import { setAppointmentStatus } from "@/lib/appointments.functions";
import { createInvoice } from "@/lib/billing.functions";
import { format, parseISO } from "date-fns";
import { Search, Ticket, ChevronRight, RotateCcw, MessageCircle, Receipt, Radio, Link2, Pause, Play, Timer } from "lucide-react";

import { toast } from "sonner";


export const Route = createFileRoute("/portal/reception/calendar")({
  head: () => ({ meta: [{ title: "Reception — Verdant Dental" }] }),
  component: ReceptionistPortal,
});

type QueueRow = {
  doctor_id: string;
  queue_date: string;
  current_token: number;
  is_paused?: boolean;
  pause_reason?: string | null;
  avg_minutes?: number;
  last_reset_reason?: string | null;
};

function ReceptionistPortal() {
  const guard = usePortalGuard(["receptionist", "admin", "superadmin"]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [items, setItems] = useState<any[]>([]);
  const [queue, setQueue] = useState<Record<string, QueueRow>>({});
  const [q, setQ] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [billFor, setBillFor] = useState<any | null>(null);
  const [billAmount, setBillAmount] = useState("");
  const [billMethod, setBillMethod] = useState("cash");
  const [billNotes, setBillNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const today = format(new Date(), "yyyy-MM-dd");
  const advanceFn = useServerFn(advanceToken);
  const setTokenFn = useServerFn(setCurrentToken);
  const pauseFn = useServerFn(setQueuePaused);
  const avgFn = useServerFn(setQueueAvgMinutes);
  const setStatusFn = useServerFn(setAppointmentStatus);
  const createInvoiceFn = useServerFn(createInvoice);

  const load = useCallback(async () => {
    const { data } = await supabase.from("appointments")
      .select("id, appointment_date, time_slot, status, reason, doctor_id, patient_id, token_number, patients(profiles(full_name, phone)), doctors(name), services(title, price_min, price_max)")
      .gte("appointment_date", today)
      .order("appointment_date").order("time_slot");
    setItems(data ?? []);
  }, [today]);

  const loadQueue = useCallback(async () => {
    const { data } = await supabase.from("clinic_queue")
      .select("doctor_id, queue_date, current_token, is_paused, pause_reason, avg_minutes, last_reset_reason")
      .eq("queue_date", today);
    const map: Record<string, QueueRow> = {};
    ((data as QueueRow[]) ?? []).forEach((r) => { map[r.doctor_id] = r; });
    setQueue(map);
  }, [today]);

  useEffect(() => {
    if (!guard.ok) return;
    load();
    loadQueue();
  }, [guard.ok, load, loadQueue]);

  useRealtimeTable("appointments", () => load(), { enabled: guard.ok });
  useRealtimeTable(
    "clinic_queue",
    (change) => {
      const row = (change.new ?? change.old) as QueueRow | null;
      if (!row || row.queue_date !== today) return;
      setQueue((prev) => ({ ...prev, [row.doctor_id]: { ...prev[row.doctor_id], ...row } }));
    },
    { enabled: guard.ok },
  );


  if (!guard.ok) return null;


  const filtered = items.filter((a) => {
    if (!q) return true;
    const s = q.toLowerCase();
    return (
      a.patients?.profiles?.full_name?.toLowerCase().includes(s) ||
      a.doctors?.name?.toLowerCase().includes(s) ||
      a.services?.title?.toLowerCase().includes(s)
    );
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const setStatus = async (id: string, status: any) => {
    try {
      await setStatusFn({ data: { id, status } });
      toast.success("Appointment updated");
    } catch (e) { toast.error((e as Error).message); }
  };

  // WhatsApp reminder — opens WhatsApp with a prefilled message incl. the token.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const whatsappLink = (a: any) => {
    const phone = (a.patients?.profiles?.phone ?? "").replace(/\D/g, "");
    if (!phone) return null;
    const name = (a.patients?.profiles?.full_name ?? "there").split(" ")[0];
    const text = `Hi ${name}! Reminder from Verdant Dental — your ${a.services?.title ?? "dental"} appointment with ${a.doctors?.name ?? "our team"} is on ${format(parseISO(a.appointment_date), "MMM d")} at ${a.time_slot}.${a.token_number != null ? ` Your token is #${a.token_number}.` : ""} Please arrive 10 minutes early.`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  };

  // Realtime live-queue tracking link — patient sees "now serving" + ETA, no login needed.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const liveQueueUrl = (a: any) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/queue?d=${a.doctor_id}${a.token_number != null ? `&t=${a.token_number}` : ""}`;
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const liveLinkWhatsapp = (a: any) => {
    const phone = (a.patients?.profiles?.phone ?? "").replace(/\D/g, "");
    if (!phone) return null;
    const name = (a.patients?.profiles?.full_name ?? "there").split(" ")[0];
    const text = `Hi ${name}! Track your Verdant Dental queue live${a.token_number != null ? ` — your token is #${a.token_number}` : ""}. See who's being served right now and your estimated time here: ${liveQueueUrl(a)}`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  };

  const copyLiveLink = async (a: unknown) => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await navigator.clipboard.writeText(liveQueueUrl(a as any));
      toast.success("Live queue link copied");
    } catch { toast.error("Could not copy link"); }
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const openBill = (a: any) => {
    setBillFor(a);
    setBillAmount(String(a.services?.price_min ?? ""));
    setBillMethod("cash");
    setBillNotes(a.services?.title ? `${a.services.title} — ${format(parseISO(a.appointment_date), "MMM d")}` : "");
  };

  const saveBill = async (status: "unpaid" | "paid") => {
    if (!billFor) return;
    const amount = Number(billAmount);
    if (!Number.isFinite(amount) || amount < 0) { toast.error("Enter a valid amount"); return; }
    setSaving(true);
    try {
      await createInvoiceFn({
        data: {
          patient_id: billFor.patient_id,
          appointment_id: billFor.id,
          amount,
          status,
          payment_method: status === "paid" ? billMethod : null,
          notes: billNotes || null,
        },
      });
      toast.success(status === "paid" ? "Invoice created & marked paid" : "Invoice created");
      setBillFor(null);
    } catch (e) { toast.error((e as Error).message); }
    setSaving(false);
  };




  const todays = items.filter((a) => a.appointment_date === today);
  const doctorsToday = Array.from(
    new Map(todays.map((a) => [a.doctor_id, a.doctors?.name ?? "Doctor"])).entries(),
  ).map(([id, name]) => ({
    id: id as string,
    name: name as string,
    total: todays.filter((a) => a.doctor_id === id && a.status !== "cancelled").length,
  }));

  const callNext = async (doctorId: string) => {
    try {
      const res = await advanceFn({ data: { doctor_id: doctorId, queue_date: today } });
      toast.success(`Now serving token #${res.current_token}`);
    } catch (e) { toast.error((e as Error).message); }
  };

  const resetQueue = async (doctorId: string) => {
    const reason = window.prompt("Why are you resetting the queue? (patients see this in the audit trail)", "New session started");
    if (reason === null) return;
    try {
      await setTokenFn({ data: { doctor_id: doctorId, queue_date: today, current_token: 0, reason: reason.slice(0, 200) } });
      toast.success("Queue reset");
    } catch (e) { toast.error((e as Error).message); }
  };

  const togglePause = async (doctorId: string, paused: boolean) => {
    let reason: string | undefined;
    if (!paused) {
      const r = window.prompt("Reason for pausing the queue (shown to patients)", "Short break");
      if (r === null) return;
      reason = r.slice(0, 200);
    }
    try {
      await pauseFn({ data: { doctor_id: doctorId, queue_date: today, is_paused: !paused, reason } });
      toast.success(!paused ? "Queue paused" : "Queue resumed");
    } catch (e) { toast.error((e as Error).message); }
  };

  const changeAvg = async (doctorId: string, current: number) => {
    const val = window.prompt("Average minutes per patient (drives patient ETAs)", String(current));
    if (val === null) return;
    const n = Number(val);
    if (!Number.isFinite(n) || n < 3 || n > 120) { toast.error("Enter a number between 3 and 120"); return; }
    try {
      await avgFn({ data: { doctor_id: doctorId, queue_date: today, avg_minutes: Math.round(n) } });
      toast.success(`ETA now based on ${Math.round(n)} min per patient`);
    } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <PortalShell title="Master Calendar">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Today" value={todays.length} />
        <Stat label="Checked in" value={items.filter(a => a.status === "checked_in").length} tint="mint" />
        <Stat label="Pending" value={items.filter(a => a.status === "pending").length} tint="sky" />
      </div>

      {doctorsToday.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
            <Ticket className="h-4 w-4 text-primary" /> Token queue — today
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {doctorsToday.map((d) => {
              const qrow = queue[d.id];
              const serving = qrow?.current_token ?? 0;
              const paused = !!qrow?.is_paused;
              const avg = qrow?.avg_minutes ?? 15;
              return (
              <div key={d.id} className="rounded-3xl soft-card p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="font-display font-semibold">{d.name}</div>
                    <div className="text-sm text-muted-foreground">{d.total} tokens issued today</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-foreground/60">Now serving</div>
                    <div className="font-display text-3xl font-semibold">{serving ? `#${serving}` : "—"}</div>
                  </div>
                </div>
                {paused && (
                  <div className="mt-3 rounded-2xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                    Paused{qrow?.pause_reason ? ` — ${qrow.pause_reason}` : ""}
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button disabled={paused} onClick={() => callNext(d.id)} className="inline-flex items-center gap-1 rounded-2xl clay-teal px-3 py-2 text-xs font-semibold lift lift-hover disabled:opacity-50">
                    Call next <ChevronRight className="h-3 w-3" />
                  </button>
                  <button onClick={() => togglePause(d.id, paused)} className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-xs font-semibold text-foreground/70">
                    {paused ? <><Play className="h-3 w-3" /> Resume</> : <><Pause className="h-3 w-3" /> Pause</>}
                  </button>
                  <button onClick={() => resetQueue(d.id)} className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-xs font-semibold text-foreground/70">
                    <RotateCcw className="h-3 w-3" /> Reset
                  </button>
                  <button onClick={() => changeAvg(d.id, avg)} className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-xs font-semibold text-foreground/70">
                    <Timer className="h-3 w-3" /> {avg} min / patient
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="mt-6 flex items-center gap-2 rounded-2xl clay-sm p-3">
        <Search className="h-4 w-4 text-primary" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search patient, doctor, service…" className="flex-1 bg-transparent outline-none text-sm" />
      </div>


      <div className="mt-6 space-y-3">
        {filtered.length === 0 && <div className="rounded-3xl clay-sm p-10 text-center text-sm text-muted-foreground">No appointments match.</div>}
        {filtered.map((a) => (
          <div key={a.id} className="flex flex-col gap-4 rounded-3xl soft-card p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl clay-teal text-xs font-semibold">
              <div>{format(parseISO(a.appointment_date), "MMM d")}</div>
              <div>{a.time_slot}</div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display font-semibold">{a.patients?.profiles?.full_name ?? "Walk-in"}</span>
                {a.token_number != null && (
                  <span className="inline-flex items-center gap-1 rounded-full clay-sm px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                    <Ticket className="h-3 w-3" /> #{a.token_number}
                  </span>
                )}
              </div>
              <div className="text-sm text-muted-foreground">{a.services?.title} • {a.doctors?.name}</div>
            </div>

            <div className="flex flex-wrap gap-2">
              {whatsappLink(a) && (
                <a href={whatsappLink(a)!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-2xl clay-mint px-3 py-2 text-xs font-semibold">
                  <MessageCircle className="h-3 w-3" /> WhatsApp
                </a>
              )}
              {liveLinkWhatsapp(a) && (
                <a href={liveLinkWhatsapp(a)!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-xs font-semibold text-primary" title="Send realtime queue link">
                  <Radio className="h-3 w-3" /> Live link
                </a>
              )}
              <button onClick={() => copyLiveLink(a)} className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-xs font-semibold text-foreground/70" title="Copy live queue link">
                <Link2 className="h-3 w-3" />
              </button>
              <button onClick={() => openBill(a)} className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-xs font-semibold text-foreground/80">
                <Receipt className="h-3 w-3" /> Bill
              </button>
              <button onClick={() => setStatus(a.id, "checked_in")} className="rounded-2xl clay-sm px-3 py-2 text-xs font-semibold">Check in</button>
              <button onClick={() => setStatus(a.id, "completed")} className="rounded-2xl clay-teal px-3 py-2 text-xs font-semibold">Complete</button>
              <button onClick={() => setStatus(a.id, "cancelled")} className="rounded-2xl clay-sm px-3 py-2 text-xs font-semibold text-rose-700">Cancel</button>
            </div>
          </div>
        ))}
      </div>


      {billFor && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4" onClick={() => setBillFor(null)}>
          <div className="w-full max-w-md rounded-3xl soft-card p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-lg font-semibold">New invoice</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {billFor.patients?.profiles?.full_name ?? "Patient"} • {billFor.services?.title ?? "Visit"}
            </p>
            <label className="mt-4 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Amount</label>
            <input value={billAmount} onChange={(e) => setBillAmount(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-2xl clay-inset px-4 py-3 text-sm outline-none" placeholder="0.00" />
            <label className="mt-4 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Payment method</label>
            <select value={billMethod} onChange={(e) => setBillMethod(e.target.value)} className="mt-1 w-full rounded-2xl clay-inset px-4 py-3 text-sm outline-none">
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="bank">Bank transfer</option>
              <option value="insurance">Insurance</option>
            </select>
            <label className="mt-4 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Notes</label>
            <input value={billNotes} onChange={(e) => setBillNotes(e.target.value)} className="mt-1 w-full rounded-2xl clay-inset px-4 py-3 text-sm outline-none" />
            <div className="mt-5 flex flex-wrap gap-2">
              <button disabled={saving} onClick={() => saveBill("paid")} className="rounded-2xl clay-teal px-4 py-2.5 text-sm font-semibold lift lift-hover">Save &amp; mark paid</button>
              <button disabled={saving} onClick={() => saveBill("unpaid")} className="rounded-2xl clay-sm px-4 py-2.5 text-sm font-semibold">Save as unpaid</button>
              <button onClick={() => setBillFor(null)} className="ml-auto rounded-2xl px-4 py-2.5 text-sm font-semibold text-muted-foreground">Cancel</button>
            </div>
          </div>
        </div>
      )}

    </PortalShell>
  );
}



function Stat({ label, value, tint = "teal" }: { label: string; value: number; tint?: "teal"|"mint"|"sky" }) {
  const cls = tint === "mint" ? "clay-mint" : tint === "sky" ? "clay" : "clay-teal";
  return <div className={`rounded-3xl p-6 ${cls}`}><div className="text-xs uppercase tracking-wider text-foreground/60 font-semibold">{label}</div><div className="mt-2 font-display text-4xl font-semibold">{value}</div></div>;
}
