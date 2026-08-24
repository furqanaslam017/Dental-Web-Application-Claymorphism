import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { DoctorPatientPicker } from "@/components/portal/DoctorPatientPicker";
import { useDoctorContext, type DoctorPatient } from "@/hooks/use-doctor";
import { createTreatment, addTreatmentProgress } from "@/lib/records.functions";
import { Plus, Activity, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/doctor_/treatments")({
  head: () => ({
    meta: [
      { title: "Treatment Plans — Verdant Dental Doctor Portal" },
      { name: "description", content: "Create treatment plans, set procedures and estimated cost, and move each stage forward." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Treatment Plans — Verdant Dental" },
      { property: "og:description", content: "Plan procedures, costs and treatment stages for your patients." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DoctorTreatments,
});

const STATUSES = ["planned", "in_progress", "completed", "cancelled"] as const;
type TreatmentRow = { id: string; title: string; description: string | null; status: string; tooth_ref: string | null; cost: number | null; created_at: string };

function DoctorTreatments() {
  const guard = usePortalGuard(["doctor", "admin", "superadmin"]);
  const { doctorId, patients } = useDoctorContext();
  const createFn = useServerFn(createTreatment);
  const progressFn = useServerFn(addTreatmentProgress);

  const [selected, setSelected] = useState<DoctorPatient | null>(null);
  const [rows, setRows] = useState<TreatmentRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState({ title: "", description: "", tooth_ref: "", cost: "" });

  const load = async (patientId: string) => {
    const { data } = await supabase
      .from("treatments")
      .select("id, title, description, status, tooth_ref, cost, created_at")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false });
    setRows((data ?? []) as TreatmentRow[]);
  };

  useEffect(() => {
    if (selected) load(selected.id);
  }, [selected]);

  if (!guard.ok) return null;

  const add = async () => {
    if (!selected || !draft.title.trim()) return;
    setBusy(true);
    try {
      await createFn({
        data: {
          patient_id: selected.id,
          doctor_id: doctorId,
          title: draft.title.trim(),
          description: draft.description || null,
          tooth_ref: draft.tooth_ref || null,
          status: "planned",
          cost: draft.cost ? Number(draft.cost) : null,
        },
      });
      setDraft({ title: "", description: "", tooth_ref: "", cost: "" });
      await load(selected.id);
      toast.success("Treatment plan created");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const move = async (id: string, status: (typeof STATUSES)[number]) => {
    try {
      await progressFn({ data: { treatment_id: id, status, note: `Marked ${status.replace("_", " ")}` } });
      if (selected) await load(selected.id);
      toast.success("Updated");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const pending = rows.filter((r) => r.status === "planned" || r.status === "in_progress").length;

  return (
    <PortalShell title="Treatment Plans">
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <DoctorPatientPicker patients={patients} selectedId={selected?.id ?? null} onSelect={setSelected} />

        {!selected ? (
          <div className="rounded-3xl clay-sm p-12 text-center">
            <Activity className="mx-auto h-8 w-8 text-primary" />
            <div className="mt-3 font-display font-semibold">Select a patient</div>
            <div className="text-sm text-muted-foreground">Then add procedures, costs and stages.</div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-3xl clay p-6">
              <div className="font-display text-lg font-semibold">New treatment plan — {selected.name}</div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Procedure (e.g. Root canal — 26)" className="rounded-2xl clay-sm px-4 py-3 text-sm outline-none" />
                <input value={draft.tooth_ref} onChange={(e) => setDraft({ ...draft, tooth_ref: e.target.value })} placeholder="Tooth reference" className="rounded-2xl clay-sm px-4 py-3 text-sm outline-none" />
                <input value={draft.cost} onChange={(e) => setDraft({ ...draft, cost: e.target.value })} inputMode="decimal" placeholder="Estimated cost" className="rounded-2xl clay-sm px-4 py-3 text-sm outline-none" />
                <input value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="Stages / notes" className="rounded-2xl clay-sm px-4 py-3 text-sm outline-none" />
              </div>
              <button onClick={add} disabled={busy} className="mt-4 inline-flex items-center gap-2 rounded-2xl clay-teal px-4 py-2.5 text-sm font-semibold lift lift-hover">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add plan
              </button>
            </div>

            <div className="rounded-3xl soft-card p-6">
              <div className="mb-3 flex items-center justify-between">
                <div className="font-display font-semibold">Plans</div>
                <div className="text-xs font-semibold text-muted-foreground">{pending} pending • {rows.length} total</div>
              </div>
              <div className="space-y-3">
                {rows.length === 0 && <div className="text-sm text-muted-foreground">No treatment plans yet.</div>}
                {rows.map((t) => (
                  <div key={t.id} className="rounded-2xl clay-sm p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex-1 min-w-[200px]">
                        <div className="font-semibold">{t.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {t.tooth_ref ? `Tooth ${t.tooth_ref} • ` : ""}
                          {t.cost != null ? `Rs ${Number(t.cost).toLocaleString()} • ` : ""}
                          {new Date(t.created_at).toLocaleDateString()}
                        </div>
                        {t.description && <div className="mt-1 text-sm">{t.description}</div>}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {STATUSES.map((s) => (
                          <button
                            key={s}
                            onClick={() => move(t.id, s)}
                            className={`rounded-2xl px-3 py-1.5 text-xs font-semibold capitalize ${t.status === s ? "clay-teal" : "bg-white/60 hover:bg-white"}`}
                          >
                            {s.replace("_", " ")}
                          </button>
                        ))}
                      </div>
                    </div>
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
