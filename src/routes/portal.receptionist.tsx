import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { useRealtimeTable } from "@/hooks/use-realtime";
import { format, parseISO } from "date-fns";
import { Calendar, Ticket, Users, Receipt, BarChart3, Sparkles, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/portal/receptionist")({
  head: () => ({
    meta: [
      { title: "Reception Dashboard — Verdant Dental" },
      { name: "description", content: "Daily reception overview: appointments, queue, patients and payments." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ReceptionDashboard,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;

function ReceptionDashboard() {
  const guard = usePortalGuard(["receptionist", "admin", "superadmin"]);
  const today = format(new Date(), "yyyy-MM-dd");
  const [appts, setAppts] = useState<Row[]>([]);
  const [invoices, setInvoices] = useState<Row[]>([]);

  const load = useCallback(async () => {
    const [a, i] = await Promise.all([
      supabase
        .from("appointments")
        .select("id, appointment_date, time_slot, status, token_number, patients(profiles(full_name)), doctors(name), services(title)")
        .eq("appointment_date", today)
        .order("time_slot"),
      supabase.from("invoices").select("id, amount, status, created_at").gte("created_at", `${today}T00:00:00`),
    ]);
    setAppts(a.data ?? []);
    setInvoices(i.data ?? []);
  }, [today]);

  useEffect(() => { if (guard.ok) load(); }, [guard.ok, load]);
  useRealtimeTable("appointments", () => load(), { enabled: guard.ok });
  useRealtimeTable("invoices", () => load(), { enabled: guard.ok });

  if (!guard.ok) return null;

  const revenue = invoices.filter((i) => i.status === "paid").reduce((s, i) => s + Number(i.amount ?? 0), 0);
  const pending = invoices.filter((i) => i.status !== "paid").length;
  const next = appts.filter((a) => !["completed", "cancelled"].includes(a.status)).slice(0, 6);

  return (
    <PortalShell title="Reception Dashboard">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Today's visits" value={String(appts.length)} tint="teal" />
        <Stat label="Checked in" value={String(appts.filter((a) => a.status === "checked_in").length)} tint="mint" />
        <Stat label="Today's revenue" value={`Rs ${revenue.toLocaleString()}`} tint="sky" />
        <Stat label="Pending payments" value={String(pending)} tint="teal" />
      </div>

      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-semibold">Quick actions</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Action to="/portal/reception/calendar" icon={Calendar} label="Master calendar" desc="Check in, reschedule, bill" />
          <Action to="/portal/reception/queue" icon={Ticket} label="Today's queue" desc="Call next, pause, reset" />
          <Action to="/book" icon={Sparkles} label="Book appointment" desc="New booking for a patient" />
          <Action to="/portal/reception/patients" icon={Users} label="Patients" desc="Search & walk-in registration" />
          <Action to="/portal/reception/billing" icon={Receipt} label="Billing & invoices" desc="Payments, refunds, print" />
          <Action to="/portal/reception/reports" icon={BarChart3} label="Daily report" desc="Revenue & cancellations" />
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-semibold">Up next today</h2>
        <div className="space-y-2">
          {next.length === 0 && (
            <div className="rounded-3xl clay-sm p-6 text-sm text-muted-foreground">Nothing left on today's schedule.</div>
          )}
          {next.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-2xl soft-card px-4 py-3 text-sm">
              <span className="rounded-full clay-teal px-3 py-1 text-xs font-semibold">{a.time_slot}</span>
              <span className="font-display font-semibold">{a.patients?.profiles?.full_name ?? "Walk-in"}</span>
              {a.token_number != null && <span className="rounded-full clay-sm px-2.5 py-0.5 text-[11px] font-semibold text-primary">#{a.token_number}</span>}
              <span className="text-foreground/70">{a.services?.title} • {a.doctors?.name}</span>
              <span className="ml-auto text-xs uppercase tracking-wider text-muted-foreground">{a.status}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{format(parseISO(today), "EEEE, MMMM d, yyyy")}</p>
      </section>
    </PortalShell>
  );
}

function Stat({ label, value, tint }: { label: string; value: string; tint: "teal" | "mint" | "sky" }) {
  const cls = tint === "mint" ? "clay-mint" : tint === "sky" ? "clay" : "clay-teal";
  return (
    <div className={`rounded-3xl p-6 ${cls}`}>
      <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">{label}</div>
      <div className="mt-2 font-display text-3xl font-semibold">{value}</div>
    </div>
  );
}

function Action({ to, icon: Icon, label, desc }: { to: string; icon: React.ComponentType<{ className?: string }>; label: string; desc: string }) {
  return (
    <Link to={to} className="group flex items-center gap-3 rounded-3xl soft-card p-5 lift lift-hover">
      <span className="grid h-11 w-11 place-items-center rounded-2xl clay-sm text-primary"><Icon className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-display font-semibold">{label}</span>
        <span className="block text-xs text-muted-foreground">{desc}</span>
      </span>
      <ArrowRight className="h-4 w-4 text-primary opacity-0 transition group-hover:opacity-100" />
    </Link>
  );
}
