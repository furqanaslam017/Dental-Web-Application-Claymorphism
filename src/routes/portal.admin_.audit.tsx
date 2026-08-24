import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { useRealtimeTable } from "@/hooks/use-realtime";
import { format } from "date-fns";
import { PauseCircle, PlayCircle, RotateCcw, CalendarClock, ArrowRightCircle, Timer, ClipboardList, Download, FileDown } from "lucide-react";
import { downloadFile } from "@/lib/calendar";


export const Route = createFileRoute("/portal/admin_/audit")({
  head: () => ({
    meta: [
      { title: "Reception Audit Log — Verdant Dental" },
      { name: "description", content: "Every queue pause, resume, reset, reschedule and token advance recorded for the clinic reception desk." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuditPage,
});

type LogRow = {
  id: string;
  action: string;
  actor_id: string | null;
  actor_role: string | null;
  target_table: string | null;
  target_id: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  metadata: any;
  created_at: string;
};

const RECEPTION_ACTIONS = [
  "queue.paused",
  "queue.resumed",
  "queue.reset",
  "queue.set_token",
  "queue.call_next",
  "queue.eta_changed",
  "appointment.rescheduled",
] as const;

const FILTERS: { key: string; label: string; actions: string[] }[] = [
  { key: "all", label: "All events", actions: [...RECEPTION_ACTIONS] },
  { key: "pause", label: "Pause / resume", actions: ["queue.paused", "queue.resumed"] },
  { key: "reset", label: "Resets", actions: ["queue.reset", "queue.set_token"] },
  { key: "token", label: "Token advances", actions: ["queue.call_next"] },
  { key: "eta", label: "ETA changes", actions: ["queue.eta_changed"] },
  { key: "resched", label: "Reschedules", actions: ["appointment.rescheduled"] },
];

const META: Record<string, { icon: React.ComponentType<{ className?: string }>; label: string; tint: string }> = {
  "queue.paused": { icon: PauseCircle, label: "Queue paused", tint: "bg-amber-100 text-amber-800" },
  "queue.resumed": { icon: PlayCircle, label: "Queue resumed", tint: "bg-mint/50 text-emerald-800" },
  "queue.reset": { icon: RotateCcw, label: "Queue reset", tint: "bg-rose-100 text-rose-700" },
  "queue.set_token": { icon: ArrowRightCircle, label: "Token set", tint: "bg-sky/40 text-sky-800" },
  "queue.call_next": { icon: ArrowRightCircle, label: "Called next", tint: "bg-teal/30 text-teal-800" },
  "queue.eta_changed": { icon: Timer, label: "ETA updated", tint: "bg-sky/40 text-sky-800" },
  "appointment.rescheduled": { icon: CalendarClock, label: "Rescheduled", tint: "bg-secondary text-foreground/70" },
};

function describe(row: LogRow) {
  const m = row.metadata ?? {};
  switch (row.action) {
    case "queue.paused":
      return `Paused${m.reason ? ` — “${m.reason}”` : ""}`;
    case "queue.resumed":
      return "Queue resumed, patients are being called again";
    case "queue.reset":
      return `Reset to token #0${m.reason ? ` — “${m.reason}”` : ""}`;
    case "queue.set_token":
      return `Now serving moved from #${m.from_token ?? 0} to #${m.to_token ?? 0}${m.reason ? ` — “${m.reason}”` : ""}`;
    case "queue.call_next":
      return `Called token #${m.to_token} (previously #${m.from_token ?? 0})`;
    case "queue.eta_changed":
      return `Average consultation changed from ${m.from_avg ?? 15} to ${m.to_avg} minutes`;
    case "appointment.rescheduled":
      return `Moved ${m.from_date} ${m.from_time} → ${m.to_date} ${m.to_time} · token #${m.from_token ?? "—"} → #${m.to_token}`;
    default:
      return row.action;
  }
}

const HEADERS = ["Time", "Event", "Details", "Actor role", "Target"] as const;

function toRows(rows: LogRow[]) {
  return rows.map((r) => [
    format(new Date(r.created_at), "yyyy-MM-dd HH:mm"),
    META[r.action]?.label ?? r.action,
    describe(r),
    r.actor_role ?? "—",
    [r.target_table, r.target_id].filter(Boolean).join(" · ") || "—",
  ]);
}

function exportCsv(rows: LogRow[], scope: string) {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = [HEADERS, ...toRows(rows)].map((line) => line.map((c) => esc(String(c))).join(",")).join("\r\n");
  downloadFile(`verdant-audit-${scope.toLowerCase().replace(/\W+/g, "-")}-${format(new Date(), "yyyy-MM-dd")}.csv`, "\uFEFF" + csv, "text/csv");
}

function exportPdf(rows: LogRow[], scope: string) {
  const esc = (v: string) => v.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
  const body = toRows(rows)
    .map((line) => `<tr>${line.map((c) => `<td>${esc(String(c))}</td>`).join("")}</tr>`)
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Verdant Dental — Reception Audit Log</title>
<style>
body{font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#0f2e2b;padding:28px}
h1{font-size:20px;margin:0 0 4px}p{margin:0 0 18px;color:#4b6360;font-size:12px}
table{width:100%;border-collapse:collapse;font-size:11px}
th{background:#e6f7f5;text-align:left}th,td{border:1px solid #d7efec;padding:6px 8px;vertical-align:top}
tr:nth-child(even) td{background:#f6fbfa}
</style></head><body>
<h1>Verdant Dental — Reception Audit Log</h1>
<p>${esc(scope)} · ${rows.length} event(s) · generated ${format(new Date(), "MMM d, yyyy HH:mm")}</p>
<table><thead><tr>${HEADERS.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table>
<script>window.onload=function(){window.print()}<\/script></body></html>`;
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

function AuditPage() {

  const guard = usePortalGuard(["admin", "superadmin", "receptionist"]);
  const [rows, setRows] = useState<LogRow[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("activity_logs")
      .select("id, action, actor_id, actor_role, target_table, target_id, metadata, created_at")
      .in("action", [...RECEPTION_ACTIONS])
      .order("created_at", { ascending: false })
      .limit(300);
    setRows((data as unknown as LogRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { if (guard.ok) load(); }, [guard.ok, load]);
  useRealtimeTable("activity_logs", () => load(), { enabled: guard.ok });

  const active = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
  const shown = useMemo(() => rows.filter((r) => active.actions.includes(r.action)), [rows, active]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    rows.forEach((r) => { c[r.action] = (c[r.action] ?? 0) + 1; });
    return c;
  }, [rows]);

  if (!guard.ok) return null;

  return (
    <PortalShell title="Reception Audit Log">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Pause / resume" value={(counts["queue.paused"] ?? 0) + (counts["queue.resumed"] ?? 0)} tint="teal" />
        <Stat label="Resets" value={(counts["queue.reset"] ?? 0) + (counts["queue.set_token"] ?? 0)} tint="mint" />
        <Stat label="Token advances" value={counts["queue.call_next"] ?? 0} tint="sky" />
        <Stat label="Reschedules" value={counts["appointment.rescheduled"] ?? 0} tint="teal" />
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${filter === f.key ? "bg-primary text-primary-foreground" : "clay-sm text-foreground/70"}`}
          >
            {f.label}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <button
            onClick={() => exportCsv(shown, active.label)}
            className="inline-flex items-center gap-2 rounded-2xl clay-sm px-4 py-2 text-sm font-semibold text-primary lift lift-hover"
          >
            <Download className="h-4 w-4" /> CSV
          </button>
          <button
            onClick={() => exportPdf(shown, active.label)}
            className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground lift lift-hover"
          >
            <FileDown className="h-4 w-4" /> PDF
          </button>
        </div>
      </div>


      <section className="mt-6 space-y-2">
        {loading && <div className="h-16 animate-pulse rounded-3xl clay-sm" />}
        {!loading && shown.length === 0 && (
          <div className="rounded-3xl clay-sm p-6 text-sm text-muted-foreground">
            <ClipboardList className="mb-2 h-4 w-4" /> No reception events recorded yet.
          </div>
        )}
        {shown.map((r) => {
          const m = META[r.action] ?? { icon: ClipboardList, label: r.action, tint: "bg-secondary text-foreground/70" };
          const Icon = m.icon;
          return (
            <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl soft-card px-4 py-3 text-sm">
              <span className="grid h-9 w-9 place-items-center rounded-xl clay-sm text-primary"><Icon className="h-4 w-4" /></span>
              <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${m.tint}`}>{m.label}</span>
              <span className="min-w-[220px] flex-1 text-foreground/80">{describe(r)}</span>
              {r.actor_role && (
                <span className="rounded-full clay-sm px-3 py-1 text-[11px] font-semibold capitalize text-foreground/70">{r.actor_role}</span>
              )}
              <span className="ml-auto text-xs text-muted-foreground">{format(new Date(r.created_at), "MMM d, HH:mm")}</span>
            </div>
          );
        })}
      </section>
    </PortalShell>
  );
}

function Stat({ label, value, tint }: { label: string; value: number; tint: "teal" | "mint" | "sky" }) {
  const cls = tint === "mint" ? "clay-mint" : tint === "sky" ? "clay" : "clay-teal";
  return (
    <div className={`rounded-3xl p-6 ${cls}`}>
      <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">{label}</div>
      <div className="mt-2 font-display text-4xl font-semibold">{value}</div>
    </div>
  );
}
