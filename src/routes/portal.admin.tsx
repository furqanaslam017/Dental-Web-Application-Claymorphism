import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";

export const Route = createFileRoute("/portal/admin")({
  head: () => ({ meta: [{ title: "Admin — Verdant Dental" }] }),
  component: AdminPortal,
});

function AdminPortal() {
  const guard = usePortalGuard(["admin", "superadmin"]);
  const [stats, setStats] = useState({ patients: 0, doctors: 0, services: 0, appts: 0 });
  const [services, setServices] = useState<any[]>([]);

  useEffect(() => {
    if (!guard.ok) return;
    (async () => {
      const [p, d, s, a, svc] = await Promise.all([
        supabase.from("patients").select("id", { count: "exact", head: true }),
        supabase.from("doctors").select("id", { count: "exact", head: true }),
        supabase.from("services").select("id", { count: "exact", head: true }),
        supabase.from("appointments").select("id", { count: "exact", head: true }),
        supabase.from("services").select("*").order("sort_order"),
      ]);
      setStats({ patients: p.count ?? 0, doctors: d.count ?? 0, services: s.count ?? 0, appts: a.count ?? 0 });
      setServices(svc.data ?? []);
    })();
  }, [guard.ok]);

  if (!guard.ok) return null;

  const toggleService = async (id: string, is_active: boolean) => {
    await supabase.from("services").update({ is_active: !is_active }).eq("id", id);
    setServices((s) => s.map((x) => x.id === id ? { ...x, is_active: !is_active } : x));
  };

  return (
    <PortalShell title="Admin Overview">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Patients" value={stats.patients} tint="teal" />
        <Stat label="Doctors" value={stats.doctors} tint="mint" />
        <Stat label="Services" value={stats.services} tint="sky" />
        <Stat label="Appointments" value={stats.appts} tint="teal" />
      </div>
      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-semibold">Service Catalog</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <div key={s.id} className="rounded-3xl soft-card p-5">
              <div className="flex items-center justify-between">
                <div className="font-display font-semibold">{s.title}</div>
                <button onClick={() => toggleService(s.id, s.is_active)} className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.is_active ? "clay-teal" : "bg-secondary text-foreground/60"}`}>
                  {s.is_active ? "Active" : "Hidden"}
                </button>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{s.short_description}</div>
              <div className="mt-3 text-sm font-semibold">Rs {s.price_min}{s.price_max ? ` – Rs ${s.price_max}` : ""}</div>
            </div>
          ))}
        </div>
      </section>
    </PortalShell>
  );
}
function Stat({ label, value, tint }: { label: string; value: number; tint: "teal"|"mint"|"sky" }) {
  const cls = tint === "mint" ? "clay-mint" : tint === "sky" ? "clay" : "clay-teal";
  return <div className={`rounded-3xl p-6 ${cls}`}><div className="text-xs uppercase tracking-wider text-foreground/60 font-semibold">{label}</div><div className="mt-2 font-display text-4xl font-semibold">{value}</div></div>;
}
