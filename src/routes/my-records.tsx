import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useRealtimeTable } from "@/hooks/use-realtime";
import { RecordUploader } from "@/components/site/RecordUploader";
import { saveMedicalHistory, deleteRecordFile } from "@/lib/records.functions";
import { printPrescription } from "@/lib/prescription";
import { clinic } from "@/lib/site-data";
import { format, parseISO } from "date-fns";
import {
  HeartPulse, FileText, Image as ImageIcon, Trash2, Loader2, Save, Download,
  Activity, CheckCircle2, CircleDot, CircleDashed, XCircle, Pill, ExternalLink, Search,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/my-records")({
  head: () => ({
    meta: [
      { title: "My Dental Records — Verdant Dental" },
      { name: "description", content: "Your medical history, X-rays and reports, treatment timeline and prescriptions at Verdant Dental." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MyRecordsPage,
});

type PatientRow = {
  id: string;
  date_of_birth: string | null;
  gender: string | null;
  blood_group: string | null;
  address: string | null;
  emergency_contact: string | null;
  allergies: string | null;
  chronic_conditions: string | null;
  current_medications: string | null;
  medical_history: string | null;
};

type FileRow = {
  id: string; kind: string; title: string; url: string; mime_type: string | null;
  bytes: number | null; created_at: string;
};

type TreatmentRow = {
  id: string; title: string; description: string | null; tooth_ref: string | null;
  status: string; cost: number | null; started_on: string | null; completed_on: string | null;
  created_at: string; doctors: { name: string } | null;
};

type EventRow = { id: string; treatment_id: string; status: string | null; note: string | null; created_at: string };

type NoteRow = {
  id: string; notes: string | null; prescription: string | null; created_at: string;
  doctors: { name: string } | null;
  appointments: { appointment_date: string; services: { title: string } | null } | null;
};

const STATUS_META: Record<string, { label: string; icon: React.ComponentType<{ className?: string }>; tint: string }> = {
  planned: { label: "Planned", icon: CircleDashed, tint: "bg-sky/40 text-sky-800" },
  in_progress: { label: "In progress", icon: CircleDot, tint: "bg-amber-100 text-amber-800" },
  completed: { label: "Completed", icon: CheckCircle2, tint: "bg-mint/50 text-emerald-800" },
  cancelled: { label: "Cancelled", icon: XCircle, tint: "bg-rose-100 text-rose-700" },
};

function prettyBytes(b: number | null) {
  if (!b) return "";
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

function MyRecordsPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const saveFn = useServerFn(saveMedicalHistory);
  const deleteFn = useServerFn(deleteRecordFile);

  const [patient, setPatient] = useState<PatientRow | null>(null);
  const [files, setFiles] = useState<FileRow[]>([]);
  const [treatments, setTreatments] = useState<TreatmentRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Partial<PatientRow>>({});
  const [tQuery, setTQuery] = useState("");
  const [tStatus, setTStatus] = useState<string>("all");
  const [fQuery, setFQuery] = useState("");
  const [fKind, setFKind] = useState<string>("all");


  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/portal/login", search: { redirect: "/my-records" }, replace: true });
  }, [authLoading, user, navigate]);

  const load = useCallback(async () => {
    if (!user) return;
    const { data: p } = await supabase
      .from("patients")
      .select("id, date_of_birth, gender, blood_group, address, emergency_contact, allergies, chronic_conditions, current_medications, medical_history")
      .eq("profile_id", user.id)
      .maybeSingle();
    const row = (p as unknown as PatientRow) ?? null;
    setPatient(row);
    setForm(row ?? {});
    if (row) {
      const [f, t, n] = await Promise.all([
        supabase.from("patient_files").select("id, kind, title, url, mime_type, bytes, created_at").eq("patient_id", row.id).order("created_at", { ascending: false }),
        supabase.from("treatments").select("id, title, description, tooth_ref, status, cost, started_on, completed_on, created_at, doctors(name)").eq("patient_id", row.id).order("created_at", { ascending: false }),
        supabase.from("clinical_notes").select("id, notes, prescription, created_at, doctors(name), appointments(appointment_date, services(title))").eq("patient_id", row.id).order("created_at", { ascending: false }),
      ]);
      setFiles((f.data as unknown as FileRow[]) ?? []);
      const tr = (t.data as unknown as TreatmentRow[]) ?? [];
      setTreatments(tr);
      setNotes((n.data as unknown as NoteRow[]) ?? []);
      if (tr.length) {
        const { data: ev } = await supabase
          .from("treatment_events")
          .select("id, treatment_id, status, note, created_at")
          .in("treatment_id", tr.map((x) => x.id))
          .order("created_at", { ascending: false });
        setEvents((ev as unknown as EventRow[]) ?? []);
      } else setEvents([]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { if (user) load(); }, [user, load]);
  useRealtimeTable("treatments", () => load(), { enabled: Boolean(user) });
  useRealtimeTable("patient_files", () => load(), { enabled: Boolean(user) });

  const save = async () => {
    setSaving(true);
    try {
      await saveFn({
        data: {
          date_of_birth: form.date_of_birth || null,
          gender: form.gender || null,
          blood_group: form.blood_group || null,
          address: form.address || null,
          emergency_contact: form.emergency_contact || null,
          allergies: form.allergies || null,
          chronic_conditions: form.chronic_conditions || null,
          current_medications: form.current_medications || null,
          medical_history: form.medical_history || null,
        },
      });
      toast.success("Medical history saved");
      load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const removeFile = async (id: string) => {
    try {
      await deleteFn({ data: { id } });
      toast.success("File removed");
      load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-24 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading your records…
      </div>
    );
  }

  const field = (k: keyof PatientRow) => ({
    value: (form[k] as string) ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value })),
  });

  const fq = fQuery.trim().toLowerCase();
  const visibleFiles = files.filter(
    (f) => (fKind === "all" || f.kind === fKind) && (!fq || f.title.toLowerCase().includes(fq) || f.kind.toLowerCase().includes(fq)),
  );

  const tq = tQuery.trim().toLowerCase();
  const visibleTreatments = treatments.filter((t) => {
    if (tStatus !== "all" && t.status !== tStatus) return false;
    if (!tq) return true;
    const hay = [t.title, t.description, t.tooth_ref, t.doctors?.name, ...events.filter((e) => e.treatment_id === t.id).map((e) => e.note)]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(tq);
  });



  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
      <div className="mb-8">
        <div className="text-xs font-semibold uppercase tracking-widest text-primary/80">Health file</div>
        <h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">My dental records</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Everything your dentist needs in one place — medical history, X-rays and reports, your treatment timeline and prescriptions.
        </p>
      </div>

      {/* Medical history */}
      <section className="rounded-3xl soft-card p-6 sm:p-8">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
          <HeartPulse className="h-5 w-5 text-primary" /> Medical history
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Kept private and only visible to you and your clinical team.</p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Labeled label="Date of birth"><input type="date" {...field("date_of_birth")} className={inputCls} /></Labeled>
          <Labeled label="Gender"><input {...field("gender")} placeholder="e.g. Female" className={inputCls} /></Labeled>
          <Labeled label="Blood group"><input {...field("blood_group")} placeholder="e.g. O+" className={inputCls} /></Labeled>
          <Labeled label="Emergency contact"><input {...field("emergency_contact")} placeholder="Name & number" className={inputCls} /></Labeled>
          <Labeled label="Address" className="sm:col-span-2"><input {...field("address")} placeholder="Street, city" className={inputCls} /></Labeled>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Labeled label="Allergies"><textarea {...field("allergies")} rows={3} placeholder="Penicillin, latex…" className={inputCls} /></Labeled>
          <Labeled label="Chronic conditions"><textarea {...field("chronic_conditions")} rows={3} placeholder="Diabetes, hypertension…" className={inputCls} /></Labeled>
          <Labeled label="Current medications"><textarea {...field("current_medications")} rows={3} placeholder="Name & dosage" className={inputCls} /></Labeled>
          <Labeled label="Other notes for your dentist"><textarea {...field("medical_history")} rows={3} placeholder="Past surgeries, anxiety, anything else" className={inputCls} /></Labeled>
        </div>

        <button
          onClick={save}
          disabled={saving}
          className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground lift lift-hover disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save history
        </button>
      </section>

      {/* Uploads */}
      <section className="mt-8 rounded-3xl soft-card p-6 sm:p-8">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
          <ImageIcon className="h-5 w-5 text-primary" /> X-rays & reports
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Upload scans or lab reports so your dentist can review them before your visit.</p>

        <div className="mt-5">
          {patient ? <RecordUploader patientId={patient.id} onUploaded={load} /> : null}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="flex min-w-[200px] flex-1 items-center gap-2 rounded-2xl clay-sm px-3 py-2">
            <Search className="h-4 w-4 text-primary" />
            <input value={fQuery} onChange={(e) => setFQuery(e.target.value)} placeholder="Search files…" className="flex-1 bg-transparent text-sm outline-none" />
          </span>
          {["all", "xray", "report", "photo", "other"].map((k) => (
            <button key={k} onClick={() => setFKind(k)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${fKind === k ? "clay-teal" : "clay-sm text-foreground/70"}`}>
              {k === "xray" ? "X-ray" : k}
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleFiles.length === 0 && <div className="rounded-2xl clay-sm p-5 text-sm text-muted-foreground">No files match.</div>}
          {visibleFiles.map((f) => {

            const isImage = (f.mime_type ?? "").startsWith("image/");
            return (
              <div key={f.id} className="overflow-hidden rounded-2xl clay-sm">
                <a href={f.url} target="_blank" rel="noreferrer" className="block h-32 bg-secondary/60">
                  {isImage ? (
                    <img src={f.url} alt={f.title} className="h-32 w-full object-cover" loading="lazy" />
                  ) : (
                    <span className="grid h-32 place-items-center text-primary"><FileText className="h-8 w-8" /></span>
                  )}
                </a>
                <div className="p-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-mint/50 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-800">{f.kind}</span>
                    <span className="text-[11px] text-muted-foreground">{format(new Date(f.created_at), "MMM d, yyyy")}</span>
                  </div>
                  <div className="mt-1.5 truncate text-sm font-semibold">{f.title}</div>
                  <div className="mt-2 flex items-center gap-3 text-xs">
                    <a href={f.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary">
                      <ExternalLink className="h-3.5 w-3.5" /> View
                    </a>
                    <a href={f.url} download className="inline-flex items-center gap-1 font-semibold text-primary">
                      <Download className="h-3.5 w-3.5" /> Download
                    </a>
                    <span className="text-muted-foreground">{prettyBytes(f.bytes)}</span>
                    <button onClick={() => removeFile(f.id)} className="ml-auto text-rose-600" aria-label="Remove file">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Treatment timeline */}
      <section className="mt-8 rounded-3xl soft-card p-6 sm:p-8">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
          <Activity className="h-5 w-5 text-primary" /> Treatment history & progress
        </h2>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="flex min-w-[200px] flex-1 items-center gap-2 rounded-2xl clay-sm px-3 py-2">
            <Search className="h-4 w-4 text-primary" />
            <input value={tQuery} onChange={(e) => setTQuery(e.target.value)} placeholder="Search visits, diagnoses, notes…" className="flex-1 bg-transparent text-sm outline-none" />
          </span>
          {["all", "planned", "in_progress", "completed", "cancelled"].map((k) => (
            <button key={k} onClick={() => setTStatus(k)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${tStatus === k ? "clay-teal" : "clay-sm text-foreground/70"}`}>
              {k === "all" ? "All" : (STATUS_META[k]?.label ?? k)}
            </button>
          ))}
        </div>
        {visibleTreatments.length === 0 ? (
          <div className="mt-4 rounded-2xl clay-sm p-5 text-sm text-muted-foreground">
            {treatments.length === 0
              ? "No treatments recorded yet — your dentist adds these after your visit."
              : "No treatments match your search."}
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {visibleTreatments.map((t) => {

              const meta = STATUS_META[t.status] ?? STATUS_META.planned;
              const Icon = meta.icon;
              const timeline = events.filter((e) => e.treatment_id === t.id);
              return (
                <div key={t.id} className="rounded-2xl clay-sm p-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/70 text-primary"><Icon className="h-4 w-4" /></span>
                    <div className="min-w-[180px] flex-1">
                      <div className="font-display text-lg font-semibold">{t.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {t.doctors?.name ? `${t.doctors.name} · ` : ""}
                        {t.tooth_ref ? `Tooth ${t.tooth_ref} · ` : ""}
                        started {t.started_on ? format(parseISO(t.started_on), "MMM d, yyyy") : format(new Date(t.created_at), "MMM d, yyyy")}
                      </div>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${meta.tint}`}>{meta.label}</span>
                    {t.cost != null && <span className="rounded-full bg-white/70 px-3 py-1 text-[11px] font-semibold">Rs {Number(t.cost).toLocaleString()}</span>}
                  </div>
                  {t.description && <p className="mt-3 text-sm text-foreground/80">{t.description}</p>}
                  {timeline.length > 0 && (
                    <ol className="mt-4 space-y-2 border-l border-border/60 pl-4">
                      {timeline.map((e) => (
                        <li key={e.id} className="relative text-sm">
                          <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                          <span className="font-semibold">{STATUS_META[e.status ?? "planned"]?.label ?? e.status}</span>
                          {e.note ? <span className="text-foreground/70"> — {e.note}</span> : null}
                          <span className="ml-2 text-xs text-muted-foreground">{format(new Date(e.created_at), "MMM d, HH:mm")}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Prescriptions */}
      <section className="mt-8 rounded-3xl soft-card p-6 sm:p-8">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
          <Pill className="h-5 w-5 text-primary" /> Prescriptions
        </h2>
        {notes.length === 0 ? (
          <div className="mt-4 rounded-2xl clay-sm p-5 text-sm text-muted-foreground">No prescriptions yet.</div>
        ) : (
          <div className="mt-5 space-y-3">
            {notes.map((n) => (
              <div key={n.id} className="flex flex-wrap items-center gap-3 rounded-2xl clay-sm px-4 py-3 text-sm">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/70 text-primary"><FileText className="h-4 w-4" /></span>
                <div className="min-w-[200px] flex-1">
                  <div className="font-semibold">{n.appointments?.services?.title ?? "Consultation"}</div>
                  <div className="text-xs text-muted-foreground">
                    {n.doctors?.name ?? "Verdant Dental"} · {format(new Date(n.created_at), "MMM d, yyyy")}
                  </div>
                  {n.prescription && <p className="mt-1 line-clamp-2 text-foreground/75">{n.prescription}</p>}
                </div>
                <button
                  onClick={() =>
                    printPrescription({
                      patientName: profile?.full_name ?? "Patient",
                      doctorName: n.doctors?.name ?? "Verdant Dental",
                      date: format(new Date(n.created_at), "MMM d, yyyy"),
                      serviceTitle: n.appointments?.services?.title ?? null,
                      notes: n.notes,
                      prescription: n.prescription,
                      clinicAddress: clinic.address,
                      clinicPhone: clinic.phone,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground lift lift-hover"
                >
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

const inputCls =
  "w-full rounded-2xl border border-border/60 bg-background px-4 py-2.5 text-sm outline-none focus:border-primary";

function Labeled({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-foreground/60">{label}</span>
      {children}
    </label>
  );
}
