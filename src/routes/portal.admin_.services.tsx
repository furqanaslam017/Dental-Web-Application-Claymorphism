import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { ServiceIcon } from "@/components/site/ServiceIcon";
import { toast } from "sonner";
import {
  Plus, Search, Pencil, Trash2, Eye, EyeOff, X, Loader2,
  Stethoscope, DollarSign, ArrowUp, ArrowDown, Save,
} from "lucide-react";

export const Route = createFileRoute("/portal/admin_/services")({
  head: () => ({
    meta: [
      { title: "Service Catalogue — Verdant Dental" },
      { name: "description", content: "Manage dental services, pricing, and visibility." },
    ],
  }),
  component: ServicesPage,
});

type Service = {
  id: string;
  title: string;
  short_description: string | null;
  description: string | null;
  price_min: number | null;
  price_max: number | null;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
};

const ICON_OPTIONS = [
  "Sparkles", "Sun", "Anchor", "AlignJustify", "Activity", "LifeBuoy", "Baby", "Gem",
];

const emptyForm = {
  title: "",
  short_description: "",
  description: "",
  price_min: "",
  price_max: "",
  icon: "Sparkles",
};

function ServicesPage() {
  const guard = usePortalGuard(["admin", "superadmin"]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("services")
      .select("id, title, short_description, description, price_min, price_max, icon, sort_order, is_active")
      .order("sort_order");
    setServices((data as Service[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (guard.ok) void load();
  }, [guard.ok, load]);

  if (!guard.ok) return null;

  const filtered = services.filter(
    (s) => !q || s.title.toLowerCase().includes(q.toLowerCase()) || (s.short_description ?? "").toLowerCase().includes(q.toLowerCase()),
  );

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEdit = (s: Service) => {
    setEditing(s);
    setForm({
      title: s.title,
      short_description: s.short_description ?? "",
      description: s.description ?? "",
      price_min: s.price_min != null ? String(s.price_min) : "",
      price_max: s.price_max ? String(s.price_max) : "",
      icon: s.icon ?? "Sparkles",
    });
    setShowForm(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error("Title is required");
    const priceMin = parseFloat(form.price_min);
    if (isNaN(priceMin)) return toast.error("Minimum price must be a number");
    const priceMax = form.price_max ? parseFloat(form.price_max) : null;

    setSaving(true);
    try {
      if (editing) {
        const { error } = await supabase
          .from("services")
          .update({
            title: form.title.trim(),
            short_description: form.short_description.trim() || null,
            description: form.description.trim() || null,
            price_min: priceMin,
            price_max: priceMax,
            icon: form.icon,
          })
          .eq("id", editing.id);
        if (error) throw new Error(error.message);
        toast.success("Service updated");
      } else {
        const maxOrder = services.length > 0 ? Math.max(...services.map((s) => s.sort_order)) : -1;
        const { error } = await supabase
          .from("services")
          .insert({
            id: crypto.randomUUID(),
            title: form.title.trim(),
            short_description: form.short_description.trim() || null,
            description: form.description.trim() || null,
            price_min: priceMin,
            price_max: priceMax,
            icon: form.icon,
            sort_order: maxOrder + 1,
            is_active: true,
          });
        if (error) throw new Error(error.message);
        toast.success("Service added");
      }
      setShowForm(false);
      void load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (s: Service) => {
    const { error } = await supabase.from("services").update({ is_active: !s.is_active }).eq("id", s.id);
    if (error) return toast.error(error.message);
    setServices((list) => list.map((x) => (x.id === s.id ? { ...x, is_active: !x.is_active } : x)));
  };

  const deleteService = async (s: Service) => {
    if (!confirm(`Delete "${s.title}"? This cannot be undone.`)) return;
    const { error } = await supabase.from("services").delete().eq("id", s.id);
    if (error) return toast.error(error.message);
    setServices((list) => list.filter((x) => x.id !== s.id));
    toast.success("Service deleted");
  };

  const moveService = async (s: Service, dir: -1 | 1) => {
    const idx = services.findIndex((x) => x.id === s.id);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= services.length) return;
    const other = services[swapIdx];
    await Promise.all([
      supabase.from("services").update({ sort_order: other.sort_order }).eq("id", s.id),
      supabase.from("services").update({ sort_order: s.sort_order }).eq("id", other.id),
    ]);
    setServices((prev) => {
      const next = [...prev];
      next[idx] = { ...s, sort_order: other.sort_order };
      next[swapIdx] = { ...other, sort_order: s.sort_order };
      return next.sort((a, b) => a.sort_order - b.sort_order);
    });
  };

  const activeCount = services.filter((s) => s.is_active).length;

  return (
    <PortalShell title="Service Catalogue">
      {/* Stats bar */}
      <div className="mb-6 grid grid-cols-3 gap-3">
        <div className="rounded-3xl clay-teal p-4 sm:p-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Total</div>
          <div className="mt-1 font-display text-2xl font-semibold sm:text-3xl">{services.length}</div>
        </div>
        <div className="rounded-3xl clay-mint p-4 sm:p-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Active</div>
          <div className="mt-1 font-display text-2xl font-semibold sm:text-3xl">{activeCount}</div>
        </div>
        <div className="rounded-3xl clay p-4 sm:p-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Hidden</div>
          <div className="mt-1 font-display text-2xl font-semibold sm:text-3xl">{services.length - activeCount}</div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 rounded-2xl clay-sm px-4 py-2.5 flex-1 sm:max-w-xs">
          <Search className="h-4 w-4 shrink-0 text-primary" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search services…"
            className="flex-1 bg-transparent text-sm outline-none"
          />
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-2 rounded-2xl clay-teal px-5 py-2.5 text-sm font-semibold lift lift-hover"
        >
          <Plus className="h-4 w-4" /> Add service
        </button>
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4 backdrop-blur-sm" onClick={() => setShowForm(false)}>
          <div className="w-full max-w-lg rounded-3xl bg-background p-6 shadow-xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-semibold">{editing ? "Edit service" : "Add a new service"}</h3>
                <p className="mt-1 text-sm text-muted-foreground">Configure the details shown to patients on the website and booking page.</p>
              </div>
              <button onClick={() => setShowForm(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full clay-sm">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={save} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Teeth Whitening"
                  className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Short description</label>
                <input
                  value={form.short_description}
                  onChange={(e) => setForm({ ...form, short_description: e.target.value })}
                  placeholder="One-line summary shown on cards"
                  className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Full description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Detailed description for the services page"
                  rows={3}
                  className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none resize-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Min price ($) *</label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.price_min}
                    onChange={(e) => setForm({ ...form, price_min: e.target.value })}
                    placeholder="60"
                    className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Max price ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.price_max}
                    onChange={(e) => setForm({ ...form, price_max: e.target.value })}
                    placeholder="120 (optional)"
                    className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Icon</label>
                <div className="flex flex-wrap gap-2">
                  {ICON_OPTIONS.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setForm({ ...form, icon: name })}
                      className={`grid h-11 w-11 place-items-center rounded-2xl transition ${form.icon === name ? "clay-teal ring-2 ring-primary" : "clay-sm"}`}
                      title={name}
                    >
                      <ServiceIcon name={name} className="h-5 w-5" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-2xl clay-teal px-5 py-2.5 text-sm font-semibold lift lift-hover disabled:opacity-60"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {editing ? "Save changes" : "Create service"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-2xl clay-sm px-5 py-2.5 text-sm font-semibold text-muted-foreground"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Services grid */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-3xl clay animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl clay p-10 text-center">
          <Stethoscope className="mx-auto h-10 w-10 text-primary/40" />
          <div className="mt-3 font-display font-semibold">No services found</div>
          <div className="mt-1 text-sm text-muted-foreground">
            {q ? "Try a different search." : "Click \"Add service\" to create your first one."}
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((s, i) => (
            <div
              key={s.id}
              className={`flex flex-col rounded-3xl p-5 transition ${s.is_active ? "clay" : "clay-sm opacity-70"}`}
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl clay-sm text-primary">
                  <ServiceIcon name={s.icon ?? "Sparkles"} className="h-6 w-6" />
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => moveService(s, -1)}
                    disabled={i === 0}
                    className="grid h-7 w-7 place-items-center rounded-lg clay-sm disabled:opacity-30"
                    title="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => moveService(s, 1)}
                    disabled={i === filtered.length - 1}
                    className="grid h-7 w-7 place-items-center rounded-lg clay-sm disabled:opacity-30"
                    title="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="mt-4 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-display font-semibold">{s.title}</h3>
                  <button
                    onClick={() => toggleActive(s)}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${s.is_active ? "clay-teal" : "bg-secondary text-foreground/50"}`}
                  >
                    {s.is_active ? "Active" : "Hidden"}
                  </button>
                </div>
                {s.short_description && (
                  <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{s.short_description}</p>
                )}
              </div>

              {/* Footer */}
              <div className="mt-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-primary">
                  <DollarSign className="h-3.5 w-3.5" />
                  {s.price_min != null ? `Rs ${s.price_min}` : "—"}{s.price_max ? ` – Rs ${s.price_max}` : s.price_min != null ? "+" : ""}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleActive(s)}
                    className="grid h-8 w-8 place-items-center rounded-xl clay-sm"
                    title={s.is_active ? "Hide" : "Show"}
                  >
                    {s.is_active ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    onClick={() => openEdit(s)}
                    className="grid h-8 w-8 place-items-center rounded-xl clay-sm"
                    title="Edit"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => deleteService(s)}
                    className="grid h-8 w-8 place-items-center rounded-xl bg-rose-50 text-rose-600"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </PortalShell>
  );
}
