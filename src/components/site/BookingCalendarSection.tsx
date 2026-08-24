import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { addMonths, endOfMonth, format, isBefore, isSameDay, startOfDay, startOfMonth } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";

const SLOTS = ["09:00", "10:30", "12:00", "14:30", "16:00", "17:30"];
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

/** Landing-page scheduler preview: pick a day and slot, jump into the booking flow. */
export function BookingCalendarSection() {
  // Resolve "today" after hydration so server and client markup match.
  const [today, setToday] = useState<Date | null>(null);
  const [monthCursor, setMonthCursor] = useState<Date | null>(null);
  const [selected, setSelected] = useState<Date | null>(null);

  useEffect(() => {
    const t = startOfDay(new Date());
    setToday(t);
    setMonthCursor(startOfMonth(t));
    setSelected(t);
  }, []);
  const [slot, setSlot] = useState<string>(SLOTS[1]);

  const days = useMemo(() => {
    if (!monthCursor) return [] as (Date | null)[];
    const start = startOfMonth(monthCursor);
    const end = endOfMonth(monthCursor);
    const lead = start.getDay();
    const cells: (Date | null)[] = Array.from({ length: lead }, () => null);
    for (let d = 1; d <= end.getDate(); d++) {
      cells.push(new Date(monthCursor.getFullYear(), monthCursor.getMonth(), d));
    }
    return cells;
  }, [monthCursor]);

  if (!today || !monthCursor || !selected) {
    return (
      <section className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <div className="h-[26rem] rounded-[2rem] clay-sm animate-pulse" />
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
      <div className="grid gap-10 lg:grid-cols-[1.05fr_1fr] lg:items-center">
        <div className="rounded-[2rem] clay p-6 sm:p-8">
          <div className="flex items-center justify-between">
            <div className="font-display text-lg font-semibold">{format(monthCursor, "MMMM yyyy")}</div>
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setMonthCursor((m) => (m ? addMonths(m, -1) : m))}
                className="grid h-9 w-9 place-items-center rounded-full clay-sm lift"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setMonthCursor((m) => (m ? addMonths(m, 1) : m))}
                className="grid h-9 w-9 place-items-center rounded-full clay-sm lift"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wider text-foreground/50">
            {WEEKDAYS.map((w, i) => (
              <div key={i}>{w}</div>
            ))}
          </div>

          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {days.map((d, i) => {
              if (!d) return <div key={`e${i}`} />;
              const past = isBefore(d, today);
              const closed = d.getDay() === 0;
              const isSel = isSameDay(d, selected);
              return (
                <button
                  key={d.toISOString()}
                  type="button"
                  disabled={past || closed}
                  onClick={() => setSelected(d)}
                  className={`aspect-square rounded-2xl text-sm font-semibold transition ${
                    isSel
                      ? "clay-teal text-foreground"
                      : past || closed
                        ? "text-foreground/25"
                        : "clay-sm text-foreground/75 hover:text-foreground"
                  }`}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {SLOTS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSlot(s)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${
                  slot === s ? "bg-primary text-primary-foreground" : "clay-sm text-foreground/70"
                }`}
              >
                <Clock className="h-3.5 w-3.5" /> {s}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-primary/80">Book in seconds</div>
          <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Pick a day that suits you</h2>
          <p className="mt-3 max-w-md text-muted-foreground">
            Live availability, instant confirmation and a token number so you know exactly when it&apos;s your turn.
          </p>

          <div className="mt-6 rounded-3xl clay-mint p-6">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <CalendarDays className="h-4 w-4" />
              {format(selected, "EEEE, d MMMM")} · {slot}
            </div>
            <Link
              to="/book"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground lift"
            >
              Continue booking
            </Link>
            <p className="mt-3 text-xs text-foreground/60">
              Sundays closed · Emergency slots kept free every morning.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
