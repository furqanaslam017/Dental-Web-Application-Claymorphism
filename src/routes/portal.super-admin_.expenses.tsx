import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { useServerFn } from "@tanstack/react-start";
import { createExpense, updateExpense, deleteExpense } from "@/lib/finance.functions";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Plus, Search, Pencil, Trash2, X, Loader2, Save,
  TrendingDown, Building2, Zap, Wrench, Users, Package, Receipt,
} from "lucide-react";

export const Route = createFileRoute("/portal/super-admin_/expenses")({
  head: () => ({
    meta: [
      { title: "Expenses — Verdant Dental" },
      { name: "description", content: "Track and manage clinic expenses." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ExpensesPage,
});

type Expense = {
  id: string;
  category: string;
  description: string;
  amount: number;
  expense_date: string;
  payment_method: string | null;
  vendor: string | null;
  status: string;
};

const CATEGORIES = [
  { id: "rent", label: "Rent", icon: Building2 },
  { id: "utilities", label: "Utilities", icon: Zap },
  { id: "supplies", label: "Supplies", icon: Package },
  { id: "maintenance", label: "Maintenance", icon: Wrench },
  { id: "salaries", label: "Salaries", icon: Users },
  { id: "general", label: "General", icon: Receipt },
];

const emptyForm = {
  category: "general",
  description: "",
  amount: "",
  expense_date: new Date().toISOString().slice(0, 10),
  payment_method: "cash",
  vendor: "",
};

function ExpensesPage() {
  const guard = usePortalGuard(["admin", "superadmin"]);
  const createFn = useServerFn(createExpense);
  const updateFn = useServerFn(updateExpense);
  const deleteFn = useServerFn(deleteExpense);
  const [rows, setRows] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("expenses")
      .select("id, category, description, amount, expense_date, payment_method, vendor, status")
      .order("expense_date", { ascending: false })
      .limit(200);
    setRows((data as Expense[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { if (guard.ok) void load(); }, [guard.ok, load]);
  if (!guard.ok) return null;

  const filtered = rows.filter((r) => {
    if (catFilter !== "all" && r.category !== catFilter) return false;
    if (!q) return true;
    return r.description.toLowerCase().includes(q.toLowerCase()) || (r.vendor ?? "").toLowerCase().includes(q.toLowerCase());
  });

  const total = filtered.reduce((s, r) => s + Number(r.amount), 0);

  const openAdd = () => { setEditing(null); setForm(emptyForm); setShowForm(true); };
  const openEdit = (r: Expense) => {
    setEditing(r);
    setForm({
      category: r.category,
      description: r.description,
      amount: String(r.amount),
      expense_date: r.expense_date,
      payment_method: r.payment_method ?? "cash",
      vendor: r.vendor ?? "",
    });
    setShowForm(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description.trim()) return toast.error("Description is required");
    const amount = parseFloat(form.amount);
    if (isNaN(amount) || amount < 0) return toast.error("Enter a valid amount");
    setSaving(true);
    try {
      if (editing) {
        await updateFn({ data: { id: editing.id, category: form.category, description: form.description.trim(), amount, expense_date: form.expense_date, payment_method: form.payment_method, vendor: form.vendor || null } });
        toast.success("Expense updated");
      } else {
        await createFn({ data: { category: form.category, description: form.description.trim(), amount, expense_date: form.expense_date, payment_method: form.payment_method, vendor: form.vendor || null } });
        toast.success("Expense added");
      }
      setShowForm(false);
      void load();
    } catch (err) { toast.error((err as Error).message); }
    finally { setSaving(false); }
  };

  const remove = async (r: Expense) => {
    if (!confirm(`Delete "${r.description}"?`)) return;
    try { await deleteFn({ data: { id: r.id } }); toast.success("Expense deleted"); setRows((prev) => prev.filter((x) => x.id !== r.id)); }
    catch (err) { toast.error((err as Error).message); }
  };

  return (
    <PortalShell title="Expenses">
      {/* Stats */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-3xl clay p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Total</div>
          <div className="mt-1 font-display text-xl font-bold sm:text-2xl">Rs {total.toLocaleString()}</div>
        </div>
        {CATEGORIES.slice(0, 3).map((c) => {
          const sum = filtered.filter((r) => r.category === c.id).reduce((s, r) => s + Number(r.amount), 0);
          return (
            <div key={c.id} className="rounded-3xl clay-sm p-4">
              <div className="flex items-center gap-1.5">
                <c.icon className="h-3.5 w-3.5 text-primary" />
                <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">{c.label}</div>
              </div>
              <div className="mt-1 font-display text-xl font-bold sm:text-2xl">Rs {sum.toLocaleString()}</div>
            </div>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setCatFilter("all")} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${catFilter === "all" ? "clay-teal" : "clay-sm text-foreground/70"}`}>All</button>
          {CATEGORIES.map((c) => (
            <button key={c.id} onClick={() => setCatFilter(c.id)} className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ${catFilter === c.id ? "clay-teal" : "clay-sm text-foreground/70"}`}>
              <c.icon className="h-3 w-3" /> {c.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-2xl clay-sm px-4 py-2.5 flex-1 sm:max-w-xs">
            <Search className="h-4 w-4 shrink-0 text-primary" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="flex-1 bg-transparent text-sm outline-none" />
          </div>
          <button onClick={openAdd} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-4 py-2.5 text-sm font-semibold lift lift-hover">
            <Plus className="h-4 w-4" /> Add
          </button>
        </div>
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4 backdrop-blur-sm" onClick={() => setShowForm(false)}>
          <div className="w-full max-w-md rounded-3xl bg-background p-6 shadow-xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-display text-xl font-semibold">{editing ? "Edit expense" : "Add expense"}</h3>
              <button onClick={() => setShowForm(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full clay-sm"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={save} className="mt-5 space-y-4">
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Category</label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((c) => (
                    <button key={c.id} type="button" onClick={() => setForm({ ...form, category: c.id })} className={`inline-flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-semibold ${form.category === c.id ? "clay-teal ring-2 ring-primary" : "clay-sm"}`}>
                      <c.icon className="h-3.5 w-3.5" /> {c.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Description *</label>
                <input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. Monthly electricity bill" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Amount (Rs) *</label>
                  <input required type="number" min="0" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="5000" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Date</label>
                  <input type="date" value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Vendor</label>
                  <input value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} placeholder="Optional" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Payment</label>
                  <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none">
                    <option value="cash">Cash</option><option value="card">Card</option><option value="bank">Bank</option><option value="cheque">Cheque</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-5 py-2.5 text-sm font-semibold lift lift-hover disabled:opacity-60">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {editing ? "Save" : "Add expense"}
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="rounded-2xl clay-sm px-5 py-2.5 text-sm font-semibold text-muted-foreground">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-2xl clay animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl clay p-10 text-center"><TrendingDown className="mx-auto h-10 w-10 text-primary/40" /><div className="mt-3 font-display font-semibold">No expenses found</div></div>
      ) : (
        <div className="space-y-2">
          {filtered.map((r) => {
            const cat = CATEGORIES.find((c) => c.id === r.category);
            const Icon = cat?.icon ?? Receipt;
            return (
              <div key={r.id} className="flex flex-col gap-3 rounded-2xl clay-sm px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3 sm:flex-1 sm:min-w-0">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl clay-sm text-primary"><Icon className="h-4 w-4" /></div>
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{r.description}</div>
                    <div className="text-xs text-muted-foreground">{cat?.label ?? r.category}{r.vendor ? ` • ${r.vendor}` : ""} • {format(new Date(r.expense_date), "MMM d, yyyy")}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-display font-bold text-primary">Rs {Number(r.amount).toLocaleString()}</span>
                  <button onClick={() => openEdit(r)} className="grid h-8 w-8 place-items-center rounded-xl clay-sm"><Pencil className="h-3.5 w-3.5" /></button>
                  <button onClick={() => remove(r)} className="grid h-8 w-8 place-items-center rounded-xl bg-rose-50 text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </PortalShell>
  );
}
