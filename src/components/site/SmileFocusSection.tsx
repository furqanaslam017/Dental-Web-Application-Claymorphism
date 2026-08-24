import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";

type Spot = { id: string; label: string; blurb: string; x: number; y: number };

const SPOTS: Spot[] = [
  { id: "molars", label: "Molars", blurb: "Deep grooves trap plaque — sealants and fillings keep decay out.", x: 21, y: 34 },
  { id: "premolars", label: "Premolars", blurb: "Cracks and sensitivity show up here first. Onlays restore the bite.", x: 33, y: 18 },
  { id: "canines", label: "Canines", blurb: "Guide your jaw. Wear here often means grinding — we fit night guards.", x: 50, y: 11 },
  { id: "incisors", label: "Front teeth", blurb: "Chips, gaps and staining — veneers, bonding and whitening.", x: 66, y: 18 },
  { id: "gums", label: "Gum line", blurb: "Bleeding or swelling is early gum disease. Deep cleaning reverses it.", x: 79, y: 40 },
];

/** Decorative upper-arch illustration with clickable focus areas. */
export function SmileFocusSection() {
  const [active, setActive] = useState<Spot>(SPOTS[2]);

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-primary/80">Know your smile</div>
          <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">
            Every tooth tells us something
          </h2>
          <p className="mt-3 max-w-md text-muted-foreground">
            Tap any part of the arch to see what we look for there — and how we treat it, gently.
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            {SPOTS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActive(s)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  active.id === s.id ? "clay-teal text-foreground" : "clay-sm text-foreground/70 hover:text-foreground"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="mt-6 rounded-3xl clay-mint p-6">
            <div className="flex items-center gap-2 font-display text-lg font-semibold">
              <Sparkles className="h-4 w-4" /> {active.label}
            </div>
            <p className="mt-2 text-sm text-foreground/70">{active.blurb}</p>
            <Link
              to="/book"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground lift"
            >
              Get it checked <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="relative rounded-[2rem] clay p-6 sm:p-10">
          <svg viewBox="0 0 400 260" className="w-full" role="img" aria-label="Illustration of an upper dental arch">
            <defs>
              <radialGradient id="archGlow" cx="50%" cy="30%" r="70%">
                <stop offset="0%" stopColor="var(--mint)" stopOpacity="0.55" />
                <stop offset="100%" stopColor="var(--mint)" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="toothFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#e6f6f4" />
              </linearGradient>
            </defs>
            <ellipse cx="200" cy="120" rx="180" ry="120" fill="url(#archGlow)" />
            {Array.from({ length: 16 }).map((_, i) => {
              const t = Math.PI * (0.06 + (i / 15) * 0.88);
              const cx = 200 - Math.cos(t) * 150;
              const cy = 200 - Math.sin(t) * 128;
              const size = i <= 2 || i >= 13 ? 20 : i <= 4 || i >= 11 ? 16 : 13;
              const rot = (t * 180) / Math.PI - 90;
              return (
                <g key={i} transform={`translate(${cx} ${cy}) rotate(${-rot})`}>
                  <rect
                    x={-size / 2}
                    y={-size / 2}
                    width={size}
                    height={size * 1.25}
                    rx={size * 0.42}
                    fill="url(#toothFill)"
                    stroke="color-mix(in oklab, var(--teal) 35%, white)"
                    strokeWidth="1.5"
                  />
                </g>
              );
            })}
          </svg>

          {SPOTS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-label={s.label}
              onClick={() => setActive(s)}
              style={{ left: `${s.x}%`, top: `${s.y}%` }}
              className={`absolute grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-[10px] font-bold transition ${
                active.id === s.id
                  ? "bg-primary text-primary-foreground ring-4 ring-primary/20"
                  : "bg-background/90 text-foreground/70 shadow hover:bg-background"
              }`}
            >
              {SPOTS.indexOf(s) + 1}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
