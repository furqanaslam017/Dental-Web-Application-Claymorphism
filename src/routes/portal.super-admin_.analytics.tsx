import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { format, parseISO, subDays, subMonths, eachDayOfInterval, isWithinInterval, startOfMonth, endOfMonth, differenceInMonths } from "date-fns";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, LineChart, Line,
} from "recharts";
import {
  TrendingUp, Calendar, Stethoscope, Activity, CheckCircle2, UserCheck, DollarSign,
} from "lucide-react";

export const Route = createFileRoute("/portal/super-admin_/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics & Revenue — Verdant Dental" },
      { name: "description", content: "Revenue overview, appointment volume and doctor performance for the clinic." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AnalyticsPage,
});

const money = (n: number) => `Rs ${Number(n ?? 0).toLocaleString()}`;
const PIE_COLORS = ["#0f9488", "#14b8a6", "#34d399", "#6ee7b7", "#a7f3d0", "#d1fae5", "#fef3c7", "#fde68a"];

type Invoice = { amount: number | string; status: string; created_at: string; patient_id: string };
type Appt = { id: string; status: string; appointment_date: string; doctor_id: string | null; patient_id: string | null };
type Patient = { id: string; created_at: string };

function AnalyticsPage() {
  const guard = usePortalGuard(["superadmin", "admin"]);
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [appts, setAppts] = useState<Appt[]>([]);
  const [doctors, setDoctors] = useState<{ id: string; name: string }[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [range, setRange] = useState<7 | 30 | 90>(30);

  const load = useCallback(async () => {
    setLoading(true);
    const since = format(subDays(new Date(), 90), "yyyy-MM-dd");
    const sinceISO = subDays(new Date(), 90).toISOString();
    const [inv, ap, dr, pat] = await Promise.all([
      supabase.from("invoices").select("amount, status, created_at, patient_id").gte("created_at", sinceISO),
      supabase.from("appointments").select("id, status, appointment_date, doctor_id, patient_id").gte("appointment_date", since),
      supabase.from("doctors").select("id, name"),
      supabase.from("patients").select("id, created_at").gte("created_at", sinceISO),
    ]);
    setInvoices((inv.data as Invoice[]) ?? []);
    setAppts((ap.data as Appt[]) ?? []);
    setDoctors(dr.data ?? []);
    setPatients((pat.data as Patient[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { if (guard.ok) void load(); }, [guard.ok, load]);
  if (!guard.ok) return null;

  const rangeStart = subDays(new Date(), range);
  const rangeInvoices = invoices.filter((i) => new Date(i.created_at) >= rangeStart);
  const rangeAppts = appts.filter((a) => new Date(a.appointment_date) >= rangeStart);

  const revenue = useMemo(() => {
    const paid = rangeInvoices.filter((i) => i.status === "paid");
    const total = paid.reduce((s, i) => s + Number(i.amount ?? 0), 0);
    const outstanding = rangeInvoices.filter((i) => i.status === "unpaid").reduce((s, i) => s + Number(i.amount ?? 0), 0);
    return { total, outstanding, count: paid.length };
  }, [rangeInvoices]);

  const dailyData = useMemo(() => {
    const days = eachDayOfInterval({ start: rangeStart, end: new Date() });
    return days.map((d) => {
      const dStr = format(d, "yyyy-MM-dd");
      const dayAppts = appts.filter((a) => a.appointment_date === dStr);
      return {
        date: format(d, range <= 7 ? "EEE" : "MMM d"),
        total: dayAppts.length,
        completed: dayAppts.filter((a) => a.status === "completed").length,
        cancelled: dayAppts.filter((a) => a.status === "cancelled").length,
      };
    });
  }, [appts, rangeStart, range]);

  const revenueData = useMemo(() => {
    const days = eachDayOfInterval({ start: rangeStart, end: new Date() });
    return days.map((d) => {
      const dStr = format(d, "yyyy-MM-dd");
      const dayRev = invoices.filter((i) => i.created_at.slice(0, 10) === dStr && i.status === "paid").reduce((s, i) => s + Number(i.amount ?? 0), 0);
      return { date: format(d, range <= 7 ? "EEE" : "MMM d"), revenue: dayRev };
    });
  }, [invoices, rangeStart, range]);

  const perDoctor = useMemo(() => {
    return doctors.map((d) => {
      const mine = rangeAppts.filter((a) => a.doctor_id === d.id);
      return {
        name: d.name,
        total: mine.length,
        completed: mine.filter((a) => a.status === "completed").length,
        cancelled: mine.filter((a) => a.status === "cancelled").length,
        completionRate: mine.length > 0 ? Math.round((mine.filter((a) => a.status === "completed").length / mine.length) * 100) : 0,
      };
    }).sort((a, b) => b.total - a.total);
  }, [doctors, rangeAppts]);

  const statusBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    rangeAppts.forEach((a) => map.set(a.status, (map.get(a.status) ?? 0) + 1));
    return Array.from(map.entries()).map(([name, value]) => ({ name: name.replace(/_/g, " "), value }));
  }, [rangeAppts]);

  const retentionData = useMemo(() => {
    const months = eachDayOfInterval({ start: subMonths(new Date(), 5), end: new Date() }).filter((_, i) => i % 30 === 0);
    return months.map((m) => {
      const mStart = startOfMonth(m);
      const mEnd = endOfMonth(m);
      const newPatients = patients.filter((p) => isWithinInterval(parseISO(p.created_at), { start: mStart, end: mEnd })).length;
      const monthAppts = appts.filter((a) => isWithinInterval(parseISO(a.appointment_date), { start: mStart, end: mEnd }));
      const returningPatients = new Set(monthAppts.map((a) => a.patient_id).filter((pid) => {
        if (!pid) return false;
        const patient = patients.find((p) => p.id === pid);
        return patient && differenceInMonths(mStart, parseISO(patient.created_at)) > 0;
      })).size;
      return { month: format(m, "MMM"), new: newPatients, returning: returningPatients };
    });
  }, [patients, appts]);

  const totalAppts = rangeAppts.length;
  const completedAppts = rangeAppts.filter((a) => a.status === "completed").length;
  const completionRate = totalAppts > 0 ? Math.round((completedAppts / totalAppts) * 100) : 0;
  const newPatientsCount = patients.filter((p) => new Date(p.created_at) >= rangeStart).length;
  const avgRevenuePerAppt = completedAppts > 0 ? Math.round(revenue.total / completedAppts) : 0;

  return (
    <PortalShell title="Analytics & Revenue">
      <div className="mb-4 flex gap-2">
        {([7, 30, 90] as const).map((r) => (
          <button key={r} onClick={() => setRange(r)} className={`rounded-full px-4 py-1.5 text-xs font-semibold ${range === r ? "clay-teal" : "clay-sm text-foreground/70"}`}>
            {r === 7 ? "Last 7 days" : r === 30 ? "Last 30 days" : "Last 90 days"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard label="Revenue" value={money(revenue.total)} icon={DollarSign} tint="clay-teal" />
        <KpiCard label="Outstanding" value={money(revenue.outstanding)} icon={TrendingUp} tint="bg-amber-100" />
        <KpiCard label="Appointments" value={String(totalAppts)} icon={Calendar} tint="clay" />
        <KpiCard label="Completion" value={`${completionRate}%`} icon={CheckCircle2} tint="clay-mint" />
        <KpiCard label="New Patients" value={String(newPatientsCount)} icon={UserCheck} tint="bg-sky-100" />
        <KpiCard label="Avg Rev/Appt" value={money(avgRevenuePerAppt)} icon={Activity} tint="clay-sm" />
      </div>

      <section className="mt-6 rounded-3xl clay p-4 sm:p-5">
        <h2 className="mb-4 font-display text-sm font-semibold">Revenue Trend</h2>
        {loading ? <div className="h-64 animate-pulse rounded-2xl clay-sm" /> : (
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={revenueData}>
              <defs>
                <linearGradient id="revArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0f9488" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#0f9488" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} interval={Math.max(1, Math.floor(revenueData.length / 8))} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `Rs ${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
              <Tooltip formatter={(v: number) => money(v)} contentStyle={{ borderRadius: 16, border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
              <Area type="monotone" dataKey="revenue" stroke="#0f9488" strokeWidth={2} fill="url(#revArea)" name="Revenue" />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="rounded-3xl clay p-4 sm:p-5 lg:col-span-2">
          <h2 className="mb-4 font-display text-sm font-semibold">Appointment Volume</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={dailyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} interval={Math.max(1, Math.floor(dailyData.length / 10))} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 16, border: "none" }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="total" fill="#0f9488" radius={[4, 4, 0, 0]} name="Total" />
              <Bar dataKey="completed" fill="#34d399" radius={[4, 4, 0, 0]} name="Completed" />
              <Bar dataKey="cancelled" fill="#f43f5e" radius={[4, 4, 0, 0]} name="Cancelled" />
            </BarChart>
          </ResponsiveContainer>
        </section>

        <section className="rounded-3xl clay p-4 sm:p-5">
          <h2 className="mb-4 font-display text-sm font-semibold">Appointment Status</h2>
          {statusBreakdown.length === 0 ? (
            <div className="grid h-48 place-items-center text-sm text-muted-foreground">No data</div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={statusBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} innerRadius={40} paddingAngle={3}>
                  {statusBreakdown.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 16, border: "none" }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl clay p-4 sm:p-5">
          <h2 className="mb-4 font-display text-sm font-semibold">Patient Retention (New vs Returning)</h2>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={retentionData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 16, border: "none" }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="new" stroke="#0f9488" strokeWidth={2} name="New" dot={{ r: 4 }} />
              <Line type="monotone" dataKey="returning" stroke="#8b5cf6" strokeWidth={2} name="Returning" dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </section>

        <section className="rounded-3xl clay p-4 sm:p-5">
          <h2 className="mb-4 font-display text-sm font-semibold">Doctor Performance</h2>
          {perDoctor.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">No data for this period.</div>
          ) : (
            <div className="space-y-2 max-h-[220px] overflow-y-auto">
              {perDoctor.map((d) => (
                <div key={d.name} className="rounded-2xl clay-sm px-4 py-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-sm font-semibold"><Stethoscope className="h-3.5 w-3.5 text-primary" /> {d.name}</span>
                    <span className="text-xs font-bold text-primary">{d.completionRate}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/10">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${d.completionRate}%` }} />
                  </div>
                  <div className="mt-1.5 flex gap-3 text-xs text-muted-foreground">
                    <span>{d.total} booked</span><span className="text-teal-600">{d.completed} done</span><span className="text-rose-500">{d.cancelled} cancelled</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </PortalShell>
  );
}

function KpiCard({ label, value, icon: Icon, tint }: { label: string; value: string; icon: typeof TrendingUp; tint: string }) {
  return (
    <div className={`rounded-3xl ${tint} p-4`}>
      <Icon className="h-4 w-4 text-primary" />
      <div className="mt-2 text-xs font-semibold uppercase tracking-wider text-foreground/60">{label}</div>
      <div className="mt-1 font-display text-lg font-bold sm:text-xl">{value}</div>
    </div>
  );
}
