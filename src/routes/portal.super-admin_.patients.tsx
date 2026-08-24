import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { format, parseISO } from "date-fns";

export const Route = createFileRoute("/portal/super-admin_/patients")({
  head: () => ({
    meta: [
      { title: "All Patients — Verdant Dental" },
      { name: "description", content: "Clinic-wide patient directory with contact details and visit counts." },
    ],
  }),
  component: PatientsPage,
});

type Row = {
  id: string;
  profile_id: string | null;
  created_at: string;
  profiles: { full_name: string; email: string | null; phone: string | null } | null;
};

function PatientsPage() {
  const guard = usePortalGuard(["superadmin", "admin"]);
  const [rows, setRows] = useState<Row[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!guard.ok) return;
    (async () => {
      const [pt, ap] = await Promise.all([
        supabase.from("patients").select("id, profile_id, created_at, profiles(full_name, email, phone)").order("created_at", { ascending: false }),
        supabase.from("appointments").select("patient_id"),
      ]);
      setRows((pt.data as unknown as Row[]) ?? []);
      const c: Record<string, number> = {};
      for (const a of (ap.data ?? []) as { patient_id: string }[]) c[a.patient_id] = (c[a.patient_id] ?? 0) + 1;
      setCounts(c);
    })();
  }, [guard.ok]);

  if (!guard.ok) return null;

  const filtered = rows.filter((r) => {
    if (!q) return true;
    const s = `${r.profiles?.full_name ?? ""} ${r.profiles?.email ?? ""} ${r.profiles?.phone ?? ""}`.toLowerCase();
    return s.includes(q.toLowerCase());
  });

  return (
    <PortalShell title="All Patients">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground">{filtered.length} patients</div>
        <input placeholder="Search name, email or phone…" value={q} onChange={(e) => setQ(e.target.value)} className="w-full max-w-sm rounded-2xl clay-sm px-4 py-2 text-sm outline-none" />
      </div>
      <div className="space-y-3">
        {filtered.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl clay p-4">
            <div className="min-w-0">
              <div className="truncate font-semibold">{r.profiles?.full_name || "Unnamed patient"}</div>
              <div className="truncate text-xs text-muted-foreground">
                {r.profiles?.email ?? "no email"} {r.profiles?.phone ? `• ${r.profiles.phone}` : ""} • joined {format(parseISO(r.created_at), "MMM d, yyyy")}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-full clay-mint px-3 py-1 text-[11px] font-semibold">{counts[r.id] ?? 0} visits</span>
              <Link to="/portal/records" className="rounded-2xl clay-sm px-3 py-1.5 text-xs font-semibold">Records</Link>
            </div>
          </div>
        ))}
        {filtered.length === 0 && <div className="rounded-3xl clay p-6 text-sm text-muted-foreground">No patients found.</div>}
      </div>
    </PortalShell>
  );
}
