import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { useAuth } from "@/lib/auth";
import { setQueueAvgMinutes } from "@/lib/queue.functions";
import { format } from "date-fns";
import { Settings, Timer, Loader2, Save } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/reception/settings")({
  head: () => ({
    meta: [
      { title: "Reception Settings — Verdant Dental" },
      { name: "description", content: "Front-desk preferences: queue pacing per doctor and reception alert channels." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ReceptionSettings,
});

type Doctor = { id: string; name: string; is_active: boolean };

function ReceptionSettings() {
  const guard = usePortalGuard(["receptionist", "admin", "superadmin"]);
  const { user, profile } = useAuth();
  const avgFn = useServerFn(setQueueAvgMinutes);
  const today = format(new Date(), "yyyy-MM-dd");

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [avg, setAvg] = useState<Record<string, number>>({});
  const [prefs, setPrefs] = useState({ notify_inapp: true, notify_email: true, notify_sms: false });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [d, q] = await Promise.all([
      supabase.from("doctors").select("id, name, is_active").eq("is_active", true).order("name"),
      supabase.from("clinic_queue").select("doctor_id, avg_minutes").eq("queue_date", today),
    ]);
    setDoctors((d.data as Doctor[]) ?? []);
    const map: Record<string, number> = {};
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ((q.data as any[]) ?? []).forEach((r) => { map[r.doctor_id] = r.avg_minutes ?? 15; });
    setAvg(map);
    if (user) {
      const { data: p } = await supabase.from("profiles").select("notify_inapp, notify_email, notify_sms").eq("id", user.id).maybeSingle();
      if (p) setPrefs({ notify_inapp: !!p.notify_inapp, notify_email: !!p.notify_email, notify_sms: !!p.notify_sms });
    }
  }, [today, user]);

  useEffect(() => { if (guard.ok) load(); }, [guard.ok, load]);

  if (!guard.ok) return null;

  const saveAvg = async (id: string) => {
    const n = Math.round(avg[id] ?? 15);
    if (!Number.isFinite(n) || n < 3 || n > 120) { toast.error("Enter 3–120 minutes"); return; }
    try { await avgFn({ data: { doctor_id: id, queue_date: today, avg_minutes: n } }); toast.success("Queue pacing saved"); }
    catch (e) { toast.error((e as Error).message); }
  };

  const savePrefs = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").update(prefs).eq("id", user.id);
    setSaving(false);
    if (error) toast.error(error.message);
    else toast.success("Alert preferences saved");
  };

  return (
    <PortalShell title="Reception Settings">
      <section className="rounded-3xl soft-card p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Timer className="h-4 w-4 text-primary" /> Queue pacing (today)
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Average consultation length per doctor — this drives the ETA patients see.</p>
        <div className="mt-4 space-y-2">
          {doctors.length === 0 && <div className="rounded-2xl clay-sm p-5 text-sm text-muted-foreground">No active doctors yet.</div>}
          {doctors.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center gap-3 rounded-2xl clay-sm px-4 py-3 text-sm">
              <span className="font-semibold">{d.name}</span>
              <input
                type="number"
                min={3}
                max={120}
                value={avg[d.id] ?? 15}
                onChange={(e) => setAvg({ ...avg, [d.id]: Number(e.target.value) })}
                className="ml-auto w-24 rounded-2xl border border-border/60 bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              />
              <span className="text-xs text-muted-foreground">min / patient</span>
              <button onClick={() => saveAvg(d.id)} className="rounded-2xl clay-teal px-3 py-1.5 text-xs font-semibold">Save</button>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-3xl soft-card p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Settings className="h-4 w-4 text-primary" /> My alerts
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Signed in as {profile?.full_name ?? user?.email}.</p>
        <div className="mt-4 space-y-2">
          {([
            ["notify_inapp", "In-app notifications"],
            ["notify_email", "Email alerts"],
            ["notify_sms", "SMS alerts"],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-4 rounded-2xl clay-sm px-4 py-3 text-sm">
              <span className="font-semibold">{label}</span>
              <input
                type="checkbox"
                checked={prefs[key]}
                onChange={(e) => setPrefs({ ...prefs, [key]: e.target.checked })}
                className="h-5 w-5 accent-[hsl(var(--primary))]"
              />
            </label>
          ))}
        </div>
        <button onClick={savePrefs} disabled={saving} className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground lift lift-hover disabled:opacity-60">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save preferences
        </button>
      </section>
    </PortalShell>
  );
}
