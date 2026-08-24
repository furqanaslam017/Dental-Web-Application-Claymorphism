import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Realtime transport abstraction.
 *
 * Currently backed by Supabase Realtime (WebSocket). If you later self-host a
 * socket.io server, swap ONLY the body of `subscribeToTable` below — every
 * caller in the app uses this hook and needs no change.
 *
 * socket.io swap sketch:
 *   const socket = io(import.meta.env.VITE_SOCKET_URL);
 *   socket.on(`${table}:change`, onChange);
 *   return () => socket.disconnect();
 */
export type RealtimeChange = {
  eventType: "INSERT" | "UPDATE" | "DELETE";
  new: Record<string, unknown> | null;
  old: Record<string, unknown> | null;
};

export function useRealtimeTable(
  table: string,
  onChange: (change: RealtimeChange) => void,
  options?: { filter?: string; enabled?: boolean },
) {
  const cb = useRef(onChange);
  cb.current = onChange;

  const filter = options?.filter;
  const enabled = options?.enabled ?? true;

  useEffect(() => {
    if (!enabled) return;

    const channel = supabase
      .channel(`rt:${table}:${filter ?? "all"}`)
      .on(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        "postgres_changes" as any,
        { event: "*", schema: "public", table, ...(filter ? { filter } : {}) },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (payload: any) => {
          cb.current({
            eventType: payload.eventType,
            new: payload.new ?? null,
            old: payload.old ?? null,
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [table, filter, enabled]);
}
