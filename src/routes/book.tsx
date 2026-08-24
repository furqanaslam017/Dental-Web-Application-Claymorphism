import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { addDays, format, isBefore, startOfDay } from "date-fns";
import { PageHeader } from "@/components/site/PageHeader";
import { ServiceIcon } from "@/components/site/ServiceIcon";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { createAppointment } from "@/lib/appointments.functions";
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, CheckCircle2, Phone, LifeBuoy, LogIn, UserRound, Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { TeethChart, summarizeTeeth, type TeethMap } from "@/components/site/TeethChart";

const TIME_SLOTS = [
  "09:00","09:30","10:00","10:30","11:00","11:30",
  "13:00","13:30","14:00","14:30","15:00","15:30","16:00","16:30","17:00","17:30",
];

export const Route = createFileRoute("/book")({
  validateSearch: (search: Record<string, unknown>): { service?: string; doctor?: string } => ({
    service: typeof search.service === "string" ? search.service : undefined,
    doctor: typeof search.doctor === "string" ? search.doctor : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Book Appointment — Verdant Dental" },
      { name: "description", content: "Book your dental appointment in under a minute — choose your service, doctor, date and time." },
    ],
  }),
  component: BookPage,
});

type Step = 0 | 1 | 2 | 3 | 4;

type Service = { id: string; title: string; short_description: string | null; icon: string | null; tint: string | null; span: string | null; price_min: number | null; price_max: number | null };
type Doctor = { id: string; name: string; specialization: string; photo_url: string | null; years_experience: number };
type Booked = { doctor_id: string; appointment_date: string; time_slot: string };

function BookPage() {
  const search = Route.useSearch();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const bookFn = useServerFn(createAppointment);

  const [step, setStep] = useState<Step>(0);
  const [services, setServices] = useState<Service[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [booked, setBooked] = useState<Booked[]>([]);
  const [serviceId, setServiceId] = useState<string | undefined>(search.service);
  const [doctorId, setDoctorId] = useState<string | undefined>(search.doctor);
  const [date, setDate] = useState<Date | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [teeth, setTeeth] = useState<TeethMap>({});
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const [token, setToken] = useState<number | null>(null);

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      const [{ data: svc }, { data: docs }, { data: appts }] = await Promise.all([
        supabase.from("services").select("id,title,short_description,icon,tint,span,price_min,price_max").eq("is_active", true).order("sort_order"),
        supabase.from("doctors").select("id,name,specialization,photo_url,years_experience").eq("is_active", true),
        supabase.from("appointments").select("doctor_id, appointment_date, time_slot").gte("appointment_date", format(new Date(), "yyyy-MM-dd")).neq("status", "cancelled"),
      ]);
      setServices(svc ?? []);
      setDoctors(docs ?? []);
      setBooked(appts ?? []);
    })();
  }, []);

  const selectedService = useMemo(() => services.find((s) => s.id === serviceId), [services, serviceId]);
  const selectedDoctor = useMemo(() => doctors.find((d) => d.id === doctorId), [doctors, doctorId]);

  const canNext = () => {
    if (step === 0) return !!serviceId;
    if (step === 1) return true; // teeth step is optional
    if (step === 2) return !!doctorId;
    if (step === 3) return !!date && !!time;
    return true;
  };
  const next = () => canNext() && setStep((s) => Math.min(4, s + 1) as Step);
  const back = () => setStep((s) => Math.max(0, s - 1) as Step);

  const confirm = async () => {
    if (!serviceId || !doctorId || !date || !time) return;
    if (!user) {
      toast.info("Please sign in or create an account to complete your booking.");
      navigate({ to: "/portal/login", search: { redirect: "/book" } as never });
      return;
    }
    setSubmitting(true);
    try {
      const reason = summarizeTeeth(teeth) || undefined;
      const res = await bookFn({ data: {
        service_id: serviceId, doctor_id: doctorId,
        appointment_date: format(date, "yyyy-MM-dd"), time_slot: time,
        reason,
      }});
      setConfirmed(res.id);
      setToken(res.token_number ?? null);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-24 text-center">
        <div className="rounded-3xl clay p-10">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full clay-teal pop-in">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-semibold">You're booked in.</h1>
          {token != null && (
            <div className="mx-auto mt-6 w-fit rounded-3xl clay-mint px-10 py-5">
              <div className="text-[11px] font-semibold uppercase tracking-widest text-foreground/60">Your token</div>
              <div className="font-display text-5xl font-semibold leading-tight">#{token}</div>
            </div>
          )}
          <p className="mt-4 text-muted-foreground">We'll email you a reminder the day before, and your token updates live on the day of your visit.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/my-appointments" className="rounded-2xl clay-teal px-5 py-2.5 text-sm font-semibold lift lift-hover">View my appointments</Link>
            <Link to="/" className="rounded-2xl clay-sm px-5 py-2.5 text-sm font-semibold">Back home</Link>
          </div>

        </div>
      </section>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Book a visit"
        title={<>Let's find a <span className="gradient-text">time that works.</span></>}
        subtitle="A few gentle steps — takes about a minute."
      />
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <div className="rounded-3xl clay p-4 sm:p-6">
          <Progress step={step} />
          <div className="mt-8">
            {step === 0 && <StepService services={services} serviceId={serviceId} onPick={setServiceId} />}
            {step === 1 && <TeethChart value={teeth} onChange={setTeeth} />}
            {step === 2 && <StepDoctor doctors={doctors} doctorId={doctorId} onPick={setDoctorId} />}
            {step === 3 && <StepDateTime doctorId={doctorId!} date={date} time={time} onPickDate={setDate} onPickTime={setTime} booked={booked} />}
            {step === 4 && <StepReview service={selectedService?.title} doctor={selectedDoctor?.name} date={date ? format(date, "EEEE, MMM d") : ""} time={time ?? ""} teeth={teeth} user={user} />}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <button onClick={back} disabled={step === 0} className="inline-flex items-center gap-2 rounded-2xl clay-sm px-5 py-2.5 text-sm font-semibold text-foreground/70 disabled:opacity-40">
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            {step < 4 ? (
              <button onClick={next} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-6 py-3 text-sm font-semibold lift lift-hover">
                {step === 1 && Object.keys(teeth).length === 0 ? "Skip for now" : "Continue"} <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button onClick={confirm} disabled={submitting} className="inline-flex items-center gap-2 rounded-2xl clay-teal px-6 py-3 text-sm font-semibold lift lift-hover disabled:opacity-60">
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {user ? "Confirm Booking" : "Sign in to Confirm"}
              </button>
            )}
          </div>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <a href="tel:+15550182210" className="flex items-center gap-4 rounded-3xl clay-mint p-5 lift lift-hover">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/70 text-primary"><Phone className="h-5 w-5" /></span>
            <div><div className="text-xs uppercase tracking-wider text-foreground/60">Prefer to call?</div><div className="font-semibold">+1 (555) 018-2210</div></div>
          </a>
          <a href="tel:+15550189111" className="flex items-center gap-4 rounded-3xl clay p-5 lift lift-hover">
            <span className="grid h-11 w-11 place-items-center rounded-2xl clay-teal"><LifeBuoy className="h-5 w-5" /></span>
            <div><div className="text-xs uppercase tracking-wider text-foreground/60">Dental emergency</div><div className="font-semibold">+1 (555) 018-9111</div></div>
          </a>
        </div>
      </section>
    </>
  );
}

function Progress({ step }: { step: Step }) {
  const labels = ["Service", "Teeth", "Doctor", "Date & Time", "Review"];
  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <span>Step {step + 1} of {labels.length}</span>
        <span className="text-primary">{labels[step]}</span>
      </div>
      <div className="flex gap-2">
        {labels.map((_, i) => (
          <div key={i} className="h-2 flex-1 rounded-full bg-secondary" style={i <= step ? { background: "var(--gradient-teal)" } : undefined} />
        ))}
      </div>
    </div>
  );
}

