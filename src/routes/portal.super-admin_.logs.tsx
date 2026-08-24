import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { format, parseISO } from "date-fns";

export const Route = createFileRoute("/portal/super-admin_/logs")({
  head: () => ({
    meta: [
      { title: "Activity & Security Logs — Verdant Dental" },
      { name: "description", content: "Complete audit trail of portal activity, queue events and account changes." },
    ],
  }),
  component: LogsPage,
});

type Log = {
  id: string;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  target_table: string | null;
  created_at: string;
  metadata: Record<string, unknown> | null;
};

function LogsPage() {
  const guard = usePortalGuard(["superadmin", "admin"]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("all");

  useEffect(() => {
    if (!guard.ok) return;
    (async () => {
      const { data } = await supabase.from("activity_logs").select("*").order("created_at", { ascending: false }).limit(400);
      setLogs((data as Log[]) ?? []);
    })();
  }, [guard.ok]);

  const roles = useMemo(() => Array.from(new Set(logs.map((l) => l.actor_role ?? "system"))), [logs]);

  if (!guard.ok) return null;

  const filtered = logs.filter((l) => {
    const okRole = role === "all" || (l.actor_role ?? "system") === role;
    const okQ = !q || `${l.action} ${l.target_table ?? ""} ${JSON.stringify(l.metadata ?? {})}`.toLowerCase().includes(q.toLowerCase());
    return okRole && okQ;
  });

  const exportCsv = () => {
    const head = "time,role,action,target,metadata\n";
    const body = filtered
      .map((l) => [format(parseISO(l.created_at), "yyyy-MM-dd HH:mm"), l.actor_role ?? "system", l.action, l.target_table ?? "", JSON.stringify(l.metadata ?? {}).replace(/,/g, ";")].join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([head + body], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `activity-log-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PortalShell title="Activity & Security Logs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {["all", ...roles].map((r) => (
            <button key={r} onClick={() => setRole(r)} className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${role === r ? "clay-teal" : "bg-secondary text-foreground/60"}`}>{r}</button>
          ))}
        </div>
        <div className="flex gap-2">
          <input placeholder="Search actions…" value={q} onChange={(e) => setQ(e.target.value)} className="rounded-2xl clay-sm px-4 py-2 text-sm outline-none" />
          <button onClick={exportCsv} className="rounded-2xl clay-sm px-4 py-2 text-xs font-semibold lift lift-hover">Export CSV</button>
        </div>
      </div>

      <div className="mt-4 space-y-2 rounded-3xl clay p-4">
        {filtered.map((l) => (
          <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/60 px-4 py-2.5 text-sm">
            <div className="min-w-0">
              <span className="font-semibold capitalize">{l.actor_role ?? "system"}</span> <span className="font-mono text-[12px]">{l.action}</span>{" "}
              <span className="text-muted-foreground">{l.target_table}</span>
            </div>
            <div className="text-xs text-muted-foreground">{format(parseISO(l.created_at), "MMM d, HH:mm")}</div>
          </div>
        ))}
        {filtered.length === 0 && <div className="p-4 text-sm text-muted-foreground">No log entries match.</div>}
      </div>
    </PortalShell>
  );
}
