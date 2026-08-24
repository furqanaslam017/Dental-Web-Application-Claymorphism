import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { format } from "date-fns";
import { BarChart3, Download } from "lucide-react";

export const Route = createFileRoute("/portal/reception/reports")({
  head: () => ({
    meta: [
      { title: "Daily Report — Verdant Dental Reception" },
      { name: "description", content: "Daily appointments, revenue and cancellation report for the front desk." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ReportsPage,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;

function ReportsPage() {
  const guard = usePortalGuard(["receptionist", "admin", "superadmin"]);
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [appts, setAppts] = useState<Row[]>([]);
  const [invoices, setInvoices] = useState<Row[]>([]);

  const load = useCallback(async () => {
    const [a, i] = await Promise.all([
      supabase
        .from("appointments")
        .select("id, time_slot, status, token_number, patients(profiles(full_name)), doctors(name), services(title)")
        .eq("appointment_date", date)
        .order("time_slot"),
      supabase
        .from("invoices")
        .select("id, amount, status, payment_method, created_at, patients(profiles(full_name))")
        .gte("created_at", `${date}T00:00:00`)
        .lte("created_at", `${date}T23:59:59`),
    ]);
    setAppts(a.data ?? []);
    setInvoices(i.data ?? []);
  }, [date]);

  useEffect(() => { if (guard.ok) load(); }, [guard.ok, load]);

  if (!guard.ok) return null;

  const paid = invoices.filter((i) => i.status === "paid");
  const revenue = paid.reduce((s, i) => s + Number(i.amount ?? 0), 0);
  const cancellations = appts.filter((a) => a.status === "cancelled" || a.status === "no_show");
  const completed = appts.filter((a) => a.status === "completed");

  const exportCsv = () => {
    const lines = [
      ["Section", "Detail", "Status", "Amount"].join(","),
      ...appts.map((a) => ["Appointment", `${a.time_slot} ${a.patients?.profiles?.full_name ?? ""} / ${a.doctors?.name ?? ""} / ${a.services?.title ?? ""}`, a.status, ""].map(csv).join(",")),
      ...invoices.map((i) => ["Invoice", i.patients?.profiles?.full_name ?? "", i.status, String(i.amount ?? 0)].map(csv).join(",")),
      ["Summary", "Revenue collected", "paid", String(revenue)].map(csv).join(","),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `verdant-daily-report-${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PortalShell title="Daily Report">
      <div className="flex flex-wrap items-center gap-3">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-2xl border border-border/60 bg-background px-4 py-2.5 text-sm outline-none focus:border-primary" />
        <button onClick={exportCsv} className="inline-flex items-center gap-2 rounded-2xl clay-sm px-4 py-2.5 text-sm font-semibold">
          <Download className="h-4 w-4" /> Export CSV
        </button>
        <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-2xl clay-sm px-4 py-2.5 text-sm font-semibold">
          Print
        </button>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card label="Appointments" value={String(appts.length)} tint="clay-teal" />
        <Card label="Completed" value={String(completed.length)} tint="clay-mint" />
        <Card label="Cancelled / no-show" value={String(cancellations.length)} tint="clay" />
        <Card label="Revenue" value={`Rs ${revenue.toLocaleString()}`} tint="clay-teal" />
      </div>

      <Section title="Appointments" icon>
        {appts.length === 0 && <Empty>No appointments on this date.</Empty>}
        {appts.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-2xl soft-card px-4 py-3 text-sm">
            <span className="rounded-full clay-sm px-3 py-1 text-xs font-semibold">{a.time_slot}</span>
            <span className="font-semibold">{a.patients?.profiles?.full_name ?? "Walk-in"}</span>
            <span className="text-foreground/70">{a.services?.title} • {a.doctors?.name}</span>
            <span className="ml-auto text-xs uppercase tracking-wider text-muted-foreground">{a.status}</span>
          </div>
        ))}
      </Section>

      <Section title="Payments received">
        {paid.length === 0 && <Empty>No payments collected on this date.</Empty>}
        {paid.map((i) => (
          <div key={i.id} className="flex flex-wrap items-center gap-3 rounded-2xl soft-card px-4 py-3 text-sm">
            <span className="font-display font-semibold">Rs {Number(i.amount).toLocaleString()}</span>
            <span className="text-foreground/70">{i.patients?.profiles?.full_name ?? "Patient"} • {i.payment_method ?? "—"}</span>
            <span className="ml-auto text-xs text-muted-foreground">{format(new Date(i.created_at), "HH:mm")}</span>
          </div>
        ))}
      </Section>

      <Section title="Cancellations & no-shows">
        {cancellations.length === 0 && <Empty>None — a clean day.</Empty>}
        {cancellations.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-2xl soft-card px-4 py-3 text-sm">
            <span className="rounded-full bg-rose-100 px-3 py-1 text-[11px] font-semibold text-rose-700">{a.status}</span>
            <span className="font-semibold">{a.patients?.profiles?.full_name ?? "Walk-in"}</span>
            <span className="text-foreground/70">{a.time_slot} • {a.doctors?.name}</span>
          </div>
        ))}
      </Section>
    </PortalShell>
  );
}

function csv(v: string) {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

function Card({ label, value, tint }: { label: string; value: string; tint: string }) {
  return (
    <div className={`rounded-3xl p-6 ${tint}`}>
      <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">{label}</div>
      <div className="mt-2 font-display text-3xl font-semibold">{value}</div>
    </div>
  );
}

function Section({ title, children, icon }: { title: string; children: React.ReactNode; icon?: boolean }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
        {icon && <BarChart3 className="h-4 w-4 text-primary" />} {title}
      </h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-3xl clay-sm p-6 text-sm text-muted-foreground">{children}</div>;
}
