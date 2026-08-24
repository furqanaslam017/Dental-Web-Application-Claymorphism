import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/site/PageHeader";
import { Reveal } from "@/components/site/Reveal";
import { doctors, type Doctor } from "@/lib/site-data";
import { CalendarPlus } from "lucide-react";

export const Route = createFileRoute("/doctors")({
  head: () => ({
    meta: [
      { title: "Our Doctors — Verdant Dental" },
      { name: "description", content: "Meet the friendly, experienced dentists and specialists at Verdant Dental." },
      { property: "og:title", content: "Our Doctors — Verdant Dental" },
      { property: "og:description", content: "Warm, board-certified doctors ready to care for your smile." },
    ],
  }),
  component: DoctorsPage,
});

const filters: Array<Doctor["specialization"] | "All"> = ["All", "General", "Orthodontics", "Surgery", "Pediatric"];

function DoctorsPage() {
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const list = filter === "All" ? doctors : doctors.filter((d) => d.specialization === filter);

  return (
    <>
      <PageHeader
        eyebrow="Our team"
        title={<>Meet the people <span className="gradient-text">behind your smile.</span></>}
        subtitle="Warm, board-certified specialists who take the time to listen — and to explain."
      />

      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mb-8 flex flex-wrap justify-center gap-2">
            {filters.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                  filter === f ? "clay-teal" : "clay-sm text-muted-foreground hover:text-foreground"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </Reveal>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((d, i) => (
            <Reveal key={d.id} delay={i * 80}>
              <div className="group relative h-full overflow-hidden rounded-3xl clay p-4 lift lift-hover">
                <div className="overflow-hidden rounded-2xl">
                  <img src={d.photo} alt={d.name} width={1024} height={1024} loading="lazy" className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                </div>
                <div className="mt-5">
                  <h3 className="font-display text-lg font-semibold">{d.name}</h3>
                  <p className="text-sm text-primary">{d.specialization}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{d.years} years experience</p>
                  <p className="mt-3 text-sm text-foreground/70">{d.bio}</p>
                  <Link
                    to="/book"
                    search={{ doctor: d.id } as never}
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl clay-teal px-4 py-2.5 text-sm font-semibold lift lift-hover"
                  >
                    <CalendarPlus className="h-4 w-4" /> Book with {d.name.split(" ")[1]}
                  </Link>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
