import { createFileRoute } from "@tanstack/react-router";
import { HeartHandshake, ShieldCheck, Lightbulb, Users } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { Reveal } from "@/components/site/Reveal";
import clinic1 from "@/assets/clinic-1.jpg";
import clinic2 from "@/assets/clinic-2.jpg";
import clinic3 from "@/assets/clinic-3.jpg";
import smile from "@/assets/smile-1.jpg";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — Verdant Dental" },
      { name: "description", content: "Our story, values, and the calm neighbourhood clinic we've built together over 10+ years." },
      { property: "og:title", content: "About — Verdant Dental" },
      { property: "og:description", content: "A calm neighbourhood dental clinic built on trust, gentleness and care." },
    ],
  }),
  component: AboutPage,
});

const milestones = [
  { year: "2014", title: "Founded", body: "Verdant opens with two chairs and a big idea: dentistry can feel gentle." },
  { year: "2017", title: "Expanded", body: "Grew to six operatories and welcomed our first orthodontist." },
  { year: "2020", title: "Recognised", body: "Voted best neighbourhood clinic three years in a row." },
  { year: "2024", title: "Reimagined", body: "Refreshed the space with quiet rooms, natural light and calmer waiting." },
];

const values = [
  { icon: HeartHandshake, title: "Patient Care", body: "Every visit begins by listening — no rush, no upselling.", tint: "clay-mint" },
  { icon: ShieldCheck, title: "Hygiene Standards", body: "Hospital-grade sterilisation on every tool, every time.", tint: "clay-teal" },
  { icon: Lightbulb, title: "Innovation", body: "Digital scans, quieter tools, calmer sedation options.", tint: "clay-sm" },
  { icon: Users, title: "Community", body: "Free school visits and quarterly senior clinics.", tint: "clay-sm" },
];

function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="About Verdant"
        title={<>A calm neighbourhood clinic <span className="gradient-text">built on trust.</span></>}
        subtitle="For over a decade we've cared for families across the neighbourhood — one gentle appointment at a time."
      />

      {/* Story */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <Reveal>
            <div className="overflow-hidden rounded-[2.5rem] clay p-2">
              <img src={clinic1} alt="Our clinic" width={1024} height={1024} loading="lazy" className="h-full w-full rounded-[2rem] object-cover" />
            </div>
          </Reveal>
          <Reveal delay={120}>
            <p className="text-sm font-medium text-primary">Our story</p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Dentistry, softer.</h2>
            <p className="mt-4 text-muted-foreground">
              Verdant started with a simple frustration — clinics that felt cold. We built the opposite: warm rooms, honest conversations, and modern care that respects your time and your nerves.
            </p>
            <p className="mt-4 text-muted-foreground">
              Today our team looks after over 5,000 patients across four specialities, and we still hold to the same idea we started with.
            </p>
          </Reveal>
        </div>
      </section>

      {/* Timeline */}
      <section className="surface-mint">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <Reveal>
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-primary">Milestones</p>
              <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">A decade of gentle care</h2>
            </div>
          </Reveal>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {milestones.map((m, i) => (
              <Reveal key={m.year} delay={i * 80}>
                <div className="h-full rounded-3xl clay p-6 lift lift-hover">
                  <div className="font-display text-3xl font-semibold gradient-text">{m.year}</div>
                  <h3 className="mt-3 font-display text-lg font-semibold">{m.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{m.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <Reveal>
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-primary">What we stand for</p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Our values</h2>
          </div>
        </Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {values.map((v, i) => (
            <Reveal key={v.title} delay={i * 80}>
              <div className={`h-full rounded-3xl p-6 lift lift-hover ${v.tint === "soft" ? "soft-card" : v.tint}`}>
                <div className="grid h-14 w-14 place-items-center rounded-2xl clay-sm text-primary">
                  <v.icon className="h-6 w-6" strokeWidth={1.8} />
                </div>
                <h3 className="mt-5 font-display text-lg font-semibold">{v.title}</h3>
                <p className="mt-2 text-sm text-foreground/80">{v.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Facility bento */}
      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mb-8 max-w-2xl">
            <p className="text-sm font-medium text-primary">Our space</p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Room to breathe</h2>
          </div>
        </Reveal>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {[clinic1, clinic2, smile, clinic3].map((src, i) => (
            <Reveal key={i} delay={i * 60} className={i === 0 ? "col-span-2 row-span-2" : ""}>
              <div className="h-full overflow-hidden rounded-3xl clay-sm p-1.5">
                <img src={src} alt="Clinic" loading="lazy" width={1024} height={1024} className="h-full w-full rounded-[1.4rem] object-cover" />
              </div>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
