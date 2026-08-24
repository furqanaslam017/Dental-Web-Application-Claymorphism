import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { LogIn, LogOut, LayoutDashboard, User as UserIcon, ChevronDown, FolderHeart } from "lucide-react";
import { useAuth, dashboardPathFor } from "@/lib/auth";
import { toast } from "sonner";

function initialsOf(name: string | null | undefined, email: string | null | undefined) {
  const src = (name && name.trim()) || (email ?? "");
  if (!src) return "U";
  const parts = src.split(/\s+|@/).filter(Boolean);
  const letters = parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
  return letters || src[0]!.toUpperCase();
}

export function UserMenu({ compact = false }: { compact?: boolean }) {
  const { user, profile, primaryRole, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  if (loading) {
    return <div className="h-10 w-24 animate-pulse rounded-2xl bg-secondary/60" aria-hidden />;
  }

  if (!user) {
    return (
      <Link
        to="/portal/login"
        className={`inline-flex items-center gap-2 rounded-2xl clay-sm px-4 py-2.5 text-sm font-semibold text-foreground/80 lift lift-hover ${compact ? "w-full justify-center" : ""}`}
      >
        <LogIn className="h-4 w-4" /> Login
      </Link>
    );
  }

  const name = profile?.full_name || user.email?.split("@")[0] || "Account";
  const initials = initialsOf(profile?.full_name, user.email);
  const dashPath = dashboardPathFor(primaryRole);

  const doSignOut = async () => {
    await signOut();
    setOpen(false);
    toast.success("Signed out");
    navigate({ to: "/", replace: true });
  };

  return (
    <div ref={ref} className={`relative ${compact ? "w-full" : ""}`}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-2.5 rounded-full clay-sm py-1.5 pl-1.5 pr-3 text-sm font-semibold lift lift-hover ${compact ? "w-full justify-start" : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="grid h-8 w-8 place-items-center overflow-hidden rounded-full clay-teal text-xs font-bold">
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
          ) : (
            initials
          )}
        </span>
        <span className="max-w-[120px] truncate">{name}</span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 rounded-3xl clay p-2 shadow-lg"
        >
          <div className="px-3 py-2.5">
            <div className="text-xs uppercase tracking-wider text-foreground/50">Signed in as</div>
            <div className="mt-0.5 truncate text-sm font-semibold">{name}</div>
            <div className="truncate text-xs text-muted-foreground">{user.email}</div>
            {primaryRole && (
              <span className="mt-2 inline-flex rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-semibold capitalize text-primary">
                {primaryRole.replace("-", " ")}
              </span>
            )}
          </div>
          <div className="my-1 h-px bg-border/60" />
          <MenuLink to={dashPath} icon={LayoutDashboard} label={primaryRole === "patient" ? "My Appointments" : "My Dashboard"} onClick={() => setOpen(false)} />
          {primaryRole === "patient" && (
            <MenuLink to="/my-records" icon={FolderHeart} label="My Records" onClick={() => setOpen(false)} />
          )}
          <MenuLink to="/book" icon={UserIcon} label="Book a Visit" onClick={() => setOpen(false)} />
          <button
            onClick={doSignOut}
            role="menuitem"
            className="mt-1 flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function MenuLink({ to, icon: Icon, label, onClick }: { to: string; icon: React.ComponentType<{ className?: string }>; label: string; onClick: () => void }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      role="menuitem"
      className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold text-foreground/80 hover:bg-white/60"
    >
      <Icon className="h-4 w-4 text-primary" /> {label}
    </Link>
  );
}
