import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { format, startOfMonth, endOfMonth, eachMonthOfInterval, subMonths, isWithinInterval, parseISO } from "date-fns";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend,
} from "recharts";
import { TrendingUp, TrendingDown, Wallet, FileText, Download } from "lucide-react";

export const Route = createFileRoute("/portal/super-admin_/profit-loss")({
  head: () => ({
    meta: [
      { title: "Profit & Loss — Verdant Dental" },
      { name: "description", content: "Financial P&L report with monthly breakdown." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ProfitLossPage,
});

const money = (n: number) => `Rs ${Number(n ?? 0).toLocaleString()}`;

function ProfitLossPage() {
  const guard = usePortalGuard(["admin", "superadmin"]);
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [period, setPeriod] = useState<"monthly" | "quarterly" | "yearly">("monthly");

  const load = useCallback(async () => {
    setLoading(true);
    const yearAgo = subMonths(new Date(), 12).toISOString();
    const [inv, exp] = await Promise.all([
      supabase.from("invoices").select("id, amount, status, created_at, payment_method").gte("created_at", yearAgo),
      supabase.from("expenses").select("id, amount, category, expense_date, status").gte("expense_date", subMonths(new Date(), 12).toISOString().slice(0, 10)),
    ]);
    setInvoices((inv.data ?? []).filter((i: any) => i.status === "paid"));
    setExpenses((exp.data ?? []).filter((e: any) => e.status === "approved"));
    setLoading(false);
  }, []);

  useEffect(() => { if (guard.ok) void load(); }, [guard.ok, load]);
  if (!guard.ok) return null;

  // Build monthly data for last 12 months
  const months = eachMonthOfInterval({ start: subMonths(new Date(), 11), end: new Date() });
  const monthlyData = months.map((m) => {
    const mStart = startOfMonth(m);
    const mEnd = endOfMonth(m);
    const rev = invoices
      .filter((i) => isWithinInterval(parseISO(i.created_at), { start: mStart, end: mEnd }))
      .reduce((s, i) => s + Number(i.amount), 0);
    const expByCat = new Map<string, number>();
    expenses
      .filter((e) => isWithinInterval(parseISO(e.expense_date), { start: mStart, end: mEnd }))
      .forEach((e) => expByCat.set(e.category, (expByCat.get(e.category) ?? 0) + Number(e.amount)));
    const exp = Array.from(expByCat.values()).reduce((s, v) => s + v, 0);
    return {
      month: format(m, "MMM yyyy"),
      revenue: rev,
      expenses: exp,
      profit: rev - exp,
      ...Object.fromEntries(expByCat),
    };
  });

  // Totals
  const totalRevenue = monthlyData.reduce((s, d) => s + d.revenue, 0);
  const totalExpenses = monthlyData.reduce((s, d) => s + d.expenses, 0);
  const totalProfit = totalRevenue - totalExpenses;
  const avgMargin = totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : 0;

  // Expense categories breakdown
  const catMap = new Map<string, number>();
  expenses.forEach((e) => catMap.set(e.category, (catMap.get(e.category) ?? 0) + Number(e.amount)));
  const categories = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1]);

  // Payment methods
  const methodMap = new Map<string, number>();
  invoices.forEach((i) => methodMap.set(i.payment_method ?? "cash", (methodMap.get(i.payment_method ?? "cash") ?? 0) + Number(i.amount)));

  const exportCsv = () => {
    const headers = ["Month", "Revenue", "Expenses", "Profit"];
    const rows = monthlyData.map((d) => [d.month, d.revenue, d.expenses, d.profit]);
    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `pnl-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
  };

  return (
    <PortalShell title="Profit & Loss Report">
      {/* Period selector + export */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          {(["monthly", "quarterly", "yearly"] as const).map((p) => (
            <button key={p} onClick={() => setPeriod(p)} className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize ${period === p ? "clay-teal" : "clay-sm text-foreground/70"}`}>{p}</button>
          ))}
        </div>
        <button onClick={exportCsv} className="inline-flex items-center gap-2 rounded-2xl clay-sm px-4 py-2 text-sm font-semibold">
          <Download className="h-4 w-4" /> Export CSV
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-3xl clay-teal p-5">
          <div className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-primary" /><div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Revenue (12mo)</div></div>
          <div className="mt-2 font-display text-2xl font-bold">{money(totalRevenue)}</div>
        </div>
        <div className="rounded-3xl clay p-5">
          <div className="flex items-center gap-2"><TrendingDown className="h-4 w-4 text-primary" /><div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Expenses (12mo)</div></div>
          <div className="mt-2 font-display text-2xl font-bold">{money(totalExpenses)}</div>
        </div>
        <div className={`rounded-3xl p-5 ${totalProfit >= 0 ? "clay-mint" : "bg-rose-100"}`}>
          <div className="flex items-center gap-2"><Wallet className="h-4 w-4 text-primary" /><div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Net Profit</div></div>
          <div className="mt-2 font-display text-2xl font-bold">{money(totalProfit)}</div>
        </div>
        <div className="rounded-3xl clay-sm p-5">
          <div className="flex items-center gap-2"><FileText className="h-4 w-4 text-primary" /><div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Avg Margin</div></div>
          <div className="mt-2 font-display text-2xl font-bold">{avgMargin}%</div>
        </div>
      </div>

      {/* P&L Chart */}
      <section className="mt-6 rounded-3xl clay p-4 sm:p-5">
        <h2 className="mb-4 font-display text-sm font-semibold">Profit & Loss Trend</h2>
        {loading ? <div className="h-64 animate-pulse rounded-2xl clay-sm" /> : (
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={monthlyData}>
              <defs>
                <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0f9488" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#0f9488" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `Rs ${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
              <Tooltip formatter={(v: number) => money(v)} contentStyle={{ borderRadius: 16, border: "none" }} />
              <Area type="monotone" dataKey="revenue" stroke="#0f9488" strokeWidth={2} fill="url(#profitGrad)" name="Revenue" />
              <Area type="monotone" dataKey="expenses" stroke="#f43f5e" strokeWidth={2} fill="none" name="Expenses" />
              <Area type="monotone" dataKey="profit" stroke="#8b5cf6" strokeWidth={2} fill="none" name="Profit" strokeDasharray="5 5" />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </section>

      {/* Revenue vs Expenses bars */}
      <section className="mt-4 rounded-3xl clay p-4 sm:p-5">
        <h2 className="mb-4 font-display text-sm font-semibold">Monthly Comparison</h2>
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={monthlyData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `Rs ${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
            <Tooltip formatter={(v: number) => money(v)} contentStyle={{ borderRadius: 16, border: "none" }} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="revenue" fill="#0f9488" radius={[6, 6, 0, 0]} name="Revenue" />
            <Bar dataKey="expenses" fill="#f43f5e" radius={[6, 6, 0, 0]} name="Expenses" />
          </BarChart>
        </ResponsiveContainer>
      </section>

      {/* P&L Table */}
      <section className="mt-4 rounded-3xl clay p-4 sm:p-5">
        <h2 className="mb-3 font-display text-sm font-semibold">Detailed Breakdown</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/40 text-xs uppercase tracking-wider text-foreground/60">
                <th className="pb-2 text-left font-semibold">Month</th>
                <th className="pb-2 text-right font-semibold">Revenue</th>
                <th className="pb-2 text-right font-semibold">Expenses</th>
                <th className="pb-2 text-right font-semibold">Profit</th>
                <th className="pb-2 text-right font-semibold">Margin</th>
              </tr>
            </thead>
            <tbody>
              {monthlyData.map((d) => {
                const m = d.revenue > 0 ? Math.round((d.profit / d.revenue) * 100) : 0;
                return (
                  <tr key={d.month} className="border-b border-border/20">
                    <td className="py-2.5 font-semibold">{d.month}</td>
                    <td className="py-2.5 text-right">{money(d.revenue)}</td>
                    <td className="py-2.5 text-right text-rose-600">{money(d.expenses)}</td>
                    <td className={`py-2.5 text-right font-semibold ${d.profit >= 0 ? "text-teal-700" : "text-rose-600"}`}>{money(d.profit)}</td>
                    <td className={`py-2.5 text-right ${m >= 0 ? "text-teal-700" : "text-rose-600"}`}>{m}%</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border/60 font-bold">
                <td className="pt-3">Total</td>
                <td className="pt-3 text-right">{money(totalRevenue)}</td>
                <td className="pt-3 text-right text-rose-600">{money(totalExpenses)}</td>
                <td className={`pt-3 text-right ${totalProfit >= 0 ? "text-teal-700" : "text-rose-600"}`}>{money(totalProfit)}</td>
                <td className={`pt-3 text-right ${avgMargin >= 0 ? "text-teal-700" : "text-rose-600"}`}>{avgMargin}%</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Expense categories breakdown */}
      <section className="mt-4 rounded-3xl clay p-4 sm:p-5">
        <h2 className="mb-3 font-display text-sm font-semibold">Expense Categories (12 months)</h2>
        <div className="space-y-2">
          {categories.map(([cat, amt]) => {
            const pct = totalExpenses > 0 ? Math.round((amt / totalExpenses) * 100) : 0;
            return (
              <div key={cat} className="flex items-center gap-3">
                <div className="w-28 shrink-0 text-sm font-semibold capitalize">{cat}</div>
                <div className="flex-1">
                  <div className="h-6 overflow-hidden rounded-full bg-foreground/10">
                    <div className="flex h-full items-center justify-end rounded-full bg-primary px-2 text-[10px] font-bold text-primary-foreground transition-all" style={{ width: `${Math.max(pct, 8)}%` }}>
                      {pct}%
                    </div>
                  </div>
                </div>
                <div className="w-28 shrink-0 text-right text-sm font-semibold">{money(amt)}</div>
              </div>
            );
          })}
          {categories.length === 0 && <div className="py-6 text-center text-sm text-muted-foreground">No expenses recorded.</div>}
        </div>
      </section>
    </PortalShell>
  );
}
