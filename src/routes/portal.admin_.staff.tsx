import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { useServerFn } from "@tanstack/react-start";
import { createStaffAccount } from "@/lib/staff.functions";
import { toast } from "sonner";
import type { AppRole } from "@/lib/auth";
import {
  Plus, Search, X, Loader2, Mail, Phone, Shield,
  Stethoscope, ClipboardList, Crown, UserPlus, Users,
} from "lucide-react";

export const Route = createFileRoute("/portal/admin_/staff")({
  head: () => ({
    meta: [
      { title: "Staff Management — Verdant Dental" },
      { name: "description", content: "Manage doctors, receptionists and administrators." },
    ],
  }),
  component: StaffPage,
});

type Row = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  roles: AppRole[];
};

const STAFF_ROLES = ["admin", "doctor", "receptionist"] as const;

const ROLE_META: Record<string, { icon: typeof Shield; label: string; tint: string }> = {
  superadmin: { icon: Crown, label: "Super Admin", tint: "clay-mint" },
  admin: { icon: Shield, label: "Admin", tint: "clay-teal" },
  doctor: { icon: Stethoscope, label: "Doctor", tint: "clay" },
  receptionist: { icon: ClipboardList, label: "Receptionist", tint: "clay-sm" },
};

const emptyForm = {
  email: "",
  password: "",
  full_name: "",
  role: "receptionist" as "admin" | "doctor" | "receptionist",
};

function StaffPage() {
  const guard = usePortalGuard(["admin", "superadmin"]);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const create = useServerFn(createStaffAccount);

  const load = useCallback(async () => {
    setLoading(true);
    const [pf, ur] = await Promise.all([
      supabase.from("profiles").select("id, full_name, email, phone").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    const roleMap = new Map<string, AppRole[]>();
    for (const r of (ur.data ?? []) as { user_id: string; role: AppRole }[]) {
      roleMap.set(r.user_id, [...(roleMap.get(r.user_id) ?? []), r.role]);
    }
    const all = ((pf.data ?? []) as Omit<Row, "roles">[]).map((p) => ({
      ...p,
      roles: roleMap.get(p.id) ?? [],
    }));
    setRows(all.filter((r) => r.roles.some((x) => x !== "patient")));
    setLoading(false);
  }, []);

  useEffect(() => {
    if (guard.ok) void load();
  }, [guard.ok, load]);

  if (!guard.ok) return null;

  const filtered = rows.filter(
    (r) =>
      !q ||
      r.full_name.toLowerCase().includes(q.toLowerCase()) ||
      (r.email ?? "").toLowerCase().includes(q.toLowerCase()),
  );

  const counts = STAFF_ROLES.reduce((acc, role) => {
    acc[role] = rows.filter((r) => r.roles.includes(role)).length;
    return acc;
  }, {} as Record<string, number>);

  const toggleRole = async (userId: string, role: AppRole, has: boolean) => {
    const res = has
      ? await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role)
      : await supabase.from("user_roles").insert({ user_id: userId, role });
    if (res.error) return toast.error(res.error.message);
    toast.success(`${has ? "Removed" : "Granted"} ${role} role`);
    void load();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await create({ data: form });
      toast.success("Staff account created");
      setForm(emptyForm);
      setShowForm(false);
      void load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalShell title="Staff Management">
      {/* Stats */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-3xl clay p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Total</div>
          </div>
          <div className="mt-1 font-display text-2xl font-semibold sm:text-3xl">{rows.length}</div>
        </div>
        {STAFF_ROLES.map((role) => {
          const meta = ROLE_META[role];
          const Icon = meta.icon;
          return (
            <div key={role} className={`rounded-3xl ${meta.tint} p-4 sm:p-5`}>
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-primary" />
                <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">{meta.label}s</div>
              </div>
              <div className="mt-1 font-display text-2xl font-semibold sm:text-3xl">{counts[role] ?? 0}</div>
            </div>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 rounded-2xl clay-sm px-4 py-2.5 flex-1 sm:max-w-xs">
          <Search className="h-4 w-4 shrink-0 text-primary" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or email…"
            className="flex-1 bg-transparent text-sm outline-none"
          />
        </div>
        <button
          onClick={() => { setForm(emptyForm); setShowForm(true); }}
          className="inline-flex items-center justify-center gap-2 rounded-2xl clay-teal px-5 py-2.5 text-sm font-semibold lift lift-hover"
        >
          <UserPlus className="h-4 w-4" /> Add staff member
        </button>
      </div>

      {/* Add form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4 backdrop-blur-sm" onClick={() => setShowForm(false)}>
          <div className="w-full max-w-md rounded-3xl bg-background p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-semibold">Add a staff member</h3>
                <p className="mt-1 text-sm text-muted-foreground">Create a new account with a clinic role. They can sign in immediately.</p>
              </div>
              <button onClick={() => setShowForm(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full clay-sm">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={submit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Full name *</label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Dr. Jane Smith"
                  className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Email *</label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="jane@verdantdental.com"
                  className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Temporary password *</label>
                <input
                  required
                  minLength={8}
                  type="text"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Min 8 characters"
                  className="w-full rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none"
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Role</label>
                <div className="grid grid-cols-3 gap-2">
                  {STAFF_ROLES.map((role) => {
                    const meta = ROLE_META[role];
                    const Icon = meta.icon;
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setForm({ ...form, role })}
                        className={`flex flex-col items-center gap-1.5 rounded-2xl p-3 transition ${form.role === role ? "clay-teal ring-2 ring-primary" : "clay-sm"}`}
                      >
                        <Icon className="h-5 w-5 text-primary" />
                        <span className="text-xs font-semibold capitalize">{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-2xl clay-teal px-5 py-2.5 text-sm font-semibold lift lift-hover disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Create account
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

      {/* Staff list */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-3xl clay animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl clay p-10 text-center">
          <Users className="mx-auto h-10 w-10 text-primary/40" />
          <div className="mt-3 font-display font-semibold">No staff found</div>
          <div className="mt-1 text-sm text-muted-foreground">
            {q ? "Try a different search." : "Click \"Add staff member\" to create your first account."}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="flex flex-col gap-4 rounded-3xl clay p-4 sm:flex-row sm:items-center sm:p-5"
            >
              {/* Avatar + info */}
              <div className="flex items-center gap-3 sm:flex-1 sm:min-w-0">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl clay-teal font-display text-lg font-semibold text-primary">
                  {(r.full_name || "?").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="truncate font-display font-semibold">{r.full_name || "Unnamed"}</div>
                  <div className="mt-0.5 flex flex-col gap-0.5 text-xs text-muted-foreground">
                    {r.email && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <Mail className="h-3 w-3 shrink-0" /> {r.email}
                      </span>
                    )}
                    {r.phone && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <Phone className="h-3 w-3 shrink-0" /> {r.phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Role toggles */}
              <div className="flex flex-wrap items-center gap-2">
                {r.roles.includes("superadmin") && (
                  <span className="inline-flex items-center gap-1.5 rounded-full clay-mint px-3 py-1.5 text-[11px] font-semibold">
                    <Crown className="h-3 w-3" /> Super Admin
                  </span>
                )}
                {STAFF_ROLES.map((role) => {
                  const meta = ROLE_META[role];
                  const Icon = meta.icon;
                  const has = r.roles.includes(role);
                  return (
                    <button
                      key={role}
                      onClick={() => toggleRole(r.id, role, has)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold capitalize transition ${
                        has ? meta.tint + " ring-1 ring-primary/30" : "bg-secondary text-foreground/50 hover:text-foreground/70"
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </PortalShell>
  );
}
