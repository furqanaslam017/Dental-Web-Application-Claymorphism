import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { useServerFn } from "@tanstack/react-start";
import { createStaffAccount } from "@/lib/staff.functions";
import { toast } from "sonner";
import type { AppRole } from "@/lib/auth";

export const Route = createFileRoute("/portal/super-admin_/staff")({
  head: () => ({
    meta: [
      { title: "Staff & Roles — Verdant Dental" },
      { name: "description", content: "Manage doctors, receptionists and administrators, and assign portal roles." },
    ],
  }),
  component: StaffPage,
});

type Row = { id: string; full_name: string; email: string | null; phone: string | null; roles: AppRole[] };

const STAFF_ROLES: AppRole[] = ["admin", "doctor", "receptionist"];

function StaffPage() {
  const guard = usePortalGuard(["superadmin"]);
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState("");
  const [form, setForm] = useState({ email: "", password: "", full_name: "", role: "receptionist" as "admin" | "doctor" | "receptionist" });
  const [busy, setBusy] = useState(false);
  const create = useServerFn(createStaffAccount);

  const load = async () => {
    const [pf, ur] = await Promise.all([
      supabase.from("profiles").select("id, full_name, email, phone").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    const roleMap = new Map<string, AppRole[]>();
    for (const r of (ur.data ?? []) as { user_id: string; role: AppRole }[]) {
      roleMap.set(r.user_id, [...(roleMap.get(r.user_id) ?? []), r.role]);
    }
    const all = ((pf.data ?? []) as Omit<Row, "roles">[]).map((p) => ({ ...p, roles: roleMap.get(p.id) ?? [] }));
    setRows(all.filter((r) => r.roles.some((x) => x !== "patient")));
  };

  useEffect(() => {
    if (guard.ok) void load();
  }, [guard.ok]);

  if (!guard.ok) return null;

  const toggleRole = async (userId: string, role: AppRole, has: boolean) => {
    const res = has
      ? await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role)
      : await supabase.from("user_roles").insert({ user_id: userId, role });
    if (res.error) return toast.error(res.error.message);
    toast.success(`${has ? "Removed" : "Granted"} ${role}`);
    void load();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await create({ data: form });
      toast.success("Staff account created");
      setForm({ email: "", password: "", full_name: "", role: "receptionist" });
      void load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const filtered = rows.filter(
    (r) => !q || r.full_name.toLowerCase().includes(q.toLowerCase()) || (r.email ?? "").toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <PortalShell title="Staff & Roles">
      <section className="rounded-3xl clay p-6">
        <h2 className="font-display text-lg font-semibold">Add a staff member</h2>
        <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input required placeholder="Full name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
          <input required minLength={8} type="text" placeholder="Temp password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none" />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as typeof form.role })} className="rounded-2xl clay-sm px-4 py-2.5 text-sm outline-none">
            <option value="receptionist">Receptionist</option>
            <option value="doctor">Doctor</option>
            <option value="admin">Admin</option>
          </select>
          <button disabled={busy} className="rounded-2xl clay-teal px-4 py-2.5 text-sm font-semibold lift lift-hover disabled:opacity-60">
            {busy ? "Creating…" : "Create account"}
          </button>
        </form>
      </section>

      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">Team ({filtered.length})</h2>
          <input placeholder="Search staff…" value={q} onChange={(e) => setQ(e.target.value)} className="rounded-2xl clay-sm px-4 py-2 text-sm outline-none" />
        </div>
        <div className="space-y-3">
          {filtered.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl clay p-4">
              <div className="min-w-0">
                <div className="truncate font-semibold">{r.full_name || "Unnamed"}</div>
                <div className="truncate text-xs text-muted-foreground">{r.email} {r.phone ? `• ${r.phone}` : ""}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                {STAFF_ROLES.map((role) => {
                  const has = r.roles.includes(role);
                  return (
                    <button key={role} onClick={() => toggleRole(r.id, role, has)} className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${has ? "clay-teal" : "bg-secondary text-foreground/60"}`}>
                      {role}
                    </button>
                  );
                })}
                {r.roles.includes("superadmin") && <span className="rounded-full clay-mint px-3 py-1 text-[11px] font-semibold">superadmin</span>}
              </div>
            </div>
          ))}
          {filtered.length === 0 && <div className="rounded-3xl clay p-6 text-sm text-muted-foreground">No staff found.</div>}
        </div>
      </section>
    </PortalShell>
  );
}
