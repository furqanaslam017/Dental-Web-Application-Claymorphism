import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { useServerFn } from "@tanstack/react-start";
import { createInsuranceClaim, updateInsuranceClaim } from "@/lib/finance.functions";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import {
  Plus, Search, X, Loader2, Check, Shield, Clock,
  FileText, Building2, AlertCircle,
} from "lucide-react";

export const Route = createFileRoute("/portal/super-admin_/insurance")({
  head: () => ({
    meta: [
      { title: "Insurance Claims — Verdant Dental" },
      { name: "description", content: "Manage patient insurance claims." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: InsuranceClaimsPage,
});

type Claim = {
  id: string;
  patient_id: string;
  invoice_id: string | null;
  provider_name: string;
  policy_number: string | null;
  claim_amount: number;
  approved_amount: number | null;
  status: string;
  submitted_date: string;
  resolved_date: string | null;
  notes: string | null;
  patients: { profiles: { full_name: string; phone: string | null } | null } | null;
};

const STATUS_META: Record<string, { label: string; tint: string }> = {
  submitted: { label: "Submitted", tint: "bg-sky-100 text-sky-700" },
  under_review: { label: "Under Review", tint: "bg-amber-100 text-amber-700" },
  approved: { label: "Approved", tint: "clay-mint text-teal-700" },
  partially_approved: { label: "Partially Approved", tint: "bg-violet-100 text-violet-700" },
  rejected: { label: "Rejected", tint: "bg-rose-100 text-rose-700" },
  paid: { label: "Paid", tint: "clay-teal" },
};

const emptyForm = {
  patient_id: "",
  provider_name: "",
  policy_number: "",
  claim_amount: "",
  notes: "",
};

function InsuranceClaimsPage() {
  const guard = usePortalGuard(["admin", "superadmin", "receptionist"]);
  const createFn = useServerFn(createInsuranceClaim);
  const updateFn = useServerFn(updateInsuranceClaim);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [patients, setPatients] = useState<{ id: string; profiles: { full_name: string; phone: string | null } | null }[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [resolving, setResolving] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [cl, pat] = await Promise.all([
      supabase.from("insurance_claims").select("id, patient_id, invoice_id, provider_name, policy_number, claim_amount, approved_amount, status, submitted_date, resolved_date, notes, patients(profiles(full_name, phone))").order("created_at", { ascending: false }),
      supabase.from("patients").select("id, profiles(full_name, phone)").order("created_at", { ascending: false }).limit(200),
    ]);
    setClaims((cl.data as Claim[]) ?? []);
    setPatients((pat.data as any[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { if (guard.ok) void load(); }, [guard.ok, load]);
  if (!guard.ok) return null;

  const filtered = claims.filter((c) => {
    if (statusFilter !== "all" && c.status !== statusFilter) return false;
    if (!q) return true;
    return c.provider_name.toLowerCase().includes(q.toLowerCase()) || (c.patients?.profiles?.full_name ?? "").toLowerCase().includes(q.toLowerCase()) || (c.policy_number ?? "").toLowerCase().includes(q.toLowerCase());
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patient_id) return toast.error("Select a patient");
    if (!form.provider_name.trim()) return toast.error("Provider name is required");
    const amount = parseFloat(form.claim_amount);
    if (isNaN(amount) || amount <= 0) return toast.error("Enter a valid claim amount");
    setSaving(true);
    try {
      await createFn({ data: { patient_id: form.patient_id, provider_name: form.provider_name.trim(), policy_number: form.policy_number || null, claim_amount: amount, notes: form.notes || null } });
      toast.success("Insurance claim submitted");
      setShowForm(false);
      setForm(emptyForm);
      void load();
    } catch (err) { toast.error((err as Error).message); }
    finally { setSaving(false); }
  };

  const resolve = async (id: string, status: string, approvedAmount: string) => {
    setResolving(id);
    try {
      const amt = approvedAmount ? parseFloat(approvedAmount) : null;
      await updateFn({ data: { id, status: status as any, approved_amount: amt } });
      toast.success(`Claim ${status.replace("_", " ")}`);
      void load();
    } catch (err) { toast.error((err as Error).message); }
    finally { setResolving(null); }
  };

  const pendingCount = claims.filter((c) => ["submitted", "under_review"].includes(c.status)).length;
  const pendingAmount = claims.filter((c) => ["submitted", "under_review"].includes(c.status)).reduce((s, c) => s + Number(c.claim_amount), 0);
  const approvedAmount = claims.filter((c) => ["approved", "partially_approved", "paid"].includes(c.status)).reduce((s, c) => s + Number(c.approved_amount ?? c.claim_amount), 0);

  return (
    <PortalShell title="Insurance Claims">
      {/* Stats */}
      <div className="mb-6 grid grid-cols-3 gap-3">
        <div className="rounded-3xl clay-teal p-4"><div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Pending</div><div className="mt-1 font-display text-2xl font-bold">{pendingCount}</div></div>
        <div className="rounded-3xl clay p-4"><div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Claimed Amount</div><div className="mt-1 font-display text-2xl font-bold">Rs {pendingAmount.toLocaleString()}</div></div>
        <div className="rounded-3xl clay-mint p-4"><div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Approved</div><div className="mt-1 font-display text-2xl font-bold">Rs {approvedAmount.toLocaleString()}</div></div>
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
            <Plus className="h-4 w-4" /> New claim
          </button>
        </div>
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4 backdrop-blur-sm" onClick={() => setShowForm(false)}>
          <div className="w-full max-w-md rounded-3xl bg-background p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div><h3 className="font-display text-xl font-semibold">New insurance claim</h3></div>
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
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Insurance provider *</label>
                <input required value={form.provider_name} onChange={(e) => setForm({ ...form, provider_name: e.target.value })} placeholder="e.g. Jubilee Health Insurance" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Policy number</label>
                  <input value={form.policy_number} onChange={(e) => setForm({ ...form, policy_number: e.target.value })} placeholder="Optional" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Claim amount (Rs) *</label>
                  <input required type="number" min="0" step="0.01" value={form.claim_amount} onChange={(e) => setForm({ ...form, claim_amount: e.target.value })} placeholder="15000" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Notes</label>
                <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} placeholder="Treatment details for claim…" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none resize-none" />
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-5 py-2.5 text-sm font-semibold lift lift-hover disabled:opacity-60">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Submit claim
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="rounded-2xl clay-sm px-5 py-2.5 text-sm font-semibold text-muted-foreground">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Claims list */}
      {loading ? (
        <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-2xl clay animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl clay p-10 text-center"><Shield className="mx-auto h-10 w-10 text-primary/40" /><div className="mt-3 font-display font-semibold">No insurance claims</div></div>
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => {
            const meta = STATUS_META[c.status] ?? { label: c.status, tint: "clay-sm" };
            const isPending = ["submitted", "under_review"].includes(c.status);
            return (
              <div key={c.id} className="rounded-3xl clay p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3 sm:flex-1 sm:min-w-0">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl clay-sm text-primary"><Building2 className="h-4 w-4" /></div>
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{c.provider_name}</div>
                      <div className="text-xs text-muted-foreground">{c.patients?.profiles?.full_name ?? "Patient"}{c.policy_number ? ` • Policy: ${c.policy_number}` : ""}</div>
                      <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" /> Submitted {format(parseISO(c.submitted_date), "MMM d, yyyy")}
                        {c.resolved_date && ` • Resolved ${format(parseISO(c.resolved_date), "MMM d")}`}
                      </div>
                      {c.notes && <div className="mt-1 text-xs text-muted-foreground">{c.notes}</div>}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-display font-bold text-primary">Rs {Number(c.claim_amount).toLocaleString()}</div>
                      {c.approved_amount != null && c.approved_amount !== c.claim_amount && (
                        <div className="text-xs text-muted-foreground">Approved: Rs {Number(c.approved_amount).toLocaleString()}</div>
                      )}
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${meta.tint}`}>{meta.label}</span>
                  </div>
                </div>

                {/* Resolution actions */}
                {isPending && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/40 pt-3">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Approved amount"
                      id={`approved-${c.id}`}
                      className="w-32 rounded-lg clay-sm px-3 py-1.5 text-xs outline-none"
                    />
                    <button onClick={() => resolve(c.id, "approved", (document.getElementById(`approved-${c.id}`) as HTMLInputElement)?.value ?? "")} disabled={resolving === c.id} className="rounded-2xl clay-mint px-3 py-1.5 text-xs font-semibold text-teal-700">
                      Approve
                    </button>
                    <button onClick={() => resolve(c.id, "partially_approved", (document.getElementById(`approved-${c.id}`) as HTMLInputElement)?.value ?? "")} disabled={resolving === c.id} className="rounded-2xl bg-violet-100 px-3 py-1.5 text-xs font-semibold text-violet-700">
                      Partial
                    </button>
                    <button onClick={() => resolve(c.id, "under_review", "")} disabled={resolving === c.id} className="rounded-2xl bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-700">
                      Review
                    </button>
                    <button onClick={() => resolve(c.id, "rejected", "")} disabled={resolving === c.id} className="rounded-2xl bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700">
                      Reject
                    </button>
                    <button onClick={() => resolve(c.id, "paid", (document.getElementById(`approved-${c.id}`) as HTMLInputElement)?.value ?? "")} disabled={resolving === c.id} className="rounded-2xl clay-teal px-3 py-1.5 text-xs font-semibold">
                      Mark paid
                    </button>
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
