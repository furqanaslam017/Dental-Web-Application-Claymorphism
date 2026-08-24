import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { useAuth, dashboardPathFor, type AppRole } from "@/lib/auth";
import {
  LayoutDashboard, Calendar, Users, Stethoscope, FileText, Receipt, Settings,
  LogOut, Menu, X, ClipboardList, Sparkles, Shield, BellRing, Ticket, BarChart3,
  ShoppingBag, Wallet, TrendingDown, ShieldCheck, ClipboardList as ClipboardIcon,
  Package,
} from "lucide-react";

type NavItem = { to: string; label: string; icon: React.ComponentType<{ className?: string }> };
type NavGroup = { label?: string; items: NavItem[] };

const NAV: Record<AppRole, NavGroup[]> = {
  patient: [
    { items: [
      { to: "/my-appointments", label: "My Appointments", icon: Calendar },
      { to: "/my-records", label: "My Records", icon: FileText },
      { to: "/book", label: "Book a Visit", icon: Sparkles },
    ] },
  ],
  doctor: [
    { items: [
      { to: "/portal/doctor", label: "Today's Schedule", icon: Calendar },
    ] },
    { label: "Patients", items: [
      { to: "/portal/doctor/patients", label: "My Patients", icon: Users },
      { to: "/portal/records", label: "Patient Records", icon: FileText },
    ] },
    { label: "Clinical", items: [
      { to: "/portal/super-admin/treatment-plans", label: "Treatment Plans", icon: Stethoscope },
      { to: "/portal/doctor/prescriptions", label: "Prescriptions", icon: ClipboardList },
      { to: "/portal/doctor/notes", label: "Clinical Notes", icon: FileText },
      { to: "/portal/doctor/chart", label: "Dental Chart", icon: Sparkles },
    ] },
  ],
  receptionist: [
    { items: [{ to: "/portal/receptionist", label: "Dashboard", icon: LayoutDashboard }] },
    { label: "Appointments", items: [
      { to: "/portal/reception/calendar", label: "Calendar", icon: Calendar },
      { to: "/portal/reception/queue", label: "Today's Queue", icon: Ticket },
      { to: "/book", label: "Book Appointment", icon: Sparkles },
    ] },
    { label: "Patients", items: [
      { to: "/portal/reception/patients", label: "Patients", icon: Users },
      { to: "/portal/records", label: "Patient Records", icon: FileText },
    ] },
    { label: "Billing", items: [
      { to: "/portal/reception/pos", label: "Point of Sale", icon: ShoppingBag },
      { to: "/portal/reception/billing", label: "Billing & Invoices", icon: Receipt },
    ] },
    { label: "Reports", items: [
      { to: "/portal/reception/reports", label: "Daily Report", icon: BarChart3 },
    ] },
    { label: "Logs", items: [
      { to: "/portal/admin/audit", label: "Audit Log", icon: ClipboardList },
    ] },
    { items: [{ to: "/portal/reception/settings", label: "Settings", icon: Settings }] },
  ],
  admin: [
    { items: [
      { to: "/portal/admin", label: "Overview", icon: LayoutDashboard },
      { to: "/portal/admin/staff", label: "Staff", icon: Stethoscope },
      { to: "/portal/admin/services", label: "Services", icon: FileText },
      { to: "/portal/records", label: "Patient Records", icon: Users },
      { to: "/portal/reception/calendar", label: "Appointments", icon: Calendar },
    ] },
    { label: "Finance", items: [
      { to: "/portal/super-admin/finance", label: "Finance Dashboard", icon: Wallet },
      { to: "/portal/super-admin/expenses", label: "Expenses", icon: TrendingDown },
      { to: "/portal/super-admin/payment-plans", label: "Payment Plans", icon: Receipt },
      { to: "/portal/super-admin/insurance", label: "Insurance Claims", icon: ShieldCheck },
      { to: "/portal/super-admin/billing", label: "Invoices", icon: Receipt },
    ] },
    { label: "Inventory", items: [
      { to: "/portal/super-admin/inventory", label: "Stock & Supplies", icon: Package },
    ] },
    { label: "Logs", items: [
      { to: "/portal/admin/audit", label: "Reception Audit", icon: ClipboardList },
    ] },
  ],
  superadmin: [
    { items: [
      { to: "/portal/super-admin", label: "Dashboard", icon: LayoutDashboard },
      { to: "/portal/super-admin/analytics", label: "Analytics & Revenue", icon: BarChart3 },
    ] },
    { label: "Appointments", items: [
      { to: "/portal/reception/calendar", label: "Calendar", icon: Calendar },
      { to: "/portal/reception/queue", label: "Queue", icon: Ticket },
    ] },
    { label: "Patients", items: [
      { to: "/portal/super-admin/patients", label: "All Patients", icon: Users },
      { to: "/portal/records", label: "Medical Records", icon: FileText },
      { to: "/portal/super-admin/treatment-plans", label: "Treatment Plans", icon: ClipboardIcon },
    ] },
    { label: "Staff", items: [
      { to: "/portal/super-admin/staff", label: "Staff & Roles", icon: Stethoscope },
    ] },
    { label: "Finance", items: [
      { to: "/portal/super-admin/finance", label: "Finance Dashboard", icon: Wallet },
      { to: "/portal/super-admin/profit-loss", label: "Profit & Loss", icon: BarChart3 },
      { to: "/portal/super-admin/expenses", label: "Expenses", icon: TrendingDown },
      { to: "/portal/super-admin/payment-plans", label: "Payment Plans", icon: Receipt },
      { to: "/portal/super-admin/insurance", label: "Insurance Claims", icon: ShieldCheck },
      { to: "/portal/super-admin/billing", label: "Invoices & Payments", icon: Receipt },
      { to: "/portal/reception/reports", label: "Daily Report", icon: BarChart3 },
    ] },
    { label: "Inventory", items: [
      { to: "/portal/super-admin/inventory", label: "Stock & Supplies", icon: Package },
    ] },
    { label: "Security", items: [
      { to: "/portal/super-admin/logs", label: "Activity Log", icon: Shield },
      { to: "/portal/admin/audit", label: "Reception Audit", icon: ClipboardList },
    ] },
    { items: [{ to: "/portal/super-admin/settings", label: "Settings", icon: Settings }] },
  ],

};

