import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { format, parseISO } from "date-fns";

export const Route = createFileRoute("/portal/super-admin")({
  head: () => ({ meta: [{ title: "SuperAdmin — Verdant Dental" }] }),
  component: SuperAdminPortal,
});

function SuperAdminPortal() {
  const guard = usePortalGuard(["superadmin"]);
  const [stats, setStats] = useState({ revenue: 0, appts: 0, staff: 0, patients: 0 });
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    if (!guard.ok) return;
    (async () => {
      const [inv, ap, ur, pt, lg] = await Promise.all([
        supabase.from("invoices").select("amount, status"),
        supabase.from("appointments").select("id", { count: "exact", head: true }),
        supabase.from("user_roles").select("role"),
        supabase.from("patients").select("id", { count: "exact", head: true }),
        supabase.from("activity_logs").select("*").order("created_at", { ascending: false }).limit(25),
      ]);
      const revenue = (inv.data ?? []).filter(i => i.status === "paid").reduce((sum, i) => sum + Number(i.amount ?? 0), 0);
      const staff = (ur.data ?? []).filter(r => r.role !== "patient").length;
      setStats({ revenue, appts: ap.count ?? 0, staff, patients: pt.count ?? 0 });
      setLogs(lg.data ?? []);
    })();
  }, [guard.ok]);

  if (!guard.ok) return null;

  return (
    <PortalShell title="System Overview">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Revenue" value={`$${stats.revenue.toLocaleString()}`} tint="teal" />
        <Stat label="Appointments" value={stats.appts} tint="mint" />
        <Stat label="Staff" value={stats.staff} tint="sky" />
        <Stat label="Patients" value={stats.patients} tint="teal" />
      </div>
      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-semibold">Modules</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { to: "/portal/super-admin/analytics", label: "Analytics & Revenue" },
            { to: "/portal/reception/calendar", label: "Master Calendar" },
            { to: "/portal/reception/queue", label: "Queue Management" },
            { to: "/portal/super-admin/patients", label: "All Patients" },
            { to: "/portal/records", label: "Medical Records" },
            { to: "/portal/super-admin/staff", label: "Staff & Roles" },
            { to: "/portal/super-admin/billing", label: "Invoices & Payments" },
            { to: "/portal/super-admin/logs", label: "Activity Log" },
            { to: "/portal/super-admin/settings", label: "System Settings" },
          ].map((m) => (
            <Link key={m.to} to={m.to} className="rounded-3xl clay p-5 text-sm font-semibold lift lift-hover">
              {m.label}
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-8">

        <h2 className="mb-3 font-display text-lg font-semibold">Recent Activity</h2>
        <div className="rounded-3xl clay p-4 space-y-2">
          {logs.length === 0 && <div className="p-4 text-sm text-muted-foreground">No activity yet.</div>}
          {logs.map((l) => (
            <div key={l.id} className="flex items-center justify-between rounded-2xl bg-white/60 px-4 py-2 text-sm">
              <div><span className="font-semibold">{l.actor_role ?? "system"}</span> {l.action} <span className="text-muted-foreground">{l.target_table}</span></div>
              <div className="text-xs text-muted-foreground">{format(parseISO(l.created_at), "MMM d, HH:mm")}</div>
            </div>
          ))}
        </div>
      </section>
    </PortalShell>
  );
}
function Stat({ label, value, tint }: { label: string; value: string | number; tint: "teal"|"mint"|"sky" }) {
  const cls = tint === "mint" ? "clay-mint" : tint === "sky" ? "clay" : "clay-teal";
  return <div className={`rounded-3xl p-6 ${cls}`}><div className="text-xs uppercase tracking-wider text-foreground/60 font-semibold">{label}</div><div className="mt-2 font-display text-4xl font-semibold">{value}</div></div>;
}
