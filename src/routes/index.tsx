import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck, HeartHandshake, Clock3, Award, Star, Quote, CheckCircle2 } from "lucide-react";
import { services } from "@/lib/site-data";
import { Reveal } from "@/components/site/Reveal";
import { ServiceIcon } from "@/components/site/ServiceIcon";
import { SmileFocusSection } from "@/components/site/SmileFocusSection";
import { BookingCalendarSection } from "@/components/site/BookingCalendarSection";
import { HeroSlider } from "@/components/site/HeroSlider";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Verdant Dental — Your Smile, Our Priority" },
      { name: "description", content: "Warm, modern dental care in Boston. Cleanings, whitening, implants and orthodontics — book online in minutes." },
      { property: "og:title", content: "Verdant Dental — Your Smile, Our Priority" },
      { property: "og:description", content: "Warm, modern dental care with easy online booking." },
    ],
  }),
  component: HomePage,
});

const trustBadges = [
  { label: "10+ Years", sub: "Experience" },
  { label: "5,000+", sub: "Happy patients" },
  { label: "12", sub: "Certified specialists" },
  { label: "4.9 ★", sub: "Average rating" },
];

const why = [
  { icon: ShieldCheck, title: "Modern Equipment", body: "Digital scans, laser cleaning, and gentle sedation options.", tint: "clay-teal" },
  { icon: HeartHandshake, title: "Painless Treatment", body: "Comfort-first techniques for calm, easy visits — every time.", tint: "clay-mint" },
  { icon: Award, title: "Experienced Doctors", body: "Board-certified specialists with a warm, family feel.", tint: "clay-sm" },
  { icon: Clock3, title: "Flexible Hours", body: "Evenings and Saturdays open — booking fits your week.", tint: "clay-sm" },
];

const testimonials = [
  { name: "Sara P.", role: "Patient since 2022", stars: 5, quote: "Genuinely the kindest dental team I've ever met. My anxiety just melted away." , tint: "clay-mint" },
  { name: "Marcus L.", role: "Implant patient", stars: 5, quote: "The implant work was flawless — comfortable, quick, and looks completely natural.", tint: "clay-sm" },
  { name: "Nina R.", role: "Family patient", stars: 5, quote: "My kids ask when we're going back. That says everything you need to know.", tint: "clay-teal" },
];

