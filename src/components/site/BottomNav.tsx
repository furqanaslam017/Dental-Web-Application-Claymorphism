import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Info, Sparkles, Stethoscope, Images, Phone } from "lucide-react";

const items = [
  { to: "/", label: "Home", Icon: Home },
  { to: "/about", label: "About", Icon: Info },
  { to: "/services", label: "Services", Icon: Sparkles },
  { to: "/doctors", label: "Doctors", Icon: Stethoscope },
  { to: "/gallery", label: "Gallery", Icon: Images },
  { to: "/contact", label: "Contact", Icon: Phone },
] as const;

export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 flex justify-center pb-[calc(12px+env(safe-area-inset-bottom))] lg:hidden">
      <div className="glass-menu">
        {items.map(({ to, label, Icon }) => {
          const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
          return (
            <Link key={to} to={to} className={`glass-menu-item${active ? " is-active" : ""}`}>
              <Icon className="h-[1.4rem] w-[1.4rem] shrink-0" />

              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
