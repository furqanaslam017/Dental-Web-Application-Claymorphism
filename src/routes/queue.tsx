import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useRealtimeTable } from "@/hooks/use-realtime";
import { patientsAhead, etaLabel } from "@/lib/queue-eta";
import { Radio, Ticket, PauseCircle } from "lucide-react";
import { format } from "date-fns";

const searchSchema = z.object({
  d: z.string().uuid().optional(),
  t: z.coerce.number().int().min(1).max(500).optional(),
});

export const Route = createFileRoute("/queue")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Live token queue — Verdant Dental" },
      { name: "description", content: "Track the token being served right now at Verdant Dental and see your estimated waiting time, live." },
      { property: "og:title", content: "Live token queue — Verdant Dental" },
      { property: "og:description", content: "See the token currently being served and your estimated wait." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LiveQueuePage,
});

type QueueRow = {
  doctor_id: string;
  queue_date: string;
  current_token: number;
  is_paused?: boolean;
  pause_reason?: string | null;
  avg_minutes?: number;
};
type Doctor = { id: string; name: string; specialization: string | null };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Appt = any;

function LiveQueuePage() {
  const { d: doctorId, t: myToken } = Route.useSearch();
  const today = format(new Date(), "yyyy-MM-dd");
  const [queue, setQueue] = useState<Record<string, QueueRow>>({});
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appts, setAppts] = useState<Appt[]>([]);
  const [, setTick] = useState(0);

  const load = useCallback(async () => {
    const [{ data: q }, { data: docs }, apRes] = await Promise.all([
      supabase
        .from("clinic_queue")
        .select("doctor_id, queue_date, current_token, is_paused, pause_reason, avg_minutes")
        .eq("queue_date", today),
      supabase.from("doctors").select("id, name, specialization").eq("is_active", true),
      supabase
        .from("appointments")
        .select("id, token_number, doctor_id, walkin_name, reason, status, services(title), patients(profiles(full_name))")
        .eq("appointment_date", today)
        .order("token_number"),
    ]);
    let apptsData = apRes.data;
    if (apRes.error) {
      // Fallback: try without walkin_name in case migration hasn't been applied yet
      const { data: ap2 } = await supabase
        .from("appointments")
        .select("id, token_number, doctor_id, reason, status, services(title), patients(profiles(full_name))")
        .eq("appointment_date", today)
        .order("token_number");
      apptsData = ap2 as Appt[] | null;
    }
    const map: Record<string, QueueRow> = {};
    ((q as QueueRow[]) ?? []).forEach((r) => { map[r.doctor_id] = r; });
    setQueue(map);
    setDoctors((docs as Doctor[]) ?? []);
    setAppts(apptsData ?? []);
  }, [today]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  useRealtimeTable("clinic_queue", (change) => {
    const row = (change.new ?? change.old) as QueueRow | null;
    if (!row || row.queue_date !== today) return;
    setQueue((prev) => ({ ...prev, [row.doctor_id]: { ...prev[row.doctor_id], ...row } }));
  });
  useRealtimeTable("appointments", () => load());

  const shown = doctorId ? doctors.filter((x) => x.id === doctorId) : doctors;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:py-14">
      <div className="text-xs font-semibold uppercase tracking-widest text-primary/80">Live queue</div>
      <h1 className="mt-2 flex flex-wrap items-center gap-3 font-display text-3xl font-semibold sm:text-4xl">
        Now serving
        <span className="inline-flex items-center gap-1 rounded-full bg-mint/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
          <Radio className="h-3 w-3 animate-pulse" /> Live
        </span>
      </h1>
      <p className="mt-2 text-muted-foreground">Updates automatically as the clinic calls the next patient.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {shown.length === 0 && (
          <div className="rounded-3xl clay-sm p-10 text-center text-sm text-muted-foreground sm:col-span-2">
            No active queue right now.
          </div>
        )}
        {shown.map((doc) => {
          const q = queue[doc.id];
          const serving = q?.current_token ?? 0;
          const avg = q?.avg_minutes ?? 15;
          const paused = !!q?.is_paused;
          const mine = doctorId === doc.id ? myToken ?? null : null;
          const ahead = patientsAhead(mine, serving);
          const isTurn = mine != null && serving === mine;
          const docAppts = appts.filter((a) => a.doctor_id === doc.id);
          const currentAppt = serving > 0 ? docAppts.find((a) => a.token_number === serving) : null;
          const myAppt = mine != null ? docAppts.find((a) => a.token_number === mine) : null;
          const upcomingTokens = docAppts
            .filter((a) => a.token_number != null && a.token_number > serving && a.status !== "cancelled")
            .slice(0, 5);
          return (
            <div key={doc.id} className={`rounded-3xl p-6 ${isTurn ? "clay-teal" : "clay-mint"}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="font-display font-semibold">{doc.name}</div>
                {paused && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                    <PauseCircle className="h-3 w-3" /> Paused
                  </span>
                )}
              </div>
              <div className="text-sm text-foreground/60">{doc.specialization}</div>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Now serving</div>
                  <div className="font-display text-4xl font-semibold">{serving > 0 ? `#${serving}` : "—"}</div>
                  {currentAppt && (
                    <div className="mt-1 text-xs text-foreground/60">
                      {currentAppt.services?.title && <span>{currentAppt.services.title}</span>}
                      {currentAppt.reason && <span> • {currentAppt.reason}</span>}
                    </div>
                  )}
                </div>
                {mine != null && (
                  <div className="text-right">
                    <div className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Your token</div>
                    <div className="inline-flex items-center gap-1 font-display text-4xl font-semibold">
                      <Ticket className="h-5 w-5" />#{mine}
                    </div>
                    {myAppt && (
                      <div className="mt-1 text-xs text-foreground/60">
                        {myAppt.services?.title && <span>{myAppt.services.title}</span>}
                        {myAppt.reason && <span> • {myAppt.reason}</span>}
                      </div>
                    )}
                  </div>
                )}
              </div>
              {paused && (
                <div className="mt-3 rounded-2xl bg-background/60 px-3 py-2 text-xs text-foreground/70">
                  Queue paused{q?.pause_reason ? ` — ${q.pause_reason}` : ""}. Estimates resume shortly.
                </div>
              )}
              {mine != null && (
                <div className="mt-4 text-sm text-foreground/70">
                  {isTurn
                    ? "It's your turn — please head to the treatment room."
                    : ahead && ahead > 0
                      ? `${ahead} ${ahead === 1 ? "patient" : "patients"} ahead • estimated wait ${etaLabel(ahead, avg)}`
                      : `You're next — estimated wait ${etaLabel(0, avg)}`}
                </div>
              )}

              {/* Upcoming tokens list */}
              {upcomingTokens.length > 0 && (
                <div className="mt-4 border-t border-foreground/10 pt-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-foreground/50">Upcoming tokens</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {upcomingTokens.map((a) => {
                      const isMine = a.token_number === mine;
                      const pName = a.patients?.profiles?.full_name ?? a.walkin_name ?? "Walk-in";
                      return (
                        <div key={a.id} className={`rounded-xl px-3 py-1.5 text-xs ${isMine ? "clay-teal font-bold" : "clay-sm"}`}>
                          <span className="inline-flex items-center gap-1">
                            <Ticket className="h-3 w-3" /> #{a.token_number}
                          </span>
                          <span className="ml-1.5 text-foreground/60">{pName}</span>
                          {a.services?.title && <span className="ml-1.5 text-foreground/40">• {a.services.title}</span>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
