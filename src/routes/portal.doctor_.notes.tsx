import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { DoctorPatientPicker } from "@/components/portal/DoctorPatientPicker";
import { useDoctorContext, type DoctorPatient } from "@/hooks/use-doctor";
import { saveClinicalNote } from "@/lib/clinical.functions";
import { StickyNote, Loader2, Save } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/doctor_/notes")({
  head: () => ({
    meta: [
      { title: "Clinical Notes — Verdant Dental Doctor Portal" },
      { name: "description", content: "Record chief complaint, examination, diagnosis, procedure performed and follow-up instructions per consultation." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Clinical Notes — Verdant Dental" },
      { property: "og:description", content: "Structured consultation notes for every visit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DoctorNotes,
});

type Appt = { id: string; appointment_date: string; time_slot: string; services: { title: string } | null };
type NoteRow = { id: string; notes: string | null; created_at: string; appointment_id: string };

const FIELDS = [
  { key: "complaint", label: "Chief complaint" },
  { key: "examination", label: "Examination" },
  { key: "diagnosis", label: "Diagnosis" },
  { key: "procedure", label: "Procedure performed" },
  { key: "notes", label: "Notes" },
  { key: "followup", label: "Follow-up instructions" },
] as const;

type FormState = Record<(typeof FIELDS)[number]["key"], string>;
const EMPTY: FormState = { complaint: "", examination: "", diagnosis: "", procedure: "", notes: "", followup: "" };

function compose(f: FormState) {
  return FIELDS.map(({ key, label }) => (f[key].trim() ? `${label}: ${f[key].trim()}` : null))
    .filter(Boolean)
    .join("\n");
}

function DoctorNotes() {
  const guard = usePortalGuard(["doctor", "admin", "superadmin"]);
  const { doctorId, patients } = useDoctorContext();
  const saveFn = useServerFn(saveClinicalNote);

  const [selected, setSelected] = useState<DoctorPatient | null>(null);
  const [appts, setAppts] = useState<Appt[]>([]);
  const [apptId, setApptId] = useState<string>("");
  const [history, setHistory] = useState<NoteRow[]>([]);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState(false);

  const load = async (patientId: string) => {
    const q = supabase
      .from("appointments")
      .select("id, appointment_date, time_slot, services(title)")
      .eq("patient_id", patientId)
      .order("appointment_date", { ascending: false })
      .limit(40);
    if (doctorId) q.eq("doctor_id", doctorId);
    const { data } = await q;
    const list = (data ?? []) as unknown as Appt[];
    setAppts(list);
    setApptId(list[0]?.id ?? "");

    const { data: notes } = await supabase
      .from("clinical_notes")
      .select("id, notes, created_at, appointment_id")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false });
    setHistory((notes ?? []) as NoteRow[]);
  };

  useEffect(() => {
    if (selected) {
      setForm(EMPTY);
      load(selected.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, doctorId]);

  if (!guard.ok) return null;

  const save = async () => {
    if (!selected || !apptId || !doctorId) {
      toast.error(!doctorId ? "Your doctor profile isn't linked yet" : "Pick a consultation first");
      return;
    }
    const body = compose(form);
    if (!body) return toast.error("Add at least one field");
    setBusy(true);
    try {
      await saveFn({ data: { appointment_id: apptId, patient_id: selected.id, doctor_id: doctorId, notes: body } });
      setForm(EMPTY);
      await load(selected.id);
      toast.success("Clinical note saved");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalShell title="Clinical Notes">
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <DoctorPatientPicker patients={patients} selectedId={selected?.id ?? null} onSelect={setSelected} />

        {!selected ? (
          <div className="rounded-3xl clay-sm p-12 text-center">
            <StickyNote className="mx-auto h-8 w-8 text-primary" />
            <div className="mt-3 font-display font-semibold">Select a patient</div>
            <div className="text-sm text-muted-foreground">Write a structured note for any consultation.</div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-3xl clay p-6">
              <div className="font-display text-lg font-semibold">Consultation note — {selected.name}</div>
              <select value={apptId} onChange={(e) => setApptId(e.target.value)} className="mt-4 w-full rounded-2xl clay-sm px-4 py-3 text-sm outline-none">
                {appts.length === 0 && <option value="">No consultations found</option>}
                {appts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.appointment_date} · {a.time_slot} · {a.services?.title ?? "Consultation"}
                  </option>
                ))}
              </select>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {FIELDS.map((f) => (
                  <label key={f.key} className={f.key === "notes" || f.key === "followup" ? "sm:col-span-2" : ""}>
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/45">{f.label}</span>
                    <textarea
                      rows={f.key === "notes" ? 4 : 2}
                      value={form[f.key]}
                      onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                      className="mt-1 w-full rounded-2xl clay-sm px-4 py-3 text-sm outline-none"
                    />
                  </label>
                ))}
              </div>
              <button onClick={save} disabled={busy} className="mt-4 inline-flex items-center gap-2 rounded-2xl clay-teal px-4 py-2.5 text-sm font-semibold lift lift-hover">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save note
              </button>
            </div>

            <div className="rounded-3xl soft-card p-6">
              <div className="mb-3 font-display font-semibold">Previous notes</div>
              <div className="space-y-3">
                {history.length === 0 && <div className="text-sm text-muted-foreground">No notes recorded yet.</div>}
                {history.map((n) => (
                  <div key={n.id} className="rounded-2xl clay-sm p-4">
                    <div className="text-xs font-semibold text-muted-foreground">{new Date(n.created_at).toLocaleString()}</div>
                    <div className="mt-2 whitespace-pre-wrap text-sm">{n.notes || "—"}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
