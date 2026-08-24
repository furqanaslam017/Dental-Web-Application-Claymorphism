import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { RecordUploader } from "@/components/site/RecordUploader";
import { createTreatment, addTreatmentProgress } from "@/lib/records.functions";
import { printPrescription } from "@/lib/prescription";
import { clinic } from "@/lib/site-data";
import { format } from "date-fns";
import { Search, Loader2, Plus, Activity, FileText, HeartPulse, Download, ExternalLink } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/records")({
  head: () => ({
    meta: [
      { title: "Patient Records — Verdant Dental Portal" },
      { name: "description", content: "Search patients, review medical history, upload X-rays and manage treatment plans." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RecordsPage,
});

type PatientHit = {
  id: string;
  profile_id: string;
  blood_group: string | null;
  allergies: string | null;
  chronic_conditions: string | null;
  current_medications: string | null;
  medical_history: string | null;
  profiles: { full_name: string; phone: string | null; email: string | null } | null;
};

type FileRow = { id: string; kind: string; title: string; url: string; mime_type: string | null; created_at: string };
type TreatmentRow = { id: string; title: string; status: string; tooth_ref: string | null; cost: number | null; created_at: string };
type NoteRow = { id: string; notes: string | null; prescription: string | null; created_at: string; doctors: { name: string } | null };

const STATUSES = ["planned", "in_progress", "completed", "cancelled"] as const;

function RecordsPage() {
  const guard = usePortalGuard(["doctor", "receptionist", "admin", "superadmin"]);
  const createFn = useServerFn(createTreatment);
  const progressFn = useServerFn(addTreatmentProgress);

  const [q, setQ] = useState("");
  const [hits, setHits] = useState<PatientHit[]>([]);
  const [selected, setSelected] = useState<PatientHit | null>(null);
  const [files, setFiles] = useState<FileRow[]>([]);
  const [treatments, setTreatments] = useState<TreatmentRow[]>([]);
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState({ title: "", description: "", tooth_ref: "", cost: "" });

  const search = useCallback(async () => {
    setBusy(true);
    const term = q.trim();
    const { data } = await supabase
      .from("patients")
      .select("id, profile_id, blood_group, allergies, chronic_conditions, current_medications, medical_history, profiles(full_name, phone, email)")
      .limit(25);
    let rows = (data as unknown as PatientHit[]) ?? [];
    if (term) {
      const t = term.toLowerCase();
      rows = rows.filter(
        (r) =>
          (r.profiles?.full_name ?? "").toLowerCase().includes(t) ||
          (r.profiles?.phone ?? "").includes(t) ||
          (r.profiles?.email ?? "").toLowerCase().includes(t),
      );
    }
    setHits(rows);
    setBusy(false);
  }, [q]);

  useEffect(() => { if (guard.ok) search(); }, [guard.ok, search]);

  const loadPatient = useCallback(async (p: PatientHit) => {
    setSelected(p);
    const [f, t, n] = await Promise.all([
      supabase.from("patient_files").select("id, kind, title, url, mime_type, created_at").eq("patient_id", p.id).order("created_at", { ascending: false }),
      supabase.from("treatments").select("id, title, status, tooth_ref, cost, created_at").eq("patient_id", p.id).order("created_at", { ascending: false }),
      supabase.from("clinical_notes").select("id, notes, prescription, created_at, doctors(name)").eq("patient_id", p.id).order("created_at", { ascending: false }),
    ]);
    setFiles((f.data as unknown as FileRow[]) ?? []);
    setTreatments((t.data as unknown as TreatmentRow[]) ?? []);
    setNotes((n.data as unknown as NoteRow[]) ?? []);
  }, []);

  const addTreatment = async () => {
    if (!selected || !draft.title.trim()) return;
    try {
      await createFn({
        data: {
          patient_id: selected.id,
          title: draft.title.trim(),
          description: draft.description || null,
          tooth_ref: draft.tooth_ref || null,
          cost: draft.cost ? Number(draft.cost) : null,
          status: "planned",
        },
      });
      setDraft({ title: "", description: "", tooth_ref: "", cost: "" });
      toast.success("Treatment added");
      loadPatient(selected);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const setStatus = async (id: string, status: (typeof STATUSES)[number]) => {
    try {
      await progressFn({ data: { treatment_id: id, status, note: null } });
      toast.success("Progress recorded");
      if (selected) loadPatient(selected);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  if (!guard.ok) return null;

  return (
    <PortalShell title="Patient Records">
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="rounded-3xl soft-card p-5">
          <div className="flex gap-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, phone or email"
              className="flex-1 rounded-2xl border border-border/60 bg-background px-4 py-2.5 text-sm outline-none focus:border-primary"
            />
            <button onClick={search} className="grid h-11 w-11 place-items-center rounded-2xl bg-primary text-primary-foreground">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            </button>
          </div>
          <div className="mt-4 space-y-2">
            {hits.length === 0 && <div className="text-sm text-muted-foreground">No patients found.</div>}
            {hits.map((p) => (
              <button
                key={p.id}
                onClick={() => loadPatient(p)}
                className={`block w-full rounded-2xl px-4 py-3 text-left text-sm transition ${selected?.id === p.id ? "bg-primary text-primary-foreground" : "clay-sm"}`}
              >
                <div className="font-semibold">{p.profiles?.full_name ?? "Patient"}</div>
                <div className={`text-xs ${selected?.id === p.id ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                  {p.profiles?.phone ?? p.profiles?.email ?? "—"}
                </div>
              </button>
            ))}
          </div>
        </aside>

        <div className="space-y-6">
          {!selected && (
            <div className="rounded-3xl soft-card p-8 text-sm text-muted-foreground">
              Pick a patient to review their history, files and treatment plan.
            </div>
          )}

          {selected && (
            <>
              <section className="rounded-3xl soft-card p-6">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                  <HeartPulse className="h-5 w-5 text-primary" /> {selected.profiles?.full_name} — medical history
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Info label="Blood group" value={selected.blood_group} />
                  <Info label="Allergies" value={selected.allergies} />
                  <Info label="Chronic conditions" value={selected.chronic_conditions} />
                  <Info label="Current medications" value={selected.current_medications} />
                  <Info label="Other notes" value={selected.medical_history} className="sm:col-span-2" />
                </div>
              </section>

              <section className="rounded-3xl soft-card p-6">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                  <Activity className="h-5 w-5 text-primary" /> Treatments
                </h2>
                <div className="mt-4 grid gap-2 sm:grid-cols-4">
                  <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Treatment title" className="sm:col-span-2 rounded-2xl border border-border/60 bg-background px-4 py-2.5 text-sm outline-none focus:border-primary" />
                  <input value={draft.tooth_ref} onChange={(e) => setDraft({ ...draft, tooth_ref: e.target.value })} placeholder="Tooth (e.g. 16)" className="rounded-2xl border border-border/60 bg-background px-4 py-2.5 text-sm outline-none focus:border-primary" />
                  <input value={draft.cost} onChange={(e) => setDraft({ ...draft, cost: e.target.value })} inputMode="decimal" placeholder="Cost" className="rounded-2xl border border-border/60 bg-background px-4 py-2.5 text-sm outline-none focus:border-primary" />
                  <textarea value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} rows={2} placeholder="Plan / notes" className="sm:col-span-3 rounded-2xl border border-border/60 bg-background px-4 py-2.5 text-sm outline-none focus:border-primary" />
                  <button onClick={addTreatment} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground lift lift-hover">
                    <Plus className="h-4 w-4" /> Add
                  </button>
                </div>

                <div className="mt-5 space-y-2">
                  {treatments.length === 0 && <div className="text-sm text-muted-foreground">No treatments recorded.</div>}
                  {treatments.map((t) => (
                    <div key={t.id} className="flex flex-wrap items-center gap-3 rounded-2xl clay-sm px-4 py-3 text-sm">
                      <div className="min-w-[160px] flex-1">
                        <div className="font-semibold">{t.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {t.tooth_ref ? `Tooth ${t.tooth_ref} · ` : ""}{format(new Date(t.created_at), "MMM d, yyyy")}
                          {t.cost != null ? ` · Rs ${Number(t.cost).toLocaleString()}` : ""}
                        </div>
                      </div>
                      <select
                        value={t.status}
                        onChange={(e) => setStatus(t.id, e.target.value as (typeof STATUSES)[number])}
                        className="rounded-xl border border-border/60 bg-background px-3 py-2 text-xs font-semibold capitalize outline-none focus:border-primary"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>{s.replace("_", " ")}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-3xl soft-card p-6">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                  <FileText className="h-5 w-5 text-primary" /> X-rays & reports
                </h2>
                <div className="mt-4">
                  <RecordUploader patientId={selected.id} onUploaded={() => loadPatient(selected)} />
                </div>
                <div className="mt-4 space-y-2">
                  {files.length === 0 && <div className="text-sm text-muted-foreground">No files on file.</div>}
                  {files.map((f) => (
                    <div key={f.id} className="flex flex-wrap items-center gap-3 rounded-2xl clay-sm px-4 py-3 text-sm">
                      <span className="rounded-full bg-mint/50 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-800">{f.kind}</span>
                      <span className="min-w-[160px] flex-1 font-semibold">{f.title}</span>
                      <span className="text-xs text-muted-foreground">{format(new Date(f.created_at), "MMM d, yyyy")}</span>
                      <a href={f.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                        <ExternalLink className="h-3.5 w-3.5" /> Open
                      </a>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-3xl soft-card p-6">
                <h2 className="font-display text-lg font-semibold">Prescriptions</h2>
                <div className="mt-4 space-y-2">
                  {notes.length === 0 && <div className="text-sm text-muted-foreground">No clinical notes yet.</div>}
                  {notes.map((n) => (
                    <div key={n.id} className="flex flex-wrap items-center gap-3 rounded-2xl clay-sm px-4 py-3 text-sm">
                      <div className="min-w-[180px] flex-1">
                        <div className="font-semibold">{n.doctors?.name ?? "Verdant Dental"}</div>
                        <div className="text-xs text-muted-foreground">{format(new Date(n.created_at), "MMM d, yyyy")}</div>
                      </div>
                      <button
                        onClick={() =>
                          printPrescription({
                            patientName: selected.profiles?.full_name ?? "Patient",
                            doctorName: n.doctors?.name ?? "Verdant Dental",
                            date: format(new Date(n.created_at), "MMM d, yyyy"),
                            notes: n.notes,
                            prescription: n.prescription,
                            clinicAddress: clinic.address,
                            clinicPhone: clinic.phone,
                          })
                        }
                        className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground lift lift-hover"
                      >
                        <Download className="h-3.5 w-3.5" /> Print
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </PortalShell>
  );
}

function Info({ label, value, className = "" }: { label: string; value: string | null; className?: string }) {
  return (
    <div className={`rounded-2xl clay-sm p-4 ${className}`}>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-foreground/60">{label}</div>
      <div className="mt-1 text-sm text-foreground/85">{value?.trim() ? value : "—"}</div>
    </div>
  );
}
