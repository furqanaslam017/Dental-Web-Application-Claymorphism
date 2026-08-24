import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { BellRing, Check } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export type NotificationRow = {
  id: string;
  title: string;
  message: string | null;
  type: string;
  is_read: boolean;
  link: string | null;
  created_at: string;
};

/** Realtime in-app notification bell — shared by every portal and the public header. */
export function NotificationBell({ align = "right" }: { align?: "left" | "right" }) {
  const { user } = useAuth();
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) {
      setItems([]);
      return;
    }
    let alive = true;
    const load = async () => {
      const { data } = await supabase
        .from("notifications")
        .select("id, title, message, type, is_read, link, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(25);
      if (alive) setItems((data ?? []) as NotificationRow[]);
    };
    load();

    const ch = supabase
      .channel(`notif-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        () => load(),
      )
      .subscribe();

    return () => {
      alive = false;
      supabase.removeChannel(ch);
    };
  }, [user]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  if (!user) return null;

  const unread = items.filter((n) => !n.is_read).length;

  const markAll = async () => {
    await supabase.from("notifications").update({ is_read: true }).eq("user_id", user.id).eq("is_read", false);
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const markOne = async (id: string) => {
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  return (
    <div className="relative" ref={boxRef}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        className="relative grid h-10 w-10 place-items-center rounded-2xl clay-sm lift lift-hover"
      >
        <BellRing className="h-4 w-4 text-primary" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`absolute z-50 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] rounded-3xl clay p-3 ${align === "right" ? "right-0" : "left-0"}`}
        >
          <div className="flex items-center justify-between px-2 pb-2">
            <div className="font-display text-sm font-semibold">Notifications</div>
            {unread > 0 && (
              <button onClick={markAll} className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                <Check className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {items.length === 0 && (
              <div className="rounded-2xl clay-sm p-6 text-center text-sm text-muted-foreground">
                You're all caught up.
              </div>
            )}
            {items.map((n) => {
              const body = (
                <>
                  <div className="flex items-start gap-2">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.is_read ? "bg-foreground/20" : "bg-primary"}`} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{n.title}</div>
                      {n.message && <div className="text-xs text-muted-foreground line-clamp-2">{n.message}</div>}
                      <div className="mt-1 text-[10px] uppercase tracking-wider text-foreground/40">
                        {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                      </div>
                    </div>
                  </div>
                </>
              );
              return n.link ? (
                <Link
                  key={n.id}
                  to={n.link}
                  onClick={() => {
                    markOne(n.id);
                    setOpen(false);
                  }}
                  className={`block rounded-2xl p-3 transition-colors ${n.is_read ? "hover:bg-white/50" : "clay-mint"}`}
                >
                  {body}
                </Link>
              ) : (
                <button
                  key={n.id}
                  onClick={() => markOne(n.id)}
                  className={`block w-full rounded-2xl p-3 text-left transition-colors ${n.is_read ? "hover:bg-white/50" : "clay-mint"}`}
                >
                  {body}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
