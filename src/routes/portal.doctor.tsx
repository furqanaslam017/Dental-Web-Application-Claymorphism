import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { setAppointmentStatus } from "@/lib/appointments.functions";
import { format, parseISO } from "date-fns";
import { Calendar, CheckCircle2, StickyNote } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/doctor")({
  head: () => ({ meta: [{ title: "Doctor Portal — Verdant Dental" }] }),
  component: DoctorPortal,
});

function DoctorPortal() {
  const guard = usePortalGuard(["doctor", "admin", "superadmin"]);
  const [today, setToday] = useState<any[]>([]);
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const setStatusFn = useServerFn(setAppointmentStatus);


  useEffect(() => {
    if (!guard.ok) return;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data: d } = await supabase.from("doctors").select("id").eq("profile_id", u.user.id).maybeSingle();
      setDoctorId(d?.id ?? null);
      const q = supabase.from("appointments")
        .select("id, appointment_date, time_slot, status, reason, patients(profile_id, profiles(full_name)), services(title)")
        .order("appointment_date", { ascending: true })
        .order("time_slot", { ascending: true });
      if (d?.id) q.eq("doctor_id", d.id);
      const { data } = await q;
      setToday(data ?? []);
    })();

    const ch = supabase.channel("doc-appts").on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, () => {
      supabase.from("appointments").select("id, appointment_date, time_slot, status, reason, patients(profile_id, profiles(full_name)), services(title)")
        .order("appointment_date").order("time_slot").then(({ data }) => setToday(data ?? []));
    }).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [guard.ok]);

  if (!guard.ok) return null;

  const mark = async (id: string, status: any) => {
    try {
      await setStatusFn({ data: { id, status } });
      toast.success("Updated");
    } catch (e) { toast.error((e as Error).message); }
  };


  const todays = today.filter((a) => a.appointment_date === format(new Date(), "yyyy-MM-dd"));

  return (
    <PortalShell title="Today's Schedule">
      {!doctorId && (
        <div className="mb-6 rounded-3xl clay-mint p-5 text-sm">
          Your doctor profile isn't linked yet. Ask an admin to link your account in Staff management.
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Today" value={todays.length} />
        <Stat label="This week" value={today.length} tint="mint" />
        <Stat label="Completed" value={today.filter(a => a.status === "completed").length} tint="sky" />
      </div>
      <div className="mt-8 space-y-3">
        {todays.length === 0 && <Empty />}
        {todays.map((a) => (
          <div key={a.id} className="flex flex-col gap-4 rounded-3xl soft-card p-4 sm:flex-row sm:flex-wrap sm:items-center sm:p-5">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl clay-teal text-xs font-semibold">{a.time_slot}</div>
            <div className="min-w-0 flex-1">
              <div className="font-display font-semibold">{a.patients?.profiles?.full_name ?? "Patient"}</div>
              <div className="text-sm text-muted-foreground">{a.services?.title ?? "Consultation"} — {a.reason ?? "No notes"}</div>
            </div>
            <button onClick={() => mark(a.id, "completed")} className="inline-flex items-center gap-1 rounded-2xl clay-teal px-3 py-2 text-xs font-semibold"><CheckCircle2 className="h-4 w-4" /> Complete</button>
            <button onClick={() => mark(a.id, "no_show")} className="rounded-2xl clay-sm px-3 py-2 text-xs font-semibold">No-show</button>
          </div>
        ))}
      </div>
    </PortalShell>
  );
}
function Stat({ label, value, tint = "teal" }: { label: string; value: number; tint?: "teal"|"mint"|"sky" }) {
  const cls = tint === "mint" ? "clay-mint" : tint === "sky" ? "clay" : "clay-teal";
  return <div className={`rounded-3xl p-6 ${cls}`}><div className="text-xs uppercase tracking-wider text-foreground/60 font-semibold">{label}</div><div className="mt-2 font-display text-4xl font-semibold">{value}</div></div>;
}
function Empty() {
  return <div className="rounded-3xl clay-sm p-10 text-center"><Calendar className="mx-auto h-8 w-8 text-primary" /><div className="mt-3 font-display font-semibold">No appointments today</div><div className="text-sm text-muted-foreground">Enjoy the quiet — or catch up on notes.</div></div>;
}