function HomePage() {
  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[var(--gradient-hero)]" />
        <div className="absolute -top-24 -left-24 -z-10 h-72 w-72 rounded-full bg-[color:var(--teal)] opacity-20 blur-3xl" />
        <div className="absolute -bottom-24 -right-16 -z-10 h-96 w-96 rounded-full bg-[color:var(--mint)] opacity-25 blur-3xl" />

        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pt-8 pb-16 sm:px-6 md:grid-cols-2 md:gap-12 md:pt-14 md:pb-24 lg:px-8">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full clay-sm px-4 py-1.5 text-xs font-medium text-foreground/70">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Accepting new patients this week
            </span>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-tight sm:text-5xl md:text-6xl">
              Your smile, <br className="hidden sm:block" />
              <span className="gradient-text">our priority.</span>
            </h1>
            <p className="mt-5 max-w-lg text-base text-muted-foreground sm:text-lg">
              Gentle, modern dental care that puts you at ease from the moment you walk in. Book a visit in under a minute.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/book" className="inline-flex items-center gap-2 rounded-2xl clay-teal px-6 py-3.5 text-sm font-semibold lift lift-hover">
                Book Appointment <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/services" className="inline-flex items-center gap-2 rounded-2xl border border-border bg-card px-6 py-3.5 text-sm font-semibold text-foreground lift lift-hover">
                Our Services
              </Link>
            </div>
          </Reveal>

          <Reveal delay={150} className="relative">
            <HeroSlider />
            <div className="absolute -bottom-4 -left-4 clay-mint float rounded-2xl px-4 py-3 shadow-sm z-30">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 className="h-5 w-5" /> Painless visits
              </div>
            </div>
            <div className="absolute -top-4 -right-4 clay-sm float rounded-2xl px-4 py-3 z-30">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> 4.9 / 5 · 812 reviews
              </div>
            </div>
          </Reveal>
        </div>

        {/* Trust bar */}
        <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
          <Reveal>
            <div className="grid grid-cols-2 gap-3 rounded-3xl clay p-4 sm:grid-cols-4 sm:gap-4 sm:p-6">
              {trustBadges.map((b) => (
                <div key={b.label} className="rounded-2xl clay-inset px-4 py-4 text-center">
                  <div className="font-display text-2xl font-semibold gradient-text">{b.label}</div>
                  <div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">{b.sub}</div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* SERVICES BENTO */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <Reveal>
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-primary">Our services</p>
              <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Care that fits every smile</h2>
            </div>
            <Link to="/services" className="text-sm font-semibold text-primary hover:underline">See all services →</Link>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:auto-rows-[220px]">
          {services.slice(0, 6).map((s, i) => (
            <Reveal key={s.id} delay={i * 60} className={s.span === "wide" ? "lg:col-span-2" : ""}>
              <Link to="/services" className={`group flex h-full flex-col justify-between rounded-3xl p-6 lift lift-hover ${
                s.tint === "teal" ? "clay-teal" : s.tint === "mint" ? "clay-mint" : "soft-card"
              }`}>
                <div className="grid h-12 w-12 place-items-center rounded-2xl clay-sm text-primary">
                  <ServiceIcon name={s.icon} className="h-6 w-6" />
                </div>
                <div className="mt-6">
                  <h3 className="font-display text-xl font-semibold">{s.title}</h3>
                  <p className="mt-1.5 text-sm text-foreground/70">{s.description}</p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary group-hover:gap-2.5 transition-all">
                    Learn more <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* WHY US */}
      <section className="surface-mint">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <Reveal>
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-primary">Why patients choose us</p>
              <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">A calmer way to visit the dentist</h2>
            </div>
          </Reveal>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {why.map((w, i) => (
              <Reveal key={w.title} delay={i * 80}>
                <div className="h-full rounded-3xl clay p-6 lift lift-hover">
                  <div className={`grid h-14 w-14 place-items-center rounded-2xl ${w.tint} text-primary`}>
                    <w.icon className="h-6 w-6" strokeWidth={1.8} />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold">{w.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{w.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <SmileFocusSection />
      <BookingCalendarSection />



      {/* TESTIMONIALS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <Reveal>
          <div className="mb-10 max-w-2xl">
            <p className="text-sm font-medium text-primary">Kind words</p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Real stories from real smiles</h2>
          </div>
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((t, i) => (
            <Reveal key={t.name} delay={i * 100}>
              <div className={`h-full rounded-3xl p-6 lift lift-hover ${t.tint === "soft" ? "soft-card" : t.tint}`}>
                <Quote className="h-8 w-8 text-primary/40" />
                <p className="mt-3 text-[15px] leading-relaxed text-foreground/80">"{t.quote}"</p>
                <div className="mt-6 flex items-center gap-3">
                  <div className="grid h-11 w-11 place-items-center rounded-full clay-sm font-semibold text-primary">
                    {t.name.charAt(0)}
                  </div>
                  <div>
                    <div className="text-sm font-semibold">{t.name}</div>
                    <div className="text-xs text-muted-foreground">{t.role}</div>
                  </div>
                  <div className="ml-auto flex gap-0.5">
                    {Array.from({ length: t.stars }).map((_, j) => (
                      <Star key={j} className="h-4 w-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2.5rem] bg-[var(--gradient-teal)] p-10 sm:p-14 text-center">
            <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10" />
            <div className="relative">
              <h2 className="font-display text-3xl font-semibold text-slate-900 sm:text-4xl">Ready when you are.</h2>
              <p className="mx-auto mt-3 max-w-xl text-slate-800/80">
                Book in under a minute — pick your service, doctor and time.
              </p>
              <Link to="/book" className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-white px-7 py-3.5 text-sm font-semibold text-primary shadow-lg lift lift-hover">
                Book Appointment <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
