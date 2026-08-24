import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { format, subDays, startOfMonth, endOfMonth, eachDayOfInterval } from "date-fns";
import {
  TrendingUp, TrendingDown, Wallet, Receipt, FileText,
  CreditCard, Shield, Calendar, ArrowUpRight, ArrowDownRight,
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";

export const Route = createFileRoute("/portal/super-admin_/finance")({
  head: () => ({
    meta: [
      { title: "Finance Dashboard — Verdant Dental" },
      { name: "description", content: "Revenue, expenses, profit & loss overview." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: FinanceDashboard,
});

const money = (n: number) => `Rs ${Number(n ?? 0).toLocaleString()}`;

const PIE_COLORS = ["#0f9488", "#14b8a6", "#34d399", "#6ee7b7", "#a7f3d0", "#d1fae5"];

function FinanceDashboard() {
  const guard = usePortalGuard(["admin", "superadmin"]);
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [paymentPlans, setPaymentPlans] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [range, setRange] = useState<7 | 30 | 90>(30);

  const load = useCallback(async () => {
    setLoading(true);
    const daysAgo = subDays(new Date(), 90).toISOString();
    const [inv, exp, pp, cl] = await Promise.all([
      supabase.from("invoices").select("id, amount, status, created_at, payment_method").gte("created_at", daysAgo).order("created_at", { ascending: false }),
      supabase.from("expenses").select("id, amount, category, description, expense_date, status").gte("expense_date", subDays(new Date(), 90).toISOString().slice(0, 10)).order("expense_date", { ascending: false }),
      supabase.from("payment_plans").select("id, total_amount, paid_amount, status, next_due_date, patients(profiles(full_name))"),
      supabase.from("insurance_claims").select("id, claim_amount, approved_amount, status, provider_name, patients(profiles(full_name))"),
    ]);
    setInvoices(inv.data ?? []);
    setExpenses((exp.data ?? []).filter((e: any) => e.status === "approved"));
    setPaymentPlans(pp.data ?? []);
    setClaims(cl.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { if (guard.ok) void load(); }, [guard.ok, load]);
  if (!guard.ok) return null;

  // Revenue = sum of paid invoices
  const now = new Date();
  const rangeStart = subDays(now, range);
  const rangeInvoices = invoices.filter((i) => new Date(i.created_at) >= rangeStart && i.status === "paid");
  const rangeExpenses = expenses.filter((e) => new Date(e.expense_date) >= rangeStart);
  const revenue = rangeInvoices.reduce((s, i) => s + Number(i.amount), 0);
  const totalExpenses = rangeExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const profit = revenue - totalExpenses;
  const margin = revenue > 0 ? Math.round((profit / revenue) * 100) : 0;

  // Outstanding (unpaid invoices)
  const outstanding = invoices.filter((i) => i.status === "unpaid").reduce((s, i) => s + Number(i.amount), 0);

  // Active payment plans
  const activePlans = paymentPlans.filter((p) => p.status === "active");
  const plansReceivable = activePlans.reduce((s, p) => s + (Number(p.total_amount) - Number(p.paid_amount)), 0);

  // Insurance claims
  const pendingClaims = claims.filter((c) => ["submitted", "under_review"].includes(c.status));
  const claimsAmount = pendingClaims.reduce((s, c) => s + Number(c.claim_amount), 0);

  // Daily revenue vs expenses chart
  const days = eachDayOfInterval({ start: rangeStart, end: now });
  const chartData = days.map((d) => {
    const dStr = format(d, "yyyy-MM-dd");
    const dayRevenue = invoices
      .filter((i) => i.created_at.slice(0, 10) === dStr && i.status === "paid")
      .reduce((s, i) => s + Number(i.amount), 0);
    const dayExpenses = expenses
      .filter((e) => e.expense_date === dStr)
      .reduce((s, e) => s + Number(e.amount), 0);
    return {
      date: format(d, range <= 7 ? "EEE" : "MMM d"),
      revenue: dayRevenue,
      expenses: dayExpenses,
      profit: dayRevenue - dayExpenses,
    };
  });

  // Expense breakdown by category
  const categoryMap = new Map<string, number>();
  rangeExpenses.forEach((e) => {
    categoryMap.set(e.category, (categoryMap.get(e.category) ?? 0) + Number(e.amount));
  });
  const expenseByCategory = Array.from(categoryMap.entries()).map(([name, value]) => ({ name, value }));

  // Payment method breakdown
  const methodMap = new Map<string, number>();
  rangeInvoices.forEach((i) => {
    const m = i.payment_method ?? "cash";
    methodMap.set(m, (methodMap.get(m) ?? 0) + Number(i.amount));
  });
  const paymentMethodData = Array.from(methodMap.entries()).map(([name, value]) => ({ name, value }));

  return (
    <PortalShell title="Finance Dashboard">
      {/* Range selector */}
      <div className="mb-4 flex gap-2">
        {([7, 30, 90] as const).map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold ${range === r ? "clay-teal" : "clay-sm text-foreground/70"}`}
          >
            {r === 7 ? "Last 7 days" : r === 30 ? "Last 30 days" : "Last 90 days"}
          </button>
        ))}
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard label="Revenue" value={money(revenue)} icon={TrendingUp} tint="clay-teal" />
        <KpiCard label="Expenses" value={money(totalExpenses)} icon={TrendingDown} tint="clay" />
        <KpiCard label="Profit" value={money(profit)} icon={Wallet} tint={profit >= 0 ? "clay-mint" : "bg-rose-100"} />
        <KpiCard label="Margin" value={`${margin}%`} icon={ArrowUpRight} tint="clay-sm" />
        <KpiCard label="Outstanding" value={money(outstanding)} icon={Receipt} tint="bg-amber-100" />
        <KpiCard label="Claims Pending" value={money(claimsAmount)} icon={Shield} tint="bg-sky-100" />
      </div>

      {/* Charts row */}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {/* Revenue vs Expenses */}
        <section className="rounded-3xl clay p-4 sm:p-5">
          <h2 className="mb-4 font-display text-sm font-semibold">Revenue vs Expenses</h2>
          {loading ? (
            <div className="h-64 animate-pulse rounded-2xl clay-sm" />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0f9488" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#0f9488" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} interval={Math.max(1, Math.floor(chartData.length / 8))} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `Rs ${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
                <Tooltip formatter={(v: number) => money(v)} contentStyle={{ borderRadius: 16, border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                <Area type="monotone" dataKey="revenue" stroke="#0f9488" strokeWidth={2} fill="url(#revGrad)" name="Revenue" />
                <Area type="monotone" dataKey="expenses" stroke="#f43f5e" strokeWidth={2} fill="url(#expGrad)" name="Expenses" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </section>

        {/* Expense by Category */}
        <section className="rounded-3xl clay p-4 sm:p-5">
          <h2 className="mb-4 font-display text-sm font-semibold">Expenses by Category</h2>
          {loading ? (
            <div className="h-64 animate-pulse rounded-2xl clay-sm" />
          ) : expenseByCategory.length === 0 ? (
            <div className="grid h-64 place-items-center text-sm text-muted-foreground">No expenses in this period.</div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={expenseByCategory} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} innerRadius={50} paddingAngle={3}>
                  {expenseByCategory.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => money(v)} contentStyle={{ borderRadius: 16, border: "none" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </section>
      </div>

      {/* Payment methods + Payment plans */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* Payment method breakdown */}
        <section className="rounded-3xl clay p-4 sm:p-5">
          <h2 className="mb-4 font-display text-sm font-semibold">Revenue by Payment Method</h2>
          {paymentMethodData.length === 0 ? (
            <div className="grid h-48 place-items-center text-sm text-muted-foreground">No paid invoices in this period.</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={paymentMethodData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `Rs ${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
                <Tooltip formatter={(v: number) => money(v)} contentStyle={{ borderRadius: 16, border: "none" }} />
                <Bar dataKey="value" fill="#0f9488" radius={[8, 8, 0, 0]} name="Revenue" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>

        {/* Active payment plans */}
        <section className="rounded-3xl clay p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold">Active Payment Plans</h2>
            <span className="text-xs text-muted-foreground">{activePlans.length} plans • {money(plansReceivable)} outstanding</span>
          </div>
          <div className="mt-3 space-y-2 max-h-48 overflow-y-auto">
            {activePlans.length === 0 && <div className="py-8 text-center text-sm text-muted-foreground">No active payment plans.</div>}
            {activePlans.slice(0, 5).map((p) => {
              const pct = p.total_amount > 0 ? Math.round((Number(p.paid_amount) / Number(p.total_amount)) * 100) : 0;
              return (
                <div key={p.id} className="rounded-2xl clay-sm px-4 py-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="truncate font-semibold">{p.patients?.profiles?.full_name ?? "Patient"}</span>
                    <span className="text-xs text-muted-foreground">{money(p.paid_amount)} / {money(p.total_amount)}</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/10">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  {p.next_due_date && (
                    <div className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <Calendar className="h-3 w-3" /> Next: {format(new Date(p.next_due_date), "MMM d, yyyy")}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Pending insurance claims */}
      {pendingClaims.length > 0 && (
        <section className="mt-4 rounded-3xl clay p-4 sm:p-5">
          <h2 className="mb-3 font-display text-sm font-semibold">Pending Insurance Claims</h2>
          <div className="space-y-2">
            {pendingClaims.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-2xl clay-sm px-4 py-3 text-sm">
                <Shield className="h-4 w-4 text-primary" />
                <span className="font-semibold">{c.provider_name}</span>
                <span className="text-muted-foreground">{c.patients?.profiles?.full_name ?? "Patient"}</span>
                <span className="font-semibold text-primary">{money(c.claim_amount)}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold capitalize ${c.status === "submitted" ? "bg-sky-100 text-sky-700" : "bg-amber-100 text-amber-700"}`}>
                  {c.status.replace("_", " ")}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </PortalShell>
  );
}

function KpiCard({ label, value, icon: Icon, tint }: { label: string; value: string; icon: typeof TrendingUp; tint: string }) {
  return (
    <div className={`rounded-3xl ${tint} p-4`}>
      <div className="flex items-center justify-between">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div className="mt-2 text-xs font-semibold uppercase tracking-wider text-foreground/60">{label}</div>
      <div className="mt-1 font-display text-lg font-bold sm:text-xl">{value}</div>
    </div>
  );
}