export function PortalShell({ children, title }: { children: ReactNode; title: string }) {
  const { user, primaryRole, signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);

  const groups = primaryRole ? NAV[primaryRole] : [];
  const roleLabel = primaryRole ? primaryRole.replace("-", " ") : "Guest";

  const doSignOut = async () => {
    await signOut();
    navigate({ to: "/portal/login", replace: true });
  };

  return (
    <div className="min-h-screen bg-[var(--gradient-hero)]">
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-foreground/30 backdrop-blur-sm lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className={`fixed inset-y-0 left-0 z-40 w-72 shrink-0 transform p-4 transition-transform lg:static lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="flex h-full flex-col overflow-y-auto rounded-3xl clay p-5">
            <Link to="/" className="flex items-center gap-2 font-display text-lg font-semibold">
              <span className="grid h-9 w-9 place-items-center rounded-2xl clay-teal">
                <Sparkles className="h-4 w-4" />
              </span>
              Verdant
            </Link>
            <div className="mt-6 rounded-2xl clay-sm p-4">
              <div className="text-xs uppercase tracking-wider text-foreground/50">Signed in as</div>
              <div className="mt-1 truncate text-sm font-semibold">{user?.email}</div>
              <div className="mt-1 inline-flex rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-semibold capitalize text-primary">{roleLabel}</div>
            </div>
            <nav className="mt-6 flex flex-1 flex-col gap-1">
              {groups.map((group, gi) => (
                <div key={group.label ?? `g${gi}`} className={gi > 0 ? "mt-3" : ""}>
                  {group.label && (
                    <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/40">{group.label}</div>
                  )}
                  {group.items.map((item) => {
                    const active = pathname === item.to;
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setOpen(false)}
                        className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-all ${
                          active ? "clay-teal" : "text-foreground/70 hover:bg-white/50"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>

            <button
              onClick={doSignOut}
              className="mt-4 flex items-center gap-2 rounded-2xl clay-sm px-3 py-2.5 text-sm font-semibold text-foreground/70 lift lift-hover"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 min-w-0 p-4 lg:p-8">
          <header className="mb-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button className="grid h-10 w-10 place-items-center rounded-2xl clay-sm lg:hidden" onClick={() => setOpen((o) => !o)}>
                {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
              <h1 className="font-display text-2xl font-semibold sm:text-3xl">{title}</h1>
            </div>
            <Link to={dashboardPathFor(primaryRole)} className="hidden items-center gap-2 rounded-2xl clay-sm px-3 py-2 text-sm font-semibold sm:inline-flex">
              <BellRing className="h-4 w-4 text-primary" />
            </Link>
          </header>
          {children}
        </main>
      </div>
    </div>
  );
}

export function usePortalGuard(allowed?: AppRole[]) {
  const { user, primaryRole, loading } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const ready = !loading;
  const allowedOk = !allowed || (primaryRole && allowed.includes(primaryRole));

  if (ready && !user) {
    setTimeout(() => navigate({ to: "/portal/login", search: { redirect: pathname } as never, replace: true }), 0);
    return { ok: false as const };
  }
  if (ready && !allowedOk) {
    setTimeout(() => navigate({ to: dashboardPathFor(primaryRole), replace: true }), 0);
    return { ok: false as const };
  }
  if (!ready) return { ok: false as const };
  return { ok: true as const };
}
