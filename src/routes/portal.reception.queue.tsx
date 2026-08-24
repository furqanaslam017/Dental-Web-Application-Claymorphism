import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { useRealtimeTable } from "@/hooks/use-realtime";
import { advanceToken, setCurrentToken, setQueuePaused, setQueueAvgMinutes } from "@/lib/queue.functions";
import { setAppointmentStatus } from "@/lib/appointments.functions";
import { createWalkinToken } from "@/lib/walkin.functions";
import { etaLabel, patientsAhead } from "@/lib/queue-eta";
import { format } from "date-fns";
import { Ticket, ChevronRight, RotateCcw, Pause, Play, Timer, Monitor, Plus, X, Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/reception/queue")({
  head: () => ({
    meta: [
      { title: "Today's Queue — Verdant Dental Reception" },
      { name: "description", content: "Live token queue: call next, pause, reset and track waiting patients." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: QueuePage,
});

type QueueRow = {
  doctor_id: string; queue_date: string; current_token: number;
  is_paused?: boolean; pause_reason?: string | null; avg_minutes?: number;
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Appt = any;

/* ---------- Custom Modal Popup ---------- */
type ModalConfig = {
  title: string;
  label: string;
  placeholder?: string;
  defaultValue: string;
  confirmLabel: string;
  type?: "text" | "number";
  min?: number;
  max?: number;
  resolve: (val: string | null) => void;
};

function PromptModal({ config }: { config: ModalConfig }) {
  const [val, setVal] = useState(config.defaultValue);
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-foreground/30 p-4 backdrop-blur-sm" onClick={() => config.resolve(null)}>
      <div className="w-full max-w-sm rounded-3xl bg-background p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display text-lg font-semibold">{config.title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{config.label}</p>
        <input
          autoFocus
          type={config.type ?? "text"}
          value={val}
          min={config.min}
          max={config.max}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") config.resolve(val); if (e.key === "Escape") config.resolve(null); }}
          placeholder={config.placeholder}
          className="mt-4 w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none"
        />
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={() => config.resolve(null)} className="rounded-2xl clay-sm px-4 py-2 text-sm font-semibold text-foreground/70">Cancel</button>
          <button onClick={() => config.resolve(val)} className="rounded-2xl clay-teal px-4 py-2 text-sm font-semibold lift lift-hover">{config.confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

function QueuePage() {
  const guard = usePortalGuard(["receptionist", "admin", "superadmin"]);
  const today = format(new Date(), "yyyy-MM-dd");
  const [items, setItems] = useState<Appt[]>([]);
  const [queue, setQueue] = useState<Record<string, QueueRow>>({});
  const [services, setServices] = useState<{ id: string; title: string }[]>([]);
  const [allDoctors, setAllDoctors] = useState<{ id: string; name: string }[]>([]);
  const [showWalkin, setShowWalkin] = useState<string | null>(null);
  const [walkinForm, setWalkinForm] = useState({ walkin_name: "", walkin_phone: "", service_id: "", reason: "", doctor_id: "" });
  const [savingWalkin, setSavingWalkin] = useState(false);
  const [modal, setModal] = useState<ModalConfig | null>(null);
  const advanceFn = useServerFn(advanceToken);
  const setTokenFn = useServerFn(setCurrentToken);
  const pauseFn = useServerFn(setQueuePaused);
  const avgFn = useServerFn(setQueueAvgMinutes);
  const statusFn = useServerFn(setAppointmentStatus);
  const walkinFn = useServerFn(createWalkinToken);

  const customPrompt = (opts: Omit<ModalConfig, "resolve">): Promise<string | null> => {
    return new Promise((resolve) => {
      setModal({ ...opts, resolve: (v) => { setModal(null); resolve(v); } });
    });
  };

  const load = useCallback(async () => {
    const [a, q, sv, dr] = await Promise.all([
      supabase
        .from("appointments")
        .select("id, time_slot, status, token_number, doctor_id, walkin_name, walkin_phone, reason, patients(profiles(full_name, phone)), doctors(name), services(title)")
        .eq("appointment_date", today)
        .order("token_number"),
      supabase.from("clinic_queue").select("doctor_id, queue_date, current_token, is_paused, pause_reason, avg_minutes").eq("queue_date", today),
      supabase.from("services").select("id, title").eq("is_active", true).limit(50),
      supabase.from("doctors").select("id, name").eq("is_active", true).order("name"),
    ]);
    if (a.error) {
      const { data: a2 } = await supabase
        .from("appointments")
        .select("id, time_slot, status, token_number, doctor_id, reason, patients(profiles(full_name, phone)), doctors(name), services(title)")
        .eq("appointment_date", today)
        .order("token_number");
      setItems((a2 as Appt[]) ?? []);
    } else {
      setItems((a.data as Appt[]) ?? []);
    }
    setServices(sv.data ?? []);
    setAllDoctors((dr.data as { id: string; name: string }[]) ?? []);
    const map: Record<string, QueueRow> = {};
    ((q.data as QueueRow[]) ?? []).forEach((r) => { map[r.doctor_id] = r; });
    setQueue(map);
  }, [today]);

  useEffect(() => { if (guard.ok) load(); }, [guard.ok, load]);
  useRealtimeTable("appointments", () => load(), { enabled: guard.ok });
  useRealtimeTable("clinic_queue", () => load(), { enabled: guard.ok });

  if (!guard.ok) return null;

  const doctors = Array.from(new Map(items.map((a) => [a.doctor_id, a.doctors?.name ?? "Doctor"])).entries());
  allDoctors.forEach((d) => {
    if (!doctors.some(([id]) => id === d.id)) doctors.push([d.id, d.name]);
  });

  const callNext = async (id: string) => {
    try {
      const r = await advanceFn({ data: { doctor_id: id, queue_date: today } });
      toast.success(`Now serving #${r.current_token}`);
    } catch (e) { toast.error((e as Error).message); }
  };
  const reset = async (id: string) => {
    const reason = await customPrompt({
      title: "Reset Queue",
      label: "Reason for resetting the queue? (patients may see this)",
      placeholder: "New session started",
      defaultValue: "New session started",
      confirmLabel: "Reset",
    });
    if (reason === null) return;
    try { await setTokenFn({ data: { doctor_id: id, queue_date: today, current_token: 0, reason: reason.slice(0, 200) } }); toast.success("Queue reset"); }
    catch (e) { toast.error((e as Error).message); }
  };
  const togglePause = async (id: string, paused: boolean) => {
    let reason: string | undefined;
    if (!paused) {
      const r = await customPrompt({
        title: "Pause Queue",
        label: "Reason for pausing (patients will see this)",
        placeholder: "Short break",
        defaultValue: "Short break",
        confirmLabel: "Pause",
      });
      if (r === null) return;
      reason = r.slice(0, 200);
    }
    try { await pauseFn({ data: { doctor_id: id, queue_date: today, is_paused: !paused, reason } }); toast.success(!paused ? "Paused" : "Resumed"); }
    catch (e) { toast.error((e as Error).message); }
  };
  const changeAvg = async (id: string, current: number) => {
    const val = await customPrompt({
      title: "Average Time Per Patient",
      label: "Set the average consultation length in minutes (3–120)",
      defaultValue: String(current),
      confirmLabel: "Update",
      type: "number",
      min: 3,
      max: 120,
    });
    if (val === null) return;
    const n = Number(val);
    if (!Number.isFinite(n) || n < 3 || n > 120) { toast.error("Enter a number between 3 and 120"); return; }
    try { await avgFn({ data: { doctor_id: id, queue_date: today, avg_minutes: Math.round(n) } }); toast.success("ETA updated"); }
    catch (e) { toast.error((e as Error).message); }
  };
  const checkIn = async (id: string) => {
    try { await statusFn({ data: { id, status: "checked_in" } }); toast.success("Checked in"); }
    catch (e) { toast.error((e as Error).message); }
  };

  const submitWalkin = async (e: React.FormEvent, doctorId: string) => {
    e.preventDefault();
    if (!walkinForm.walkin_name.trim()) return toast.error("Name is required");
    if (!doctorId) return toast.error("Please select a doctor");
    setSavingWalkin(true);
    try {
      const r = await walkinFn({
        data: {
          doctor_id: doctorId,
          appointment_date: today,
          walkin_name: walkinForm.walkin_name,
          walkin_phone: walkinForm.walkin_phone,
          service_id: walkinForm.service_id || undefined,
          reason: walkinForm.reason || undefined,
        },
      });
      toast.success(`Token #${r.token_number} issued to ${walkinForm.walkin_name}`);
      setShowWalkin(null);
      setWalkinForm({ walkin_name: "", walkin_phone: "", service_id: "", reason: "", doctor_id: "" });
      void load();
    } catch (err) { toast.error((err as Error).message); }
    finally { setSavingWalkin(false); }
  };

  const patientName = (a: Appt) => a.patients?.profiles?.full_name ?? a.walkin_name ?? "Walk-in";
  const patientPhone = (a: Appt) => a.patients?.profiles?.phone ?? a.walkin_phone ?? null;
  const queueUrl = (doctorId: string, token: number) => `${window.location.origin}/queue?d=${doctorId}&t=${token}`;
  const whatsappShare = (phone: string | null, doctorId: string, token: number, name: string) => {
    const url = queueUrl(doctorId, token);
    const msg = `Hello ${name}, your token at Verdant Dental is *#${token}*. Track the live queue here:\n${url}`;
    if (phone) {
      const clean = phone.replace(/[^0-9]/g, "");
      return `https://wa.me/${clean}?text=${encodeURIComponent(msg)}`;
    }
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  return (
    <PortalShell title="Today's Queue">
      <div className="grid gap-4 lg:grid-cols-2">
        {doctors.length === 0 && (
          <div className="rounded-3xl clay-sm p-8 text-sm text-muted-foreground">
            No appointments today yet. Use the button below to add a walk-in token.
            <div className="mt-3">
              <button onClick={() => { setShowWalkin("walkin-only"); setWalkinForm({ walkin_name: "", walkin_phone: "", service_id: "", reason: "", doctor_id: allDoctors[0]?.id ?? "" }); }} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-4 py-2 text-sm font-semibold lift lift-hover">
                <Plus className="h-4 w-4" /> Add walk-in token
              </button>
            </div>
          </div>
        )}
        {doctors.map(([id, name]) => {
          const row = queue[id as string];
          const serving = row?.current_token ?? 0;
          const paused = !!row?.is_paused;
          const avg = row?.avg_minutes ?? 15;
          const waiting = items.filter((a) => a.doctor_id === id && a.token_number != null && a.token_number > serving && a.status !== "cancelled");
          return (
            <div key={id as string} className="rounded-3xl soft-card p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-display text-lg font-semibold">{name as string}</div>
                  <div className="text-sm text-muted-foreground">{waiting.length} waiting • {avg} min/patient</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-foreground/60">Now serving</div>
                  <div className="font-display text-4xl font-semibold">{serving ? `#${serving}` : "—"}</div>
                </div>
              </div>
              {paused && (
                <div className="mt-3 rounded-2xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                  Paused{row?.pause_reason ? ` — ${row.pause_reason}` : ""}
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <button disabled={paused} onClick={() => callNext(id as string)} className="inline-flex items-center gap-1 rounded-2xl clay-teal px-3 py-2 text-xs font-semibold lift lift-hover disabled:opacity-50">
                  Call next <ChevronRight className="h-3 w-3" />
                </button>
                <button onClick={() => togglePause(id as string, paused)} className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-xs font-semibold text-foreground/70">
                  {paused ? <><Play className="h-3 w-3" /> Resume</> : <><Pause className="h-3 w-3" /> Pause</>}
                </button>
                <button onClick={() => reset(id as string)} className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-xs font-semibold text-foreground/70">
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
                <button onClick={() => changeAvg(id as string, avg)} className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-xs font-semibold text-foreground/70">
                  <Timer className="h-3 w-3" /> {avg} min
                </button>
                <button onClick={() => { setShowWalkin(id as string); setWalkinForm({ walkin_name: "", walkin_phone: "", service_id: "", reason: "", doctor_id: id as string }); }} className="inline-flex items-center gap-1 rounded-2xl bg-violet-100 px-3 py-2 text-xs font-semibold text-violet-700 lift lift-hover">
                  <Plus className="h-3 w-3" /> Walk-in
                </button>
                <a href={`/queue?d=${id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-2 text-xs font-semibold text-primary">
                  <Monitor className="h-3 w-3" /> Display
                </a>
              </div>

              {/* Walk-in form */}
              {showWalkin === id && (
                <form onSubmit={(e) => submitWalkin(e, id as string)} className="mt-4 rounded-2xl clay-sm p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-semibold">New walk-in / phone token</div>
                    <button type="button" onClick={() => setShowWalkin(null)} className="grid h-7 w-7 place-items-center rounded-full clay-sm"><X className="h-3.5 w-3.5" /></button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input required value={walkinForm.walkin_name} onChange={(e) => setWalkinForm({ ...walkinForm, walkin_name: e.target.value })} placeholder="Patient name *" className="rounded-xl clay-sm px-3 py-2 text-sm outline-none" />
                    <input value={walkinForm.walkin_phone} onChange={(e) => setWalkinForm({ ...walkinForm, walkin_phone: e.target.value })} placeholder="Phone (for WhatsApp)" className="rounded-xl clay-sm px-3 py-2 text-sm outline-none" />
                  </div>
                  <select value={walkinForm.service_id} onChange={(e) => setWalkinForm({ ...walkinForm, service_id: e.target.value })} className="w-full rounded-xl clay-sm px-3 py-2 text-sm outline-none">
                    <option value="">No specific service</option>
                    {services.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                  </select>
                  <input value={walkinForm.reason} onChange={(e) => setWalkinForm({ ...walkinForm, reason: e.target.value })} placeholder="Reason / notes (optional)" className="w-full rounded-xl clay-sm px-3 py-2 text-sm outline-none" />
                  <button type="submit" disabled={savingWalkin} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-4 py-2 text-sm font-semibold lift lift-hover disabled:opacity-60">
                    {savingWalkin ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ticket className="h-4 w-4" />} Issue token
                  </button>
                </form>
              )}

              <div className="mt-4 space-y-2">
                {waiting.slice(0, 8).map((a) => {
                  const ahead = patientsAhead(a.token_number, serving);
                  const pName = patientName(a);
                  const pPhone = patientPhone(a);
                  const waLink = whatsappShare(pPhone, id as string, a.token_number, pName);
                  return (
                    <div key={a.id} className="flex flex-wrap items-center gap-2 rounded-2xl clay-sm px-3 py-2 text-sm">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                        <Ticket className="h-3 w-3" /> #{a.token_number}
                      </span>
                      <span className="font-semibold">{pName}</span>
                      {a.services?.title && <span className="text-xs text-muted-foreground">• {a.services.title}</span>}
                      {a.reason && <span className="text-xs text-muted-foreground">• {a.reason}</span>}
                      <span className="text-xs text-muted-foreground">{etaLabel(ahead, avg)}</span>
                      <div className="ml-auto flex items-center gap-1.5">
                        <a href={waLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-xl bg-green-50 px-2.5 py-1.5 text-xs font-semibold text-green-700">
                          <MessageCircle className="h-3 w-3" /> WhatsApp
                        </a>
                        {a.status !== "checked_in" && (
                          <button onClick={() => checkIn(a.id)} className="rounded-xl clay-teal px-2.5 py-1.5 text-xs font-semibold">Check in</button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Walk-in form when no doctors exist */}
      {showWalkin === "walkin-only" && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4 backdrop-blur-sm" onClick={() => setShowWalkin(null)}>
          <div className="w-full max-w-md rounded-3xl bg-background p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-display text-xl font-semibold">New walk-in token</h3>
              <button onClick={() => setShowWalkin(null)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full clay-sm"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={(e) => submitWalkin(e, walkinForm.doctor_id)} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Doctor *</label>
                <select required value={walkinForm.doctor_id} onChange={(e) => setWalkinForm({ ...walkinForm, doctor_id: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none">
                  <option value="" disabled>Select a doctor</option>
                  {allDoctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div><label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Patient name *</label><input required value={walkinForm.walkin_name} onChange={(e) => setWalkinForm({ ...walkinForm, walkin_name: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" /></div>
              <div><label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Phone (for WhatsApp)</label><input value={walkinForm.walkin_phone} onChange={(e) => setWalkinForm({ ...walkinForm, walkin_phone: e.target.value })} placeholder="03xx-xxxxxxx" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" /></div>
              <button type="submit" disabled={savingWalkin} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-5 py-2.5 text-sm font-semibold lift lift-hover disabled:opacity-60">
                {savingWalkin ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ticket className="h-4 w-4" />} Issue token
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Custom prompt modal */}
      {modal && <PromptModal config={modal} />}
    </PortalShell>
  );
}
