import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { DoctorPatientPicker } from "@/components/portal/DoctorPatientPicker";
import { useDoctorContext, type DoctorPatient } from "@/hooks/use-doctor";
import { saveToothRecord, deleteToothRecord } from "@/lib/clinical.functions";
import { Grid2x2, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/doctor_/chart")({
  head: () => ({
    meta: [
      { title: "Dental Chart — Verdant Dental Doctor Portal" },
      { name: "description", content: "Interactive odontogram to mark caries, fillings, crowns, root canals, implants and extractions tooth by tooth." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Dental Chart — Verdant Dental" },
      { property: "og:description", content: "Interactive digital odontogram for clinical charting." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DoctorChart,
});

const CONDITIONS = [
  { key: "healthy", label: "Healthy", color: "#ffffff" },
  { key: "caries", label: "Caries", color: "#f97316" },
  { key: "filling", label: "Filling", color: "#38bdf8" },
  { key: "crown", label: "Crown", color: "#a78bfa" },
  { key: "root_canal", label: "Root canal", color: "#f43f5e" },
  { key: "missing", label: "Missing", color: "#94a3b8" },
  { key: "extraction", label: "Extraction", color: "#64748b" },
  { key: "implant", label: "Implant", color: "#0f9488" },
  { key: "bridge", label: "Bridge", color: "#eab308" },
  { key: "other", label: "Other", color: "#cbd5e1" },
] as const;

type Condition = (typeof CONDITIONS)[number]["key"];
type ToothRow = { id: string; tooth_number: number; condition: Condition; surface: string | null; note: string | null; created_at: string };

const QUADRANTS: number[][] = [
  [18, 17, 16, 15, 14, 13, 12, 11],
  [21, 22, 23, 24, 25, 26, 27, 28],
  [48, 47, 46, 45, 44, 43, 42, 41],
  [31, 32, 33, 34, 35, 36, 37, 38],
];

function DoctorChart() {
  const guard = usePortalGuard(["doctor", "admin", "superadmin"]);
  const { doctorId, patients } = useDoctorContext();
  const saveFn = useServerFn(saveToothRecord);
  const deleteFn = useServerFn(deleteToothRecord);

  const [selected, setSelected] = useState<DoctorPatient | null>(null);
  const [rows, setRows] = useState<ToothRow[]>([]);
  const [tooth, setTooth] = useState<number | null>(null);
  const [condition, setCondition] = useState<Condition>("caries");
  const [surface, setSurface] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async (patientId: string) => {
    const { data } = await supabase
      .from("tooth_records")
      .select("id, tooth_number, condition, surface, note, created_at")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false });
    setRows((data ?? []) as ToothRow[]);
  };

  useEffect(() => {
    if (selected) {
      setTooth(null);
      load(selected.id);
    }
  }, [selected]);

  const latest = useMemo(() => {
    const m = new Map<number, ToothRow>();
    for (const r of rows) if (!m.has(r.tooth_number)) m.set(r.tooth_number, r);
    return m;
  }, [rows]);

  if (!guard.ok) return null;

  const colorFor = (n: number) => CONDITIONS.find((c) => c.key === latest.get(n)?.condition)?.color ?? "#ffffff";

  const save = async () => {
    if (!selected || !tooth) return toast.error("Pick a tooth first");
    setBusy(true);
    try {
      await saveFn({ data: { patient_id: selected.id, doctor_id: doctorId, tooth_number: tooth, condition, surface: surface || null, note: note || null } });
      setSurface("");
      setNote("");
      await load(selected.id);
      toast.success(`Tooth ${tooth} marked ${condition.replace("_", " ")}`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await deleteFn({ data: { id } });
      if (selected) await load(selected.id);
      toast.success("Entry removed");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const Arch = ({ q }: { q: number[] }) => (
    <div className="flex gap-1.5">
      {q.map((n) => (
        <button
          key={n}
          onClick={() => setTooth(n)}
          style={{ background: colorFor(n) }}
          className={`grid h-11 w-9 place-items-center rounded-xl border text-[11px] font-bold transition-transform ${
            tooth === n ? "scale-110 border-primary ring-2 ring-primary/40" : "border-black/10 hover:scale-105"
          }`}
        >
          {n}
        </button>
      ))}
    </div>
  );

  return (
    <PortalShell title="Dental Chart">
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <DoctorPatientPicker patients={patients} selectedId={selected?.id ?? null} onSelect={setSelected} />

        {!selected ? (
          <div className="rounded-3xl clay-sm p-12 text-center">
            <Grid2x2 className="mx-auto h-8 w-8 text-primary" />
            <div className="mt-3 font-display font-semibold">Select a patient</div>
            <div className="text-sm text-muted-foreground">Then mark each tooth on the odontogram.</div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-3xl clay p-6">
              <div className="font-display text-lg font-semibold">Odontogram — {selected.name}</div>
              <div className="mt-5 space-y-3 overflow-x-auto">
                <div className="flex justify-center gap-6">
                  <Arch q={QUADRANTS[0]!} />
                  <Arch q={QUADRANTS[1]!} />
                </div>
                <div className="mx-auto h-px w-3/4 bg-black/10" />
                <div className="flex justify-center gap-6">
                  <Arch q={QUADRANTS[2]!} />
                  <Arch q={QUADRANTS[3]!} />
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {CONDITIONS.map((c) => (
                  <span key={c.key} className="inline-flex items-center gap-1.5 rounded-full bg-white/60 px-2.5 py-1 text-[11px] font-semibold">
                    <span className="h-3 w-3 rounded-full border border-black/10" style={{ background: c.color }} /> {c.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-3xl soft-card p-6">
              <div className="font-display font-semibold">{tooth ? `Mark tooth ${tooth}` : "Pick a tooth above"}</div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <select value={condition} onChange={(e) => setCondition(e.target.value as Condition)} className="rounded-2xl clay-sm px-4 py-3 text-sm outline-none">
                  {CONDITIONS.map((c) => (
                    <option key={c.key} value={c.key}>{c.label}</option>
                  ))}
                </select>
                <input value={surface} onChange={(e) => setSurface(e.target.value)} placeholder="Surface (M/O/D/B/L)" className="rounded-2xl clay-sm px-4 py-3 text-sm outline-none" />
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note" className="rounded-2xl clay-sm px-4 py-3 text-sm outline-none" />
              </div>
              <button onClick={save} disabled={busy || !tooth} className="mt-4 inline-flex items-center gap-2 rounded-2xl clay-teal px-4 py-2.5 text-sm font-semibold lift lift-hover disabled:opacity-50">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Grid2x2 className="h-4 w-4" />} Save marking
              </button>
            </div>

            <div className="rounded-3xl soft-card p-6">
              <div className="mb-3 font-display font-semibold">Charting history</div>
              <div className="space-y-2">
                {rows.length === 0 && <div className="text-sm text-muted-foreground">Nothing charted yet.</div>}
                {rows.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl clay-sm p-3 text-sm">
                    <span className="grid h-8 w-8 place-items-center rounded-xl border border-black/10 text-xs font-bold" style={{ background: CONDITIONS.find((c) => c.key === r.condition)?.color }}>
                      {r.tooth_number}
                    </span>
                    <span className="font-semibold capitalize">{r.condition.replace("_", " ")}</span>
                    {r.surface && <span className="text-muted-foreground">Surface {r.surface}</span>}
                    <span className="flex-1 text-muted-foreground">{r.note}</span>
                    <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</span>
                    <button onClick={() => remove(r.id)} className="grid h-8 w-8 place-items-center rounded-xl bg-white/60 hover:bg-white" aria-label="Delete entry">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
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
