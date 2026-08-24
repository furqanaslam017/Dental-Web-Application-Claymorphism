import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { useServerFn } from "@tanstack/react-start";
import { createPaymentPlan, payInstallment } from "@/lib/finance.functions";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import {
  Plus, Search, X, Loader2, Calendar, Check, CreditCard,
  Wallet, Clock, AlertCircle, User,
} from "lucide-react";

export const Route = createFileRoute("/portal/super-admin_/payment-plans")({
  head: () => ({
    meta: [
      { title: "Payment Plans — Verdant Dental" },
      { name: "description", content: "Manage patient installment plans." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PaymentPlansPage,
});

type Plan = {
  id: string;
  patient_id: string;
  total_amount: number;
  paid_amount: number;
  installment_count: number;
  installment_amount: number;
  frequency: string;
  next_due_date: string | null;
  status: string;
  description: string | null;
  patients: { profiles: { full_name: string; phone: string | null } | null } | null;
};

type Installment = {
  id: string;
  installment_number: number;
  amount: number;
  due_date: string;
  paid_date: string | null;
  status: string;
};

const emptyForm = {
  patient_id: "",
  total_amount: "",
  installment_count: "3",
  frequency: "monthly" as "weekly" | "biweekly" | "monthly",
  description: "",
  start_date: new Date().toISOString().slice(0, 10),
};

function PaymentPlansPage() {
  const guard = usePortalGuard(["admin", "superadmin", "receptionist"]);
  const createFn = useServerFn(createPaymentPlan);
  const payFn = useServerFn(payInstallment);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [patients, setPatients] = useState<{ id: string; profiles: { full_name: string; phone: string | null } | null }[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [expandedPlan, setExpandedPlan] = useState<string | null>(null);
  const [installments, setInstallments] = useState<Record<string, Installment[]>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const [pp, pat] = await Promise.all([
      supabase.from("payment_plans").select("id, patient_id, total_amount, paid_amount, installment_count, installment_amount, frequency, next_due_date, status, description, patients(profiles(full_name, phone))").order("created_at", { ascending: false }),
      supabase.from("patients").select("id, profiles(full_name, phone)").order("created_at", { ascending: false }).limit(200),
    ]);
    setPlans((pp.data as Plan[]) ?? []);
    setPatients((pat.data as any[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { if (guard.ok) void load(); }, [guard.ok, load]);
  if (!guard.ok) return null;

  const filtered = plans.filter((p) => {
    if (!q) return true;
    return (p.patients?.profiles?.full_name ?? "").toLowerCase().includes(q.toLowerCase());
  });

  const expandPlan = async (planId: string) => {
    if (expandedPlan === planId) { setExpandedPlan(null); return; }
    if (!installments[planId]) {
      const { data } = await supabase
        .from("payment_plan_installments")
        .select("id, installment_number, amount, due_date, paid_date, status")
        .eq("payment_plan_id", planId)
        .order("installment_number");
      setInstallments((prev) => ({ ...prev, [planId]: (data as Installment[]) ?? [] }));
    }
    setExpandedPlan(planId);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patient_id) return toast.error("Select a patient");
    const total = parseFloat(form.total_amount);
    if (isNaN(total) || total <= 0) return toast.error("Enter a valid total amount");
    const count = parseInt(form.installment_count);
    if (isNaN(count) || count < 1) return toast.error("Enter valid installment count");
    setSaving(true);
    try {
      await createFn({ data: { patient_id: form.patient_id, total_amount: total, installment_count: count, frequency: form.frequency, description: form.description || null, start_date: form.start_date } });
      toast.success("Payment plan created");
      setShowForm(false);
      setForm(emptyForm);
      void load();
    } catch (err) { toast.error((err as Error).message); }
    finally { setSaving(false); }
  };

  const payInstall = async (instId: string, method: string) => {
    try {
      await payFn({ data: { installment_id: instId, payment_method: method } });
      toast.success("Installment paid");
      if (expandedPlan) {
        const { data } = await supabase.from("payment_plan_installments").select("id, installment_number, amount, due_date, paid_date, status").eq("payment_plan_id", expandedPlan).order("installment_number");
        setInstallments((prev) => ({ ...prev, [expandedPlan]: (data as Installment[]) ?? [] }));
      }
      void load();
    } catch (err) { toast.error((err as Error).message); }
  };

  const activeCount = plans.filter((p) => p.status === "active").length;
  const totalReceivable = plans.filter((p) => p.status === "active").reduce((s, p) => s + (Number(p.total_amount) - Number(p.paid_amount)), 0);

  return (
    <PortalShell title="Payment Plans">
      {/* Stats */}
      <div className="mb-6 grid grid-cols-3 gap-3">
        <div className="rounded-3xl clay-teal p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Active Plans</div>
          <div className="mt-1 font-display text-2xl font-bold">{activeCount}</div>
        </div>
        <div className="rounded-3xl clay p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Total Plans</div>
          <div className="mt-1 font-display text-2xl font-bold">{plans.length}</div>
        </div>
        <div className="rounded-3xl clay-mint p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Receivable</div>
          <div className="mt-1 font-display text-2xl font-bold">Rs {totalReceivable.toLocaleString()}</div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 rounded-2xl clay-sm px-4 py-2.5 flex-1 sm:max-w-xs">
          <Search className="h-4 w-4 shrink-0 text-primary" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search patient…" className="flex-1 bg-transparent text-sm outline-none" />
        </div>
        <button onClick={() => setShowForm(true)} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-5 py-2.5 text-sm font-semibold lift lift-hover">
          <Plus className="h-4 w-4" /> New payment plan
        </button>
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4 backdrop-blur-sm" onClick={() => setShowForm(false)}>
          <div className="w-full max-w-md rounded-3xl bg-background p-6 shadow-xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div><h3 className="font-display text-xl font-semibold">New payment plan</h3><p className="mt-1 text-sm text-muted-foreground">Set up installments for a patient.</p></div>
              <button onClick={() => setShowForm(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full clay-sm"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Patient *</label>
                <select required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none">
                  <option value="">Select patient…</option>
                  {patients.map((p) => <option key={p.id} value={p.id}>{p.profiles?.full_name ?? "Unknown"}</option>)}
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Total amount (Rs) *</label>
                  <input required type="number" min="1" step="0.01" value={form.total_amount} onChange={(e) => setForm({ ...form, total_amount: e.target.value })} placeholder="50000" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Installments *</label>
                  <input required type="number" min="1" max="60" value={form.installment_count} onChange={(e) => setForm({ ...form, installment_count: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Frequency</label>
                  <select value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value as typeof form.frequency })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none">
                    <option value="weekly">Weekly</option><option value="biweekly">Bi-weekly</option><option value="monthly">Monthly</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Start date</label>
                  <input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
                </div>
              </div>
              {form.total_amount && form.installment_count && !isNaN(parseFloat(form.total_amount)) && parseInt(form.installment_count) > 0 && (
                <div className="rounded-2xl clay-teal px-4 py-3 text-sm">
                  <span className="font-semibold">Each installment: Rs {(parseFloat(form.total_amount) / parseInt(form.installment_count)).toFixed(2)}</span>
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Description</label>
                <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. Orthodontic treatment plan" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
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
        <div className="rounded-3xl clay p-10 text-center"><Wallet className="mx-auto h-10 w-10 text-primary/40" /><div className="mt-3 font-display font-semibold">No payment plans</div></div>
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => {
            const pct = p.total_amount > 0 ? Math.round((Number(p.paid_amount) / Number(p.total_amount)) * 100) : 0;
            const isExpanded = expandedPlan === p.id;
            const instList = installments[p.id] ?? [];
            return (
              <div key={p.id} className="rounded-3xl clay p-4">
                <button onClick={() => expandPlan(p.id)} className="flex w-full flex-col gap-3 text-left sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 sm:flex-1 sm:min-w-0">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl clay-teal text-sm font-bold text-primary">
                      {(p.patients?.profiles?.full_name ?? "?").charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{p.patients?.profiles?.full_name ?? "Patient"}</div>
                      <div className="text-xs text-muted-foreground">{p.description ?? "Payment plan"} • {p.installment_count} {p.frequency} installments</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-display font-bold text-primary">Rs {Number(p.paid_amount).toLocaleString()} / {Number(p.total_amount).toLocaleString()}</div>
                      <div className="text-xs text-muted-foreground capitalize">{p.status}</div>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold capitalize ${p.status === "active" ? "clay-teal" : p.status === "completed" ? "clay-mint" : "bg-secondary text-foreground/50"}`}>{p.status}</span>
                  </div>
                </button>
                {/* Progress bar */}
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-foreground/10">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                </div>

                {/* Expanded installments */}
                {isExpanded && (
                  <div className="mt-4 space-y-2 border-t border-border/40 pt-4">
                    {instList.map((inst) => {
                      const isOverdue = inst.status === "pending" && new Date(inst.due_date) < new Date();
                      return (
                        <div key={inst.id} className="flex flex-col gap-2 rounded-2xl clay-sm px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-bold ${inst.status === "paid" ? "clay-mint text-teal-700" : isOverdue ? "bg-rose-100 text-rose-600" : "clay-sm"}`}>
                              {inst.installment_number}
                            </div>
                            <div>
                              <div className="text-sm font-semibold">Rs {Number(inst.amount).toLocaleString()}</div>
                              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                {inst.status === "paid" && inst.paid_date ? <><Check className="h-3 w-3" /> Paid {format(parseISO(inst.paid_date), "MMM d")}</> :
                                  isOverdue ? <><AlertCircle className="h-3 w-3 text-rose-500" /> Overdue • due {format(parseISO(inst.due_date), "MMM d")}</> :
                                  <><Clock className="h-3 w-3" /> Due {format(parseISO(inst.due_date), "MMM d, yyyy")}</>}
                              </div>
                            </div>
                          </div>
                          {inst.status !== "paid" && (
                            <div className="flex items-center gap-2">
                              <select id={`method-${inst.id}`} className="rounded-lg clay-sm px-2 py-1.5 text-xs outline-none">
                                <option value="cash">Cash</option><option value="card">Card</option><option value="bank">Bank</option>
                              </select>
                              <button
                                onClick={() => payInstall(inst.id, (document.getElementById(`method-${inst.id}`) as HTMLSelectElement)?.value ?? "cash")}
                                className="inline-flex items-center gap-1 rounded-2xl clay-teal px-3 py-1.5 text-xs font-semibold"
                              >
                                <Check className="h-3 w-3" /> Mark paid
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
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
