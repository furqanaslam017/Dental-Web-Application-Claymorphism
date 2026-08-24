import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { DoctorPatientPicker } from "@/components/portal/DoctorPatientPicker";
import { useDoctorContext, type DoctorPatient } from "@/hooks/use-doctor";
import { saveClinicalNote } from "@/lib/clinical.functions";
import { printPrescription } from "@/lib/prescription";
import { Pill, Plus, Trash2, Printer, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/doctor_/prescriptions")({
  head: () => ({
    meta: [
      { title: "Prescriptions — Verdant Dental Doctor Portal" },
      { name: "description", content: "Write digital prescriptions with medicine, dosage and duration, then print or save them to the patient record." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Prescriptions — Verdant Dental" },
      { property: "og:description", content: "Digital prescription pad for clinic doctors." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DoctorPrescriptions,
});

type Appt = { id: string; appointment_date: string; time_slot: string; services: { title: string } | null };
type Row = { id: string; prescription: string | null; created_at: string };
type Med = { name: string; dosage: string; duration: string; instructions: string };

const blank = (): Med => ({ name: "", dosage: "", duration: "", instructions: "" });

function DoctorPrescriptions() {
  const guard = usePortalGuard(["doctor", "admin", "superadmin"]);
  const { doctorId, doctorName, patients } = useDoctorContext();
  const saveFn = useServerFn(saveClinicalNote);

  const [selected, setSelected] = useState<DoctorPatient | null>(null);
  const [appts, setAppts] = useState<Appt[]>([]);
  const [apptId, setApptId] = useState("");
  const [meds, setMeds] = useState<Med[]>([blank()]);
  const [advice, setAdvice] = useState("");
  const [history, setHistory] = useState<Row[]>([]);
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
    const { data: rows } = await supabase
      .from("clinical_notes")
      .select("id, prescription, created_at")
      .eq("patient_id", patientId)
      .not("prescription", "is", null)
      .order("created_at", { ascending: false });
    setHistory((rows ?? []) as Row[]);
  };

  useEffect(() => {
    if (selected) {
      setMeds([blank()]);
      setAdvice("");
      load(selected.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, doctorId]);

  if (!guard.ok) return null;

  const composed = () => {
    const lines = meds
      .filter((m) => m.name.trim())
      .map((m, i) => `${i + 1}. ${m.name.trim()}${m.dosage ? ` — ${m.dosage}` : ""}${m.duration ? ` for ${m.duration}` : ""}${m.instructions ? ` (${m.instructions})` : ""}`);
    if (advice.trim()) lines.push("", `Advice: ${advice.trim()}`);
    return lines.join("\n");
  };

  const save = async () => {
    const text = composed();
    if (!selected || !doctorId) return toast.error(!doctorId ? "Your doctor profile isn't linked yet" : "Pick a patient");
    if (!apptId) return toast.error("Pick a consultation");
    if (!text) return toast.error("Add at least one medicine");
    setBusy(true);
    try {
      await saveFn({ data: { appointment_id: apptId, patient_id: selected.id, doctor_id: doctorId, prescription: text } });
      await load(selected.id);
      setMeds([blank()]);
      setAdvice("");
      toast.success("Prescription saved and shared with the patient");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const print = (text: string, date: string) => {
    printPrescription({
      patientName: selected?.name ?? "Patient",
      doctorName,
      date,
      prescription: text,
      clinicName: "Verdant Dental",
    });
  };

  return (
    <PortalShell title="Prescriptions">
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <DoctorPatientPicker patients={patients} selectedId={selected?.id ?? null} onSelect={setSelected} />

        {!selected ? (
          <div className="rounded-3xl clay-sm p-12 text-center">
            <Pill className="mx-auto h-8 w-8 text-primary" />
            <div className="mt-3 font-display font-semibold">Select a patient</div>
            <div className="text-sm text-muted-foreground">Write a digital prescription and print it instantly.</div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-3xl clay p-6">
              <div className="font-display text-lg font-semibold">Prescription pad — {selected.name}</div>
              <select value={apptId} onChange={(e) => setApptId(e.target.value)} className="mt-4 w-full rounded-2xl clay-sm px-4 py-3 text-sm outline-none">
                {appts.length === 0 && <option value="">No consultations found</option>}
                {appts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.appointment_date} · {a.time_slot} · {a.services?.title ?? "Consultation"}
                  </option>
                ))}
              </select>

              <div className="mt-4 space-y-3">
                {meds.map((m, i) => (
                  <div key={i} className="grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr_1.4fr_auto]">
                    <input value={m.name} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Medicine" className="rounded-2xl clay-sm px-3 py-2.5 text-sm outline-none" />
                    <input value={m.dosage} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, dosage: e.target.value } : x)))} placeholder="Dosage" className="rounded-2xl clay-sm px-3 py-2.5 text-sm outline-none" />
                    <input value={m.duration} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, duration: e.target.value } : x)))} placeholder="Duration" className="rounded-2xl clay-sm px-3 py-2.5 text-sm outline-none" />
                    <input value={m.instructions} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, instructions: e.target.value } : x)))} placeholder="Instructions" className="rounded-2xl clay-sm px-3 py-2.5 text-sm outline-none" />
                    <button onClick={() => setMeds(meds.length === 1 ? [blank()] : meds.filter((_, j) => j !== i))} className="grid h-10 w-10 place-items-center rounded-2xl bg-white/60 hover:bg-white" aria-label="Remove medicine">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <button onClick={() => setMeds([...meds, blank()])} className="mt-3 inline-flex items-center gap-1 rounded-2xl bg-white/60 px-3 py-2 text-xs font-semibold hover:bg-white">
                <Plus className="h-4 w-4" /> Add medicine
              </button>

              <textarea value={advice} onChange={(e) => setAdvice(e.target.value)} rows={3} placeholder="Advice / follow-up" className="mt-4 w-full rounded-2xl clay-sm px-4 py-3 text-sm outline-none" />

              <div className="mt-4 flex flex-wrap gap-2">
                <button onClick={save} disabled={busy} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-4 py-2.5 text-sm font-semibold lift lift-hover">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pill className="h-4 w-4" />} Save prescription
                </button>
                <button onClick={() => print(composed(), new Date().toLocaleDateString())} className="inline-flex items-center gap-2 rounded-2xl bg-white/60 px-4 py-2.5 text-sm font-semibold hover:bg-white">
                  <Printer className="h-4 w-4" /> Print preview
                </button>
              </div>
            </div>

            <div className="rounded-3xl soft-card p-6">
              <div className="mb-3 font-display font-semibold">Prescription history</div>
              <div className="space-y-3">
                {history.length === 0 && <div className="text-sm text-muted-foreground">Nothing prescribed yet.</div>}
                {history.map((h) => (
                  <div key={h.id} className="rounded-2xl clay-sm p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-xs font-semibold text-muted-foreground">{new Date(h.created_at).toLocaleString()}</div>
                      <button onClick={() => print(h.prescription ?? "", new Date(h.created_at).toLocaleDateString())} className="inline-flex items-center gap-1 rounded-2xl bg-white/70 px-3 py-1.5 text-xs font-semibold hover:bg-white">
                        <Printer className="h-3.5 w-3.5" /> Print
                      </button>
                    </div>
                    <div className="mt-2 whitespace-pre-wrap text-sm">{h.prescription}</div>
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
