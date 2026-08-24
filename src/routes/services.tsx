import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { Reveal } from "@/components/site/Reveal";
import { services } from "@/lib/site-data";
import { ServiceIcon } from "@/components/site/ServiceIcon";
import { ArrowRight } from "lucide-react";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title: "Services — Verdant Dental" },
      { name: "description", content: "Explore our full range of gentle dental services — cleanings, whitening, implants, orthodontics, pediatric and emergency care." },
      { property: "og:title", content: "Services — Verdant Dental" },
      { property: "og:description", content: "Gentle, modern dental care for every smile." },
    ],
  }),
  component: ServicesPage,
});

const faqs = [
  { q: "Will the treatment hurt?", a: "Most cleanings and check-ups are completely pain-free. For deeper work we use gentle anaesthesia and offer calming sedation options so you stay comfortable." },
  { q: "How much does a visit cost?", a: "A standard check-up and clean starts around Rs 60. We give you a clear written estimate before any treatment begins — no surprises." },
  { q: "Do you accept insurance?", a: "We accept most major insurance plans and can bill directly. Bring your card and we'll handle the paperwork." },
  { q: "What if I have dental anxiety?", a: "You're not alone — many of our patients do. Let us know when booking and we'll build in extra time, quieter rooms and gentle sedation options." },
  { q: "How soon can I be seen?", a: "Most patients get an appointment within the same week. Emergencies are seen the same day whenever possible." },
];

function ServicesPage() {
  return (
    <>
      <PageHeader
        eyebrow="What we do"
        title={<>Everything your smile needs, <span className="gradient-text">under one roof.</span></>}
        subtitle="From routine cleanings to full smile makeovers — modern, gentle, and always explained clearly."
      />

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:auto-rows-[260px]">
          {services.map((s, i) => (
            <Reveal key={s.id} delay={i * 50} className={s.span === "wide" ? "lg:col-span-2" : s.span === "tall" ? "lg:row-span-2" : ""}>
              <div className={`group flex h-full flex-col justify-between rounded-3xl p-6 lift lift-hover ${
                s.tint === "teal" ? "clay-teal" : s.tint === "mint" ? "clay-mint" : s.tint === "sky" ? "clay" : "soft-card"
              }`}>
                <div>
                  <div className="grid h-14 w-14 place-items-center rounded-2xl clay-sm text-primary">
                    <ServiceIcon name={s.icon} className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 font-display text-xl font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm text-foreground/75">{s.description}</p>
                </div>
                <div className="mt-6 flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-foreground/80">{s.price}</span>
                  <Link
                    to="/book"
                    search={{ service: s.id } as never}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-white/80 px-4 py-2 text-sm font-semibold text-primary lift lift-hover"
                  >
                    Book <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
        <Reveal>
          <div className="text-center">
            <p className="text-sm font-medium text-primary">Common questions</p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">You asked, we answered</h2>
          </div>
        </Reveal>
        <Reveal delay={120}>
          <div className="mt-10 rounded-3xl clay p-3 sm:p-6">
            <Accordion type="single" collapsible className="w-full">
              {faqs.map((f, i) => (
                <AccordionItem key={i} value={`item-${i}`} className="border-b border-border/60 last:border-0">
                  <AccordionTrigger className="text-left text-base font-semibold hover:no-underline">
                    {f.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground">
                    {f.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </Reveal>
      </section>
    </>
  );
}
