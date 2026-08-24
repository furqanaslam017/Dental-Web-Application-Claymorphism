import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { format, parseISO } from "date-fns";

export const Route = createFileRoute("/portal/super-admin_/billing")({
  head: () => ({
    meta: [
      { title: "Invoices & Payments — Verdant Dental" },
      { name: "description", content: "Clinic-wide invoice ledger, payment methods and refund tracking." },
    ],
  }),
  component: BillingPage,
});

type Invoice = {
  id: string;
  amount: number | string;
  status: string;
  payment_method: string | null;
  created_at: string;
  patient_id: string;
};

const FILTERS = ["all", "unpaid", "paid", "refunded"] as const;

function BillingPage() {
  const guard = usePortalGuard(["superadmin", "admin"]);
  const [rows, setRows] = useState<Invoice[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");

  useEffect(() => {
    if (!guard.ok) return;
    (async () => {
      const [inv, pt] = await Promise.all([
        supabase.from("invoices").select("id, amount, status, payment_method, created_at, patient_id").order("created_at", { ascending: false }),
        supabase.from("patients").select("id, profiles(full_name)"),
      ]);
      setRows((inv.data as Invoice[]) ?? []);
      const map: Record<string, string> = {};
      for (const p of (pt.data ?? []) as unknown as { id: string; profiles: { full_name: string } | null }[]) {
        map[p.id] = p.profiles?.full_name ?? "Patient";
      }
      setNames(map);
    })();
  }, [guard.ok]);

  const totals = useMemo(() => {
    const sum = (s: string) => rows.filter((r) => r.status === s).reduce((a, r) => a + Number(r.amount ?? 0), 0);
    return { paid: sum("paid"), unpaid: sum("unpaid"), refunded: sum("refunded") };
  }, [rows]);

  if (!guard.ok) return null;

  const filtered = rows.filter((r) => filter === "all" || r.status === filter);

  const exportCsv = () => {
    const head = "date,patient,amount,status,method\n";
    const body = filtered
      .map((r) => [format(parseISO(r.created_at), "yyyy-MM-dd"), (names[r.patient_id] ?? "").replace(/,/g, " "), r.amount, r.status, r.payment_method ?? ""].join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([head + body], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `invoices-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PortalShell title="Invoices & Payments">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Collected" value={`Rs ${totals.paid.toLocaleString()}`} cls="clay-teal" />
        <Stat label="Outstanding" value={`Rs ${totals.unpaid.toLocaleString()}`} cls="clay-mint" />
        <Stat label="Refunded" value={`Rs ${totals.refunded.toLocaleString()}`} cls="clay" />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${filter === f ? "clay-teal" : "bg-secondary text-foreground/60"}`}>
              {f}
            </button>
          ))}
        </div>
        <button onClick={exportCsv} className="rounded-2xl clay-sm px-4 py-2 text-xs font-semibold lift lift-hover">Export CSV</button>
      </div>

      <div className="mt-4 space-y-3">
        {filtered.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl clay p-4">
            <div>
              <div className="font-semibold">{names[r.patient_id] ?? "Patient"}</div>
              <div className="text-xs text-muted-foreground">
                {format(parseISO(r.created_at), "MMM d, yyyy HH:mm")} {r.payment_method ? `• ${r.payment_method}` : ""}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-lg font-semibold">Rs {Number(r.amount).toLocaleString()}</span>
              <span className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${r.status === "paid" ? "clay-teal" : r.status === "refunded" ? "clay-mint" : "bg-secondary text-foreground/60"}`}>{r.status}</span>
            </div>
          </div>
        ))}
        {filtered.length === 0 && <div className="rounded-3xl clay p-6 text-sm text-muted-foreground">No invoices here yet.</div>}
      </div>
    </PortalShell>
  );
}

function Stat({ label, value, cls }: { label: string; value: string; cls: string }) {
  return (
    <div className={`rounded-3xl p-6 ${cls}`}>
      <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">{label}</div>
      <div className="mt-2 font-display text-3xl font-semibold">{value}</div>
    </div>
  );
}