function StepService({ services, serviceId, onPick }: { services: Service[]; serviceId?: string; onPick: (id: string) => void }) {
  return (
    <div>
      <h2 className="font-display text-2xl font-semibold">Choose a service</h2>
      <p className="mt-1 text-sm text-muted-foreground">Pick what brings you in — we can adjust later.</p>
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((s) => {
          const active = s.id === serviceId;
          return (
            <button key={s.id} onClick={() => onPick(s.id)} className={`flex flex-col justify-between rounded-3xl p-5 text-left transition-all ${active ? "clay-teal ring-2 ring-primary/50" : "soft-card lift lift-hover"}`}>
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl clay-sm text-primary">
                  <ServiceIcon name={s.icon ?? "Sparkles"} className="h-5 w-5" />
                </span>
                <div>
                  <div className="font-display text-base font-semibold">{s.title}</div>
                  <div className="text-xs text-foreground/60">{s.short_description}</div>
                </div>
                {active && <Check className="ml-auto h-5 w-5 text-primary" />}
              </div>
              <div className="mt-3 text-xs text-foreground/60">Rs {s.price_min}{s.price_max ? ` – Rs ${s.price_max}` : "+"}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StepDoctor({ doctors, doctorId, onPick }: { doctors: Doctor[]; doctorId?: string; onPick: (id: string) => void }) {
  return (
    <div>
      <h2 className="font-display text-2xl font-semibold">Pick your doctor</h2>
      <p className="mt-1 text-sm text-muted-foreground">Choose the specialist you'd like to see.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {doctors.map((d) => {
          const active = d.id === doctorId;
          return (
            <button key={d.id} onClick={() => onPick(d.id)} className={`flex items-center gap-4 rounded-3xl p-4 text-left transition-all ${active ? "clay-teal ring-2 ring-primary/50" : "soft-card lift lift-hover"}`}>
              <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl clay-sm text-primary">
                {d.photo_url ? <img src={d.photo_url} alt={d.name} className="h-16 w-16 rounded-2xl object-cover" /> : <UserRound className="h-7 w-7" />}
              </div>
              <div className="min-w-0">
                <div className="font-display text-base font-semibold">{d.name}</div>
                <div className="text-xs text-primary">{d.specialization}</div>
                <div className="text-xs text-foreground/60">{d.years_experience} yrs</div>
              </div>
              {active && <Check className="ml-auto h-5 w-5 text-primary" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StepDateTime({ doctorId, date, time, onPickDate, onPickTime, booked }: { doctorId: string; date: Date | null; time: string | null; onPickDate: (d: Date) => void; onPickTime: (t: string) => void; booked: Booked[] }) {
  const today = startOfDay(new Date());
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  return (
    <div>
      <h2 className="font-display text-2xl font-semibold">Pick a date & time</h2>
      <p className="mt-1 text-sm text-muted-foreground">Available slots for the next two weeks.</p>
      <div className="mt-6">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><CalendarDays className="h-4 w-4 text-primary" /> Choose a day</div>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {days.map((d) => {
            const active = date && format(d, "yyyy-MM-dd") === format(date, "yyyy-MM-dd");
            const past = isBefore(d, today);
            return (
              <button key={d.toISOString()} disabled={past} onClick={() => onPickDate(d)}
                className={`min-w-[76px] shrink-0 rounded-2xl p-3 text-center transition-all ${active ? "clay-teal" : "clay-sm text-foreground/70"} ${past ? "opacity-40" : ""}`}>
                <div className="text-xs font-semibold uppercase text-foreground/60">{format(d, "EEE")}</div>
                <div className="mt-1 font-display text-xl font-semibold">{format(d, "d")}</div>
                <div className="text-[10px] uppercase text-foreground/50">{format(d, "MMM")}</div>
              </button>
            );
          })}
        </div>
      </div>
      {date && (
        <div className="mt-8">
          <div className="mb-3 text-sm font-semibold">Times for <span className="text-primary">{format(date, "EEEE, MMM d")}</span></div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
            {TIME_SLOTS.map((t) => {
              const dstr = format(date, "yyyy-MM-dd");
              const taken = booked.some((b) => b.doctor_id === doctorId && b.appointment_date === dstr && b.time_slot === t);
              const active = time === t;
              return (
                <button key={t} disabled={taken} onClick={() => onPickTime(t)}
                  className={`rounded-full px-3 py-2.5 text-sm font-semibold ${active ? "clay-teal" : taken ? "clay-sm text-foreground/30 line-through cursor-not-allowed" : "clay-sm text-foreground/80"}`}>
                  {t}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function StepReview({ service, doctor, date, time, teeth, user }: { service?: string; doctor?: string; date: string; time: string; teeth: TeethMap; user: { email?: string | null } | null }) {
  const rows = [
    { label: "Service", value: service ?? "—" },
    { label: "Doctor", value: doctor ?? "—" },
    { label: "Date", value: date },
    { label: "Time", value: time },
  ];
  const teethEntries = Object.entries(teeth);
  return (
    <div>
      <h2 className="font-display text-2xl font-semibold">Review</h2>
      <p className="mt-1 text-sm text-muted-foreground">Confirm your visit details.</p>
      <div className="mt-6 rounded-3xl clay-sm p-6">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between border-b border-border/40 py-3 last:border-0">
            <span className="text-sm text-muted-foreground">{r.label}</span>
            <span className="text-sm font-semibold">{r.value}</span>
          </div>
        ))}
      </div>
      {teethEntries.length > 0 && (
        <div className="mt-4 rounded-3xl clay-sm p-6">
          <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Problem teeth ({teethEntries.length})</div>
          <div className="space-y-2">
            {teethEntries.map(([n, info]) => (
              <div key={n} className="flex items-start gap-3 rounded-2xl bg-background/60 p-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl clay-teal text-xs font-bold">{n}</span>
                <div className="min-w-0 text-sm">
                  <div className="font-semibold">
                    {info.problems.length ? info.problems.join(", ") : "Marked for review"}
                  </div>
                  {info.note && <div className="mt-0.5 text-xs text-foreground/60">{info.note}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {!user && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl clay-mint p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/70"><LogIn className="h-5 w-5 text-primary" /></span>
            <div>
              <div className="font-semibold">One quick step</div>
              <div className="text-sm text-foreground/70">Sign in or create an account to save this visit.</div>
            </div>
          </div>
          <div className="flex gap-2">
            <Link to="/portal/login" search={{ redirect: "/book" } as never} className="rounded-2xl clay-sm px-4 py-2 text-sm font-semibold">Sign in</Link>
            <Link to="/portal/register" className="rounded-2xl clay-teal px-4 py-2 text-sm font-semibold">Create account</Link>
          </div>
        </div>
      )}
    </div>
  );
}
