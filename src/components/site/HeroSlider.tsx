import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { Link } from "@tanstack/react-router";

type Slide = {
  id: string;
  title: string;
  subtitle: string | null;
  image_url: string;
  link_url: string | null;
  sort_order: number;
};

const FALLBACK_SLIDES: Slide[] = [
  {
    id: "fb-1",
    title: "Teeth Cleaning",
    subtitle: "Gentle hygiene visits — keep your smile fresh and healthy.",
    image_url: "",
    link_url: "/book",
    sort_order: 0,
  },
  {
    id: "fb-2",
    title: "Teeth Whitening",
    subtitle: "Brighten your smile in just one session.",
    image_url: "",
    link_url: "/book",
    sort_order: 1,
  },
  {
    id: "fb-3",
    title: "Dental Implants",
    subtitle: "Permanent tooth replacement with natural-looking results.",
    image_url: "",
    link_url: "/book",
    sort_order: 2,
  },
];

const AUTOPLAY_MS = 5000;

export function HeroSlider() {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [current, setCurrent] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await supabase
        .from("hero_slides")
        .select("id, title, subtitle, image_url, link_url, sort_order")
        .eq("is_active", true)
        .order("sort_order");
      if (alive) {
        const list = (data as Slide[]) ?? [];
        setSlides(list.length > 0 ? list : FALLBACK_SLIDES);
        setLoaded(true);
      }
    })();
    return () => { alive = false; };
  }, []);

  const count = slides.length;
  const go = useCallback((dir: number) => {
    setCurrent((c) => (c + dir + count) % count);
  }, [count]);

  const goTo = useCallback((idx: number) => setCurrent(idx), []);

  useEffect(() => {
    if (count <= 1) return;
    const timer = setInterval(() => setCurrent((c) => (c + 1) % count), AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [count]);

  if (!loaded) {
    return (
      <div className="relative mx-auto aspect-square w-full max-w-md">
        <div className="h-full w-full rounded-[2.5rem] clay animate-pulse" />
      </div>
    );
  }

  if (count === 0) return null;

  return (
    <div className="relative mx-auto aspect-square w-full max-w-md sm:aspect-[4/3] lg:aspect-square">
      <div className="absolute -inset-6 rounded-[3rem] bg-[color:var(--teal-soft)]/40 blur-2xl" />

      <div className="relative h-full w-full overflow-hidden rounded-[2.5rem] clay p-2">
        {/* Slides */}
        <div className="relative h-full w-full overflow-hidden rounded-[2rem]">
          {slides.map((slide, i) => (
            <div
              key={slide.id}
              className="absolute inset-0 transition-opacity duration-700 ease-out"
              style={{ opacity: i === current ? 1 : 0, zIndex: i === current ? 10 : 1 }}
            >
              {slide.image_url ? (
                <img
                  src={slide.image_url}
                  alt={slide.title}
                  className="h-full w-full object-cover"
                  loading={i === 0 ? "eager" : "lazy"}
                />
              ) : (
                <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[color:var(--mint-tint)] to-[color:var(--teal-soft)]/30">
                  <div className="text-center px-6">
                    <Sparkles className="mx-auto h-12 w-12 text-primary/60" />
                    <div className="mt-3 font-display text-xl font-semibold text-foreground/80">{slide.title}</div>
                  </div>
                </div>
              )}

              {/* Overlay gradient for text readability */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

              {/* Slide content */}
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                <h3 className="font-display text-lg font-semibold text-white drop-shadow-md sm:text-xl">
                  {slide.title}
                </h3>
                {slide.subtitle && (
                  <p className="mt-1 text-sm text-white/85 line-clamp-2 sm:text-base">
                    {slide.subtitle}
                  </p>
                )}
                {slide.link_url && (
                  <Link
                    to={slide.link_url}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-4 py-2 text-xs font-semibold text-primary backdrop-blur-sm transition hover:bg-white sm:text-sm"
                  >
                    Learn more
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Arrow controls */}
        {count > 1 && (
          <>
            <button
              aria-label="Previous slide"
              onClick={() => go(-1)}
              className="absolute left-2 top-1/2 z-20 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-foreground shadow-md backdrop-blur-sm transition hover:bg-white sm:h-10 sm:w-10"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              aria-label="Next slide"
              onClick={() => go(1)}
              className="absolute right-2 top-1/2 z-20 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-foreground shadow-md backdrop-blur-sm transition hover:bg-white sm:h-10 sm:w-10"
            >
              <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </>
        )}

        {/* Dots indicator */}
        {count > 1 && (
          <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 gap-1.5">
            {slides.map((_, i) => (
              <button
                key={i}
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => goTo(i)}
                className={`h-2 rounded-full transition-all ${
                  i === current ? "w-6 bg-white" : "w-2 bg-white/50 hover:bg-white/70"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
