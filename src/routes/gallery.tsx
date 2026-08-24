import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/site/PageHeader";
import { Reveal } from "@/components/site/Reveal";
import { X } from "lucide-react";
import clinic1 from "@/assets/clinic-1.jpg";
import clinic2 from "@/assets/clinic-2.jpg";
import clinic3 from "@/assets/clinic-3.jpg";
import smile from "@/assets/smile-1.jpg";
import hero from "@/assets/hero-patient.jpg";
import d1 from "@/assets/doctor-1.jpg";

export const Route = createFileRoute("/gallery")({
  head: () => ({
    meta: [
      { title: "Gallery — Verdant Dental" },
      { name: "description", content: "See real patient smiles and take a peek inside our calm, modern clinic." },
      { property: "og:title", content: "Gallery — Verdant Dental" },
      { property: "og:description", content: "Smile transformations and clinic photos." },
    ],
  }),
  component: GalleryPage,
});

const gallery = [
  { src: smile, alt: "Smile makeover", tag: "Before / After", span: "col-span-2 row-span-2" },
  { src: clinic1, alt: "Treatment room", tag: "Clinic" },
  { src: hero, alt: "Happy patient", tag: "Patient" },
  { src: clinic2, alt: "Reception", tag: "Clinic", span: "col-span-2" },
  { src: clinic3, alt: "Tools", tag: "Clinic" },
  { src: d1, alt: "Dr. Amelia", tag: "Team" },
];

function GalleryPage() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <PageHeader
        eyebrow="Real smiles"
        title={<>A look at <span className="gradient-text">our work.</span></>}
        subtitle="A calm, bright space — and the smiles that leave it."
      />

      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {gallery.map((g, i) => (
            <Reveal key={i} delay={i * 60} className={g.span}>
              <button
                onClick={() => setOpen(g.src)}
                className="group relative block h-full w-full overflow-hidden rounded-3xl clay-sm p-1.5 lift lift-hover"
              >
                <img src={g.src} alt={g.alt} loading="lazy" width={1024} height={1024} className="aspect-square h-full w-full rounded-[1.4rem] object-cover transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute bottom-3 left-3 rounded-full bg-white/85 px-3 py-1 text-xs font-semibold text-foreground/80 backdrop-blur">{g.tag}</span>
              </button>
            </Reveal>
          ))}
        </div>
      </section>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-md"
          onClick={() => setOpen(null)}
        >
          <button aria-label="Close" className="absolute right-5 top-5 grid h-11 w-11 place-items-center rounded-2xl bg-white/95 text-foreground">
            <X className="h-5 w-5" />
          </button>
          <img src={open} alt="Enlarged" className="max-h-[85vh] max-w-full rounded-3xl object-contain shadow-2xl" />
        </div>
      )}
    </>
  );
}
