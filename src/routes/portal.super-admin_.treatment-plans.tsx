import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import {
  Plus, Search, X, Loader2, Check, ClipboardList, Stethoscope,
  Calendar, ChevronDown, ChevronUp, Circle, CheckCircle2, Clock,
  SkipForward, Activity, User, FileText,
} from "lucide-react";

export const Route = createFileRoute("/portal/super-admin_/treatment-plans")({
  head: () => ({
    meta: [
      { title: "Treatment Plans — Verdant Dental" },
      { name: "description", content: "Multi-step treatment plans with progress tracking." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TreatmentPlansPage,
});

type Plan = {
  id: string;
  patient_id: string;
  doctor_id: string | null;
  title: string;
  diagnosis: string | null;
  total_cost: number;
  discount: number;
  final_cost: number;
  status: string;
  notes: string | null;
  created_at: string;
  patients: { profiles: { full_name: string; phone: string | null } | null } | null;
  doctors: { name: string } | null;
};

type Step = {
  id: string;
  treatment_plan_id: string;
  step_number: number;
  title: string;
  description: string | null;
  cost: number;
  appointment_id: string | null;
  status: string;
  completed_at: string | null;
};

const STATUS_META: Record<string, { label: string; tint: string; icon: typeof Circle }> = {
  proposed: { label: "Proposed", tint: "bg-sky-100 text-sky-700", icon: FileText },
  approved: { label: "Approved", tint: "bg-violet-100 text-violet-700", icon: Check },
  in_progress: { label: "In Progress", tint: "bg-amber-100 text-amber-700", icon: Activity },
  completed: { label: "Completed", tint: "clay-mint text-teal-700", icon: CheckCircle2 },
  cancelled: { label: "Cancelled", tint: "bg-rose-100 text-rose-700", icon: X },
};

const STEP_STATUS: Record<string, { label: string; tint: string; icon: typeof Circle }> = {
  pending: { label: "Pending", tint: "bg-secondary text-foreground/60", icon: Circle },
  scheduled: { label: "Scheduled", tint: "bg-sky-100 text-sky-700", icon: Calendar },
  in_progress: { label: "In Progress", tint: "bg-amber-100 text-amber-700", icon: Activity },
  completed: { label: "Completed", tint: "clay-mint text-teal-700", icon: CheckCircle2 },
  skipped: { label: "Skipped", tint: "bg-foreground/10 text-foreground/50", icon: SkipForward },
};

const emptyForm = {
  patient_id: "",
  doctor_id: "",
  title: "",
  diagnosis: "",
  discount: "0",
  notes: "",
  steps: [{ title: "", cost: "" }],
};

function TreatmentPlansPage() {
  const guard = usePortalGuard(["admin", "superadmin", "doctor", "receptionist"]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [patients, setPatients] = useState<{ id: string; profiles: { full_name: string } | null }[]>([]);
  const [doctors, setDoctors] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [steps, setSteps] = useState<Record<string, Step[]>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const [tp, pat, doc] = await Promise.all([
      supabase.from("treatment_plans").select("id, patient_id, doctor_id, title, diagnosis, total_cost, discount, final_cost, status, notes, created_at, patients(profiles(full_name, phone)), doctors(name)").order("created_at", { ascending: false }),
      supabase.from("patients").select("id, profiles(full_name)").limit(200),
      supabase.from("doctors").select("id, name").eq("is_active", true),
    ]);
    setPlans((tp.data as Plan[]) ?? []);
    setPatients((pat.data as any[]) ?? []);
    setDoctors((doc.data as any[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { if (guard.ok) void load(); }, [guard.ok, load]);
  if (!guard.ok) return null;

  const filtered = plans.filter((p) => {
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    if (!q) return true;
    return p.title.toLowerCase().includes(q.toLowerCase()) || (p.patients?.profiles?.full_name ?? "").toLowerCase().includes(q.toLowerCase());
  });

  const expand = async (planId: string) => {
    if (expanded === planId) { setExpanded(null); return; }
    if (!steps[planId]) {
      const { data } = await supabase
        .from("treatment_plan_steps")
        .select("id, treatment_plan_id, step_number, title, description, cost, appointment_id, status, completed_at")
        .eq("treatment_plan_id", planId)
        .order("step_number");
      setSteps((prev) => ({ ...prev, [planId]: (data as Step[]) ?? [] }));
    }
    setExpanded(planId);
  };

  const totalCost = form.steps.reduce((s, st) => s + (parseFloat(st.cost) || 0), 0);
  const discountNum = parseFloat(form.discount) || 0;
  const finalCost = Math.max(0, totalCost - discountNum);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patient_id) return toast.error("Select a patient");
    if (!form.title.trim()) return toast.error("Title is required");
    if (form.steps.length === 0 || form.steps.every((s) => !s.title.trim())) return toast.error("Add at least one step");
    setSaving(true);
    try {
      const { data: plan, error: planErr } = await supabase
        .from("treatment_plans")
        .insert({
          patient_id: form.patient_id,
          doctor_id: form.doctor_id || null,
          title: form.title.trim(),
          diagnosis: form.diagnosis || null,
          total_cost: totalCost,
          discount: discountNum,
          final_cost: finalCost,
          status: "proposed",
          notes: form.notes || null,
        })
        .select("id")
        .single();
      if (planErr) throw new Error(planErr.message);

      const stepInserts = form.steps
        .filter((s) => s.title.trim())
        .map((s, i) => ({
          treatment_plan_id: plan.id,
          step_number: i + 1,
          title: s.title.trim(),
          cost: parseFloat(s.cost) || 0,
          status: "pending",
        }));
      const { error: stepErr } = await supabase.from("treatment_plan_steps").insert(stepInserts);
      if (stepErr) throw new Error(stepErr.message);

      toast.success("Treatment plan created");
      setShowForm(false);
      setForm(emptyForm);
      void load();
    } catch (err) { toast.error((err as Error).message); }
    finally { setSaving(false); }
  };

  const updatePlanStatus = async (planId: string, status: string) => {
    try {
      await supabase.from("treatment_plans").update({ status }).eq("id", planId);
      toast.success(`Plan ${status.replace("_", " ")}`);
      void load();
    } catch (err) { toast.error((err as Error).message); }
  };

  const updateStepStatus = async (stepId: string, status: string, planId: string) => {
    try {
      const updates: { status: string; completed_at?: string } = { status };
      if (status === "completed") updates.completed_at = new Date().toISOString();
      await supabase.from("treatment_plan_steps").update(updates).eq("id", stepId);
      toast.success(`Step ${status}`);
      const { data } = await supabase.from("treatment_plan_steps").select("id, treatment_plan_id, step_number, title, description, cost, appointment_id, status, completed_at").eq("treatment_plan_id", planId).order("step_number");
      setSteps((prev) => ({ ...prev, [planId]: (data as Step[]) ?? [] }));
      // Auto-update plan status if all steps completed
      const allDone = (data as Step[])?.every((s) => s.status === "completed" || s.status === "skipped");
      if (allDone) await updatePlanStatus(planId, "completed");
      else void load();
    } catch (err) { toast.error((err as Error).message); }
  };

  const addStep = () => setForm({ ...form, steps: [...form.steps, { title: "", cost: "" }] });
  const removeStep = (i: number) => setForm({ ...form, steps: form.steps.filter((_, idx) => idx !== i) });

  const activeCount = plans.filter((p) => p.status === "in_progress").length;
  const proposedCount = plans.filter((p) => p.status === "proposed").length;
  const completedCount = plans.filter((p) => p.status === "completed").length;

  return (
    <PortalShell title="Treatment Plans">
      {/* Stats */}
      <div className="mb-6 grid grid-cols-3 gap-3 sm:grid-cols-4">
        <div className="rounded-3xl clay-teal p-4"><div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Active</div><div className="mt-1 font-display text-2xl font-bold">{activeCount}</div></div>
        <div className="rounded-3xl clay p-4"><div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Proposed</div><div className="mt-1 font-display text-2xl font-bold">{proposedCount}</div></div>
        <div className="rounded-3xl clay-mint p-4"><div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Completed</div><div className="mt-1 font-display text-2xl font-bold">{completedCount}</div></div>
        <div className="rounded-3xl clay-sm p-4"><div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Total</div><div className="mt-1 font-display text-2xl font-bold">{plans.length}</div></div>
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setStatusFilter("all")} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusFilter === "all" ? "clay-teal" : "clay-sm text-foreground/70"}`}>All</button>
          {Object.entries(STATUS_META).map(([key, meta]) => (
            <button key={key} onClick={() => setStatusFilter(key)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusFilter === key ? "clay-teal" : "clay-sm text-foreground/70"}`}>{meta.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-2xl clay-sm px-4 py-2.5 flex-1 sm:max-w-xs">
            <Search className="h-4 w-4 shrink-0 text-primary" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="flex-1 bg-transparent text-sm outline-none" />
          </div>
          <button onClick={() => setShowForm(true)} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-4 py-2.5 text-sm font-semibold lift lift-hover">
            <Plus className="h-4 w-4" /> New plan
          </button>
        </div>
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4 backdrop-blur-sm" onClick={() => setShowForm(false)}>
          <div className="w-full max-w-lg rounded-3xl bg-background p-6 shadow-xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div><h3 className="font-display text-xl font-semibold">New treatment plan</h3><p className="mt-1 text-sm text-muted-foreground">Create a multi-step plan with cost estimate.</p></div>
              <button onClick={() => setShowForm(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full clay-sm"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submit} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Patient *</label>
                  <select required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none">
                    <option value="">Select…</option>
                    {patients.map((p) => <option key={p.id} value={p.id}>{p.profiles?.full_name ?? "Unknown"}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Doctor</label>
                  <select value={form.doctor_id} onChange={(e) => setForm({ ...form, doctor_id: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none">
                    <option value="">Unassigned</option>
                    {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Title *</label>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Full mouth restoration" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Diagnosis</label>
                <input value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} placeholder="e.g. Multiple caries, missing #14" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
              </div>

              {/* Steps */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Treatment Steps</label>
                  <button type="button" onClick={addStep} className="inline-flex items-center gap-1 rounded-lg clay-sm px-2 py-1 text-xs font-semibold"><Plus className="h-3 w-3" /> Add step</button>
                </div>
                <div className="space-y-2">
                  {form.steps.map((st, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg clay-sm text-xs font-bold">{i + 1}</span>
                      <input value={st.title} onChange={(e) => { const s = [...form.steps]; s[i] = { ...s[i], title: e.target.value }; setForm({ ...form, steps: s }); }} placeholder="Step description" className="flex-1 rounded-xl clay-sm px-3 py-2 text-sm outline-none" />
                      <input type="number" min="0" step="0.01" value={st.cost} onChange={(e) => { const s = [...form.steps]; s[i] = { ...s[i], cost: e.target.value }; setForm({ ...form, steps: s }); }} placeholder="Rs" className="w-24 rounded-xl clay-sm px-3 py-2 text-sm outline-none" />
                      {form.steps.length > 1 && <button type="button" onClick={() => removeStep(i)} className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 text-rose-600"><X className="h-3.5 w-3.5" /></button>}
                    </div>
                  ))}
                </div>
              </div>

              {/* Cost summary */}
              <div className="rounded-2xl clay-sm p-4 space-y-1.5">
                <div className="flex justify-between text-sm"><span className="text-muted-foreground">Total cost</span><span className="font-semibold">Rs {totalCost.toLocaleString()}</span></div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Discount</span>
                  <div className="flex items-center gap-1"><span className="text-xs text-muted-foreground">Rs</span><input type="number" min="0" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} className="w-24 rounded-lg clay-sm px-2 py-1 text-right text-sm outline-none" /></div>
                </div>
                <div className="flex justify-between border-t border-border/40 pt-1.5"><span className="font-display font-semibold">Final cost</span><span className="font-display text-lg font-bold text-primary">Rs {finalCost.toLocaleString()}</span></div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Notes</label>
                <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none resize-none" />
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-5 py-2.5 text-sm font-semibold lift lift-hover disabled:opacity-60">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Create plan
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="rounded-2xl clay-sm px-5 py-2.5 text-sm font-semibold text-muted-foreground">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Plans list */}
      {loading ? (
        <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-2xl clay animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl clay p-10 text-center"><ClipboardList className="mx-auto h-10 w-10 text-primary/40" /><div className="mt-3 font-display font-semibold">No treatment plans</div></div>
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => {
            const meta = STATUS_META[p.status] ?? { label: p.status, tint: "clay-sm", icon: Circle };
            const isExpanded = expanded === p.id;
            const stepList = steps[p.id] ?? [];
            const completedSteps = stepList.filter((s) => s.status === "completed").length;
            const pct = stepList.length > 0 ? Math.round((completedSteps / stepList.length) * 100) : 0;
            return (
              <div key={p.id} className="rounded-3xl clay p-4">
                <button onClick={() => expand(p.id)} className="flex w-full flex-col gap-3 text-left sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 sm:flex-1 sm:min-w-0">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl clay-teal text-primary"><Stethoscope className="h-4 w-4" /></div>
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{p.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {p.patients?.profiles?.full_name ?? "Patient"}{p.doctors?.name ? ` • Dr. ${p.doctors.name}` : ""} • {format(parseISO(p.created_at), "MMM d, yyyy")}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-display font-bold text-primary">Rs {Number(p.final_cost).toLocaleString()}</div>
                      {stepList.length > 0 && <div className="text-xs text-muted-foreground">{completedSteps}/{stepList.length} steps</div>}
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${meta.tint}`}>{meta.label}</span>
                    {isExpanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                  </div>
                </button>

                {/* Progress bar */}
                {stepList.length > 0 && (
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-foreground/10">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                  </div>
                )}

                {/* Expanded steps */}
                {isExpanded && (
                  <div className="mt-4 border-t border-border/40 pt-4">
                    {/* Status actions */}
                    <div className="mb-3 flex flex-wrap gap-2">
                      {p.status === "proposed" && (
                        <>
                          <button onClick={() => updatePlanStatus(p.id, "approved")} className="rounded-2xl bg-violet-100 px-3 py-1.5 text-xs font-semibold text-violet-700">Approve</button>
                          <button onClick={() => updatePlanStatus(p.id, "in_progress")} className="rounded-2xl bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-700">Start treatment</button>
                          <button onClick={() => updatePlanStatus(p.id, "cancelled")} className="rounded-2xl bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700">Cancel</button>
                        </>
                      )}
                      {p.status === "approved" && (
                        <button onClick={() => updatePlanStatus(p.id, "in_progress")} className="rounded-2xl bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-700">Start treatment</button>
                      )}
                      {p.status === "in_progress" && (
                        <button onClick={() => updatePlanStatus(p.id, "cancelled")} className="rounded-2xl bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700">Cancel</button>
                      )}
                    </div>

                    {/* Steps timeline */}
                    <div className="space-y-2">
                      {stepList.map((st) => {
                        const stMeta = STEP_STATUS[st.status] ?? STEP_META.pending;
                        const StIcon = stMeta.icon;
                        return (
                          <div key={st.id} className="flex items-center gap-3 rounded-2xl clay-sm px-4 py-3">
                            <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${stMeta.tint}`}>
                              <StIcon className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-semibold">Step {st.step_number}: {st.title}</div>
                              <div className="text-xs text-muted-foreground">Rs {Number(st.cost).toLocaleString()}{st.completed_at ? ` • Done ${format(parseISO(st.completed_at), "MMM d")}` : ""}</div>
                            </div>
                            {st.status !== "completed" && st.status !== "skipped" && (
                              <div className="flex items-center gap-1">
                                <button onClick={() => updateStepStatus(st.id, "completed", p.id)} className="rounded-lg clay-mint px-2.5 py-1 text-xs font-semibold text-teal-700">Complete</button>
                                <button onClick={() => updateStepStatus(st.id, "skipped", p.id)} className="rounded-lg bg-foreground/10 px-2.5 py-1 text-xs font-semibold text-foreground/50">Skip</button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {stepList.length === 0 && <div className="py-4 text-center text-sm text-muted-foreground">No steps defined.</div>}
                    </div>

                    {/* Diagnosis & notes */}
                    {(p.diagnosis || p.notes) && (
                      <div className="mt-3 rounded-2xl clay-sm p-4 text-sm">
                        {p.diagnosis && <div className="mb-1"><span className="font-semibold">Diagnosis:</span> <span className="text-muted-foreground">{p.diagnosis}</span></div>}
                        {p.notes && <div><span className="font-semibold">Notes:</span> <span className="text-muted-foreground">{p.notes}</span></div>}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </PortalShell>
  );
}

const STEP_META = STEP_STATUS;
