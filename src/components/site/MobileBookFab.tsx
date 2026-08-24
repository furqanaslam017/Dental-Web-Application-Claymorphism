import { Link, useRouterState } from "@tanstack/react-router";
import { CalendarPlus } from "lucide-react";

export function MobileBookFab() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname === "/book") return null;
  return (
    <Link
      to="/book"
      className="fixed bottom-[92px] right-5 z-50 flex items-center gap-2 rounded-full clay-teal px-5 py-3.5 text-sm font-semibold lift lift-hover lg:hidden"
    >
      <CalendarPlus className="h-4 w-4" />
      Book
    </Link>
  );
}
