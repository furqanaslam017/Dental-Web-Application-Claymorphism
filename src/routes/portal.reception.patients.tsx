import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { registerWalkInPatient, updatePatientBasics } from "@/lib/reception.functions";
import { format } from "date-fns";
import { Search, UserPlus, Loader2, Phone, FileText, Save } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/reception/patients")({
  head: () => ({
    meta: [
      { title: "Patients — Verdant Dental Reception" },
      { name: "description", content: "Search patients by name or phone and register walk-ins at the front desk." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PatientsPage,
});

type PatientRow = {
  id: string;
  created_at: string;
  profiles: { full_name: string; phone: string | null; email: string | null } | null;
};

const empty = { full_name: "", phone: "", email: "", gender: "", date_of_birth: "", address: "" };

function PatientsPage() {
  const guard = usePortalGuard(["receptionist", "admin", "superadmin"]);
  const registerFn = useServerFn(registerWalkInPatient);
  const updateFn = useServerFn(updatePatientBasics);

  const [q, setQ] = useState("");
  const [rows, setRows] = useState<PatientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ ...empty });
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<PatientRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("patients")
      .select("id, created_at, profiles(full_name, phone, email)")
      .order("created_at", { ascending: false })
      .limit(200);
    setRows((data as unknown as PatientRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { if (guard.ok) load(); }, [guard.ok, load]);

  if (!guard.ok) return null;

  const s = q.trim().toLowerCase();
  const filtered = s
    ? rows.filter((r) =>
        (r.profiles?.full_name ?? "").toLowerCase().includes(s) ||
        (r.profiles?.phone ?? "").toLowerCase().includes(s) ||
        (r.profiles?.email ?? "").toLowerCase().includes(s))
    : rows;

  const register = async () => {
    if (form.full_name.trim().length < 2 || form.phone.trim().length < 6) {
      toast.error("Name and phone are required");
      return;
    }
    setSaving(true);
    try {
      const res = await registerFn({ data: { ...form, email: form.email.trim() } });
      toast.success(`Registered — login ${res.email}, temporary password ${res.tempPassword}`, { duration: 12000 });
      setForm({ ...empty });
      load();
    } catch (e) { toast.error((e as Error).message); }
    setSaving(false);
  };

  const saveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await updateFn({
        data: {
          patient_id: editing.id,
          full_name: editing.profiles?.full_name ?? "",
          phone: editing.profiles?.phone ?? "",
        },
      });
      toast.success("Patient updated");
      setEditing(null);
      load();
    } catch (e) { toast.error((e as Error).message); }
    setSaving(false);
  };

  return (
    <PortalShell title="Patients">
      <section className="rounded-3xl soft-card p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <UserPlus className="h-4 w-4 text-primary" /> Walk-in registration
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Creates a patient record and a login so they can track their token.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Full name *" className={inputCls} />
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone *" className={inputCls} />
          <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Email (optional)" className={inputCls} />
          <input value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} placeholder="Gender" className={inputCls} />
          <input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} className={inputCls} />
          <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Address" className={inputCls} />
        </div>
        <button onClick={register} disabled={saving} className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground lift lift-hover disabled:opacity-60">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Register patient
        </button>
      </section>

      <div className="mt-6 flex items-center gap-2 rounded-2xl clay-sm p-3">
        <Search className="h-4 w-4 text-primary" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, phone or email…" className="flex-1 bg-transparent text-sm outline-none" />
      </div>

      <div className="mt-4 space-y-2">
        {loading && <div className="rounded-3xl clay-sm p-6 text-sm text-muted-foreground">Loading patients…</div>}
        {!loading && filtered.length === 0 && <div className="rounded-3xl clay-sm p-6 text-sm text-muted-foreground">No patients match.</div>}
        {filtered.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl soft-card px-4 py-3 text-sm">
            {editing?.id === r.id ? (
              <>
                <input
                  value={editing.profiles?.full_name ?? ""}
                  onChange={(e) => setEditing({ ...editing, profiles: { ...(editing.profiles ?? { phone: null, email: null, full_name: "" }), full_name: e.target.value } })}
                  className={inputCls + " max-w-[220px]"}
                />
                <input
                  value={editing.profiles?.phone ?? ""}
                  onChange={(e) => setEditing({ ...editing, profiles: { ...(editing.profiles ?? { phone: null, email: null, full_name: "" }), phone: e.target.value } })}
                  className={inputCls + " max-w-[180px]"}
                />
                <button onClick={saveEdit} disabled={saving} className="inline-flex items-center gap-1 rounded-2xl clay-teal px-3 py-2 text-xs font-semibold">
                  <Save className="h-3 w-3" /> Save
                </button>
                <button onClick={() => setEditing(null)} className="text-xs font-semibold text-muted-foreground">Cancel</button>
              </>
            ) : (
              <>
                <span className="font-display font-semibold">{r.profiles?.full_name ?? "Patient"}</span>
                {r.profiles?.phone && (
                  <a href={`tel:${r.profiles.phone}`} className="inline-flex items-center gap-1 text-xs text-foreground/70">
                    <Phone className="h-3 w-3" /> {r.profiles.phone}
                  </a>
                )}
                <span className="text-xs text-muted-foreground">Since {format(new Date(r.created_at), "MMM d, yyyy")}</span>
                <span className="ml-auto flex items-center gap-2">
                  <button onClick={() => setEditing(r)} className="rounded-2xl clay-sm px-3 py-1.5 text-xs font-semibold">Edit</button>
                  <Link to="/portal/records" className="inline-flex items-center gap-1 rounded-2xl clay-sm px-3 py-1.5 text-xs font-semibold text-primary">
                    <FileText className="h-3 w-3" /> Records
                  </Link>
                </span>
              </>
            )}
          </div>
        ))}
      </div>
    </PortalShell>
  );
}

const inputCls = "w-full rounded-2xl border border-border/60 bg-background px-4 py-2.5 text-sm outline-none focus:border-primary";
