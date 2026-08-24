import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { toast } from "sonner";
import { format, parseISO, isBefore, addDays } from "date-fns";
import {
  Plus, Search, X, Loader2, Save, Pencil, Trash2, Package,
  AlertTriangle, TrendingDown, TrendingUp, Building2, ShoppingCart,
  ChevronDown, ChevronUp, Download,
} from "lucide-react";

export const Route = createFileRoute("/portal/super-admin_/inventory")({
  head: () => ({
    meta: [
      { title: "Inventory — Verdant Dental" },
      { name: "description", content: "Dental supplies stock tracking and management." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: InventoryPage,
});

type Item = {
  id: string;
  name: string;
  sku: string | null;
  category: string;
  unit: string;
  quantity: number;
  reorder_level: number;
  unit_cost: number;
  barcode: string | null;
  supplier_id: string | null;
  expiry_date: string | null;
  location: string | null;
  is_active: boolean;
  suppliers: { name: string } | null;
};

type Supplier = {
  id: string;
  name: string;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
};

const CATEGORIES = [
  { id: "anesthetic", label: "Anesthetic" },
  { id: "filling", label: "Filling Material" },
  { id: "impression", label: "Impression Material" },
  { id: "instruments", label: "Instruments" },
  { id: "consumables", label: "Consumables" },
  { id: "hygiene", label: "Hygiene" },
  { id: "general", label: "General" },
];

const UNITS = ["piece", "box", "pack", "ml", "g", "set"];

const emptyForm = {
  name: "",
  sku: "",
  barcode: "",
  category: "general",
  unit: "piece",
  quantity: "0",
  reorder_level: "5",
  unit_cost: "0",
  supplier_id: "",
  expiry_date: "",
  location: "",
};

function InventoryPage() {
  const guard = usePortalGuard(["admin", "superadmin"]);
  const [items, setItems] = useState<Item[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out" | "expiring">("all");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [supplierForm, setSupplierForm] = useState({ name: "", contact_person: "", phone: "", email: "" });
  const [tab, setTab] = useState<"items" | "suppliers">("items");

  const load = useCallback(async () => {
    setLoading(true);
    const [it, sup] = await Promise.all([
      supabase.from("inventory_items").select("id, name, sku, barcode, category, unit, quantity, reorder_level, unit_cost, supplier_id, expiry_date, location, is_active, suppliers(name)").order("name"),
      supabase.from("suppliers").select("id, name, contact_person, phone, email").order("name"),
    ]);
    setItems((it.data as Item[]) ?? []);
    setSuppliers((sup.data as Supplier[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { if (guard.ok) void load(); }, [guard.ok, load]);
  if (!guard.ok) return null;

  const lowStock = items.filter((i) => i.quantity <= i.reorder_level && i.quantity > 0);
  const outOfStock = items.filter((i) => i.quantity <= 0);
  const expiringSoon = items.filter((i) => {
    if (!i.expiry_date) return false;
    return isBefore(parseISO(i.expiry_date), addDays(new Date(), 30));
  });

  const filtered = items.filter((i) => {
    if (catFilter !== "all" && i.category !== catFilter) return false;
    if (stockFilter === "low" && !(i.quantity <= i.reorder_level && i.quantity > 0)) return false;
    if (stockFilter === "out" && i.quantity > 0) return false;
    if (stockFilter === "expiring" && !expiringSoon.includes(i)) return false;
    if (!q) return true;
    return i.name.toLowerCase().includes(q.toLowerCase()) || (i.sku ?? "").toLowerCase().includes(q.toLowerCase());
  });

  const totalValue = items.reduce((s, i) => s + Number(i.unit_cost) * Number(i.quantity), 0);

  const openAdd = () => { setEditing(null); setForm(emptyForm); setShowForm(true); };
  const openEdit = (it: Item) => {
    setEditing(it);
    setForm({
      name: it.name,
      sku: it.sku ?? "",
      category: it.category,
      unit: it.unit,
      quantity: String(it.quantity),
      reorder_level: String(it.reorder_level),
      unit_cost: String(it.unit_cost),
      barcode: it.barcode ?? "",
      supplier_id: it.supplier_id ?? "",
      expiry_date: it.expiry_date ?? "",
      location: it.location ?? "",
    });
    setShowForm(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("Name is required");
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        sku: form.sku || null,
        category: form.category,
        unit: form.unit,
        quantity: parseFloat(form.quantity) || 0,
        reorder_level: parseFloat(form.reorder_level) || 0,
        unit_cost: parseFloat(form.unit_cost) || 0,
        barcode: form.barcode || null,
        supplier_id: form.supplier_id || null,
        expiry_date: form.expiry_date || null,
        location: form.location || null,
      };
      if (editing) {
        const { error } = await supabase.from("inventory_items").update(payload).eq("id", editing.id);
        if (error) throw error;
        toast.success("Item updated");
      } else {
        const { error } = await supabase.from("inventory_items").insert(payload);
        if (error) throw error;
        toast.success("Item added");
      }
      setShowForm(false);
      void load();
    } catch (err) { toast.error((err as Error).message); }
    finally { setSaving(false); }
  };

  const remove = async (it: Item) => {
    if (!confirm(`Delete "${it.name}"?`)) return;
    try { await supabase.from("inventory_items").delete().eq("id", it.id); toast.success("Item deleted"); setItems((prev) => prev.filter((x) => x.id !== it.id)); }
    catch (err) { toast.error((err as Error).message); }
  };

  const adjustStock = async (it: Item, delta: number) => {
    const newQty = Math.max(0, Number(it.quantity) + delta);
    try {
      await supabase.from("inventory_items").update({ quantity: newQty }).eq("id", it.id);
      await supabase.from("stock_movements").insert({
        item_id: it.id,
        move_type: delta > 0 ? "in" : "out",
        quantity: Math.abs(delta),
        reason: delta > 0 ? "Manual stock in" : "Manual stock out",
        reference: "manual",
      });
      toast.success(`Stock ${delta > 0 ? "increased" : "decreased"}`);
      void load();
    } catch (err) { toast.error((err as Error).message); }
  };

  const saveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierForm.name.trim()) return toast.error("Supplier name required");
    try {
      const { error } = await supabase.from("suppliers").insert({
        name: supplierForm.name.trim(),
        contact_person: supplierForm.contact_person || null,
        phone: supplierForm.phone || null,
        email: supplierForm.email || null,
      });
      if (error) throw error;
      toast.success("Supplier added");
      setShowSupplierForm(false);
      setSupplierForm({ name: "", contact_person: "", phone: "", email: "" });
      void load();
    } catch (err) { toast.error((err as Error).message); }
  };

  return (
    <PortalShell title="Inventory">
      {/* Stats */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-3xl clay-teal p-4"><div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Total Items</div><div className="mt-1 font-display text-2xl font-bold">{items.length}</div></div>
        <div className="rounded-3xl clay p-4"><div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Stock Value</div><div className="mt-1 font-display text-2xl font-bold">Rs {totalValue.toLocaleString()}</div></div>
        <div className="rounded-3xl bg-amber-100 p-4"><div className="flex items-center gap-1.5"><AlertTriangle className="h-3.5 w-3.5 text-amber-600" /><div className="text-xs font-semibold uppercase tracking-wider text-amber-700">Low Stock</div></div><div className="mt-1 font-display text-2xl font-bold text-amber-700">{lowStock.length}</div></div>
        <div className="rounded-3xl bg-rose-100 p-4"><div className="flex items-center gap-1.5"><Package className="h-3.5 w-3.5 text-rose-600" /><div className="text-xs font-semibold uppercase tracking-wider text-rose-700">Out of Stock</div></div><div className="mt-1 font-display text-2xl font-bold text-rose-700">{outOfStock.length}</div></div>
      </div>

      {/* Expiring alert */}
      {expiringSoon.length > 0 && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span><strong>{expiringSoon.length}</strong> item(s) expiring within 30 days</span>
        </div>
      )}

      {/* Tabs */}
      <div className="mb-4 flex gap-2">
        <button onClick={() => setTab("items")} className={`rounded-full px-4 py-1.5 text-xs font-semibold ${tab === "items" ? "clay-teal" : "clay-sm text-foreground/70"}`}>Items</button>
        <button onClick={() => setTab("suppliers")} className={`rounded-full px-4 py-1.5 text-xs font-semibold ${tab === "suppliers" ? "clay-teal" : "clay-sm text-foreground/70"}`}>Suppliers</button>
      </div>

      {tab === "items" ? (
        <>
          {/* Toolbar */}
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setStockFilter("all")} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${stockFilter === "all" ? "clay-teal" : "clay-sm text-foreground/70"}`}>All</button>
              <button onClick={() => setStockFilter("low")} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${stockFilter === "low" ? "bg-amber-200 text-amber-800" : "clay-sm text-foreground/70"}`}>Low Stock</button>
              <button onClick={() => setStockFilter("out")} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${stockFilter === "out" ? "bg-rose-200 text-rose-800" : "clay-sm text-foreground/70"}`}>Out</button>
              <button onClick={() => setStockFilter("expiring")} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${stockFilter === "expiring" ? "bg-amber-200 text-amber-800" : "clay-sm text-foreground/70"}`}>Expiring</button>
            </div>
            <div className="flex items-center gap-2">
              <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-2xl clay-sm px-3 py-2 text-xs outline-none">
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
              <div className="flex items-center gap-2 rounded-2xl clay-sm px-4 py-2 flex-1 sm:max-w-xs">
                <Search className="h-4 w-4 shrink-0 text-primary" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="flex-1 bg-transparent text-sm outline-none" />
              </div>
              <button onClick={openAdd} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-4 py-2 text-sm font-semibold lift lift-hover">
                <Plus className="h-4 w-4" /> Add
              </button>
            </div>
          </div>

          {/* Items list */}
          {loading ? (
            <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-2xl clay animate-pulse" />)}</div>
          ) : filtered.length === 0 ? (
            <div className="rounded-3xl clay p-10 text-center"><Package className="mx-auto h-10 w-10 text-primary/40" /><div className="mt-3 font-display font-semibold">No items found</div></div>
          ) : (
            <div className="space-y-2">
              {filtered.map((it) => {
                const isLow = it.quantity <= it.reorder_level && it.quantity > 0;
                const isOut = it.quantity <= 0;
                const isExpiring = it.expiry_date && isBefore(parseISO(it.expiry_date), addDays(new Date(), 30));
                const cat = CATEGORIES.find((c) => c.id === it.category);
                return (
                  <div key={it.id} className="flex flex-col gap-3 rounded-2xl clay-sm px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3 sm:flex-1 sm:min-w-0">
                      <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${isOut ? "bg-rose-100 text-rose-600" : isLow ? "bg-amber-100 text-amber-600" : "clay-sm text-primary"}`}>
                        <Package className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-semibold">{it.name}</span>
                          {isLow && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">Low</span>}
                          {isOut && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">Out</span>}
                          {isExpiring && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">Expiring</span>}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {cat?.label ?? it.category}{it.sku ? ` • SKU: ${it.sku}` : ""}{it.suppliers?.name ? ` • ${it.suppliers.name}` : ""}
                          {it.expiry_date && ` • Exp: ${format(parseISO(it.expiry_date), "MMM d, yyyy")}`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {/* Stock controls */}
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => adjustStock(it, -1)} className="grid h-7 w-7 place-items-center rounded-lg clay-sm"><TrendingDown className="h-3 w-3" /></button>
                        <div className="min-w-[60px] text-center">
                          <div className="font-display font-bold">{Number(it.quantity)} <span className="text-xs font-normal text-muted-foreground">{it.unit}</span></div>
                          <div className="text-[10px] text-muted-foreground">Rs {Number(it.unit_cost).toLocaleString()}/{it.unit}</div>
                        </div>
                        <button onClick={() => adjustStock(it, 1)} className="grid h-7 w-7 place-items-center rounded-lg clay-sm"><TrendingUp className="h-3 w-3" /></button>
                      </div>
                      <button onClick={() => openEdit(it)} className="grid h-8 w-8 place-items-center rounded-xl clay-sm"><Pencil className="h-3.5 w-3.5" /></button>
                      <button onClick={() => remove(it)} className="grid h-8 w-8 place-items-center rounded-xl bg-rose-50 text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          {/* Suppliers tab */}
          <div className="mb-4 flex justify-end">
            <button onClick={() => setShowSupplierForm(true)} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-4 py-2 text-sm font-semibold lift lift-hover">
              <Plus className="h-4 w-4" /> Add supplier
            </button>
          </div>
          {suppliers.length === 0 ? (
            <div className="rounded-3xl clay p-10 text-center"><Building2 className="mx-auto h-10 w-10 text-primary/40" /><div className="mt-3 font-display font-semibold">No suppliers yet</div></div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {suppliers.map((s) => (
                <div key={s.id} className="rounded-3xl clay p-4">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl clay-teal text-primary"><Building2 className="h-4 w-4" /></div>
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{s.name}</div>
                      {s.contact_person && <div className="text-xs text-muted-foreground">{s.contact_person}</div>}
                    </div>
                  </div>
                  <div className="mt-3 space-y-1 text-sm text-muted-foreground">
                    {s.phone && <div>📞 {s.phone}</div>}
                    {s.email && <div>✉️ {s.email}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Item form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4 backdrop-blur-sm" onClick={() => setShowForm(false)}>
          <div className="w-full max-w-md rounded-3xl bg-background p-6 shadow-xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-display text-xl font-semibold">{editing ? "Edit item" : "Add item"}</h3>
              <button onClick={() => setShowForm(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full clay-sm"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={save} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Name *</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Composite resin" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">SKU</label>
                  <input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="Optional" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Category</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none">
                    {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Quantity</label>
                  <input type="number" min="0" step="0.01" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Reorder at</label>
                  <input type="number" min="0" step="0.01" value={form.reorder_level} onChange={(e) => setForm({ ...form, reorder_level: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Unit</label>
                  <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none">
                    {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Unit cost (Rs)</label>
                  <input type="number" min="0" step="0.01" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Barcode</label>
                  <input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} placeholder="Optional" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Supplier</label>
                  <select value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none">
                    <option value="">None</option>
                    {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Expiry date</label>
                  <input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Location</label>
                <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="e.g. Shelf A-3" className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-5 py-2.5 text-sm font-semibold lift lift-hover disabled:opacity-60">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {editing ? "Save" : "Add item"}
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="rounded-2xl clay-sm px-5 py-2.5 text-sm font-semibold text-muted-foreground">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supplier form modal */}
      {showSupplierForm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4 backdrop-blur-sm" onClick={() => setShowSupplierForm(false)}>
          <div className="w-full max-w-sm rounded-3xl bg-background p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-display text-xl font-semibold">Add supplier</h3>
              <button onClick={() => setShowSupplierForm(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full clay-sm"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={saveSupplier} className="mt-5 space-y-4">
              <div><label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Name *</label><input required value={supplierForm.name} onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" /></div>
              <div><label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Contact person</label><input value={supplierForm.contact_person} onChange={(e) => setSupplierForm({ ...supplierForm, contact_person: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" /></div>
              <div><label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Phone</label><input value={supplierForm.phone} onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" /></div>
              <div><label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Email</label><input type="email" value={supplierForm.email} onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })} className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" /></div>
              <button type="submit" className="inline-flex items-center gap-2 rounded-2xl clay-teal px-5 py-2.5 text-sm font-semibold lift lift-hover"><Save className="h-4 w-4" /> Add supplier</button>
            </form>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
