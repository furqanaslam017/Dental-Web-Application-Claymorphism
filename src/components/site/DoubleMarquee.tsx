import { Sparkles, Stethoscope, ShieldCheck, HeartPulse, Smile, CalendarCheck } from "lucide-react";

const iconMap = { Sparkles, Stethoscope, ShieldCheck, HeartPulse, Smile, CalendarCheck };
type IconName = keyof typeof iconMap;

export type MarqueeItem = { label: string; icon?: IconName };

const topItems: MarqueeItem[] = [
  { label: "Gentle Dental Care", icon: "Smile" },
  { label: "Since 2014", icon: "Sparkles" },
  { label: "Painless Treatments", icon: "HeartPulse" },
  { label: "Certified Specialists", icon: "ShieldCheck" },
  { label: "Same-Week Appointments", icon: "CalendarCheck" },
];

const bottomItems: MarqueeItem[] = [
  { label: "Teeth Whitening", icon: "Sparkles" },
  { label: "Implants", icon: "Stethoscope" },
  { label: "Clear Aligners", icon: "Smile" },
  { label: "Root Canal", icon: "HeartPulse" },
  { label: "Kids Dentistry", icon: "ShieldCheck" },
];

function Row({ items, reverse }: { items: MarqueeItem[]; reverse?: boolean }) {
  const loop = [...items, ...items, ...items];
  return (
    <div className="marquee-row">
      <div className={reverse ? "marquee-track marquee-track-reverse" : "marquee-track"}>
        {loop.map((it, i) => {
          const Icon = it.icon ? iconMap[it.icon] : null;
          return (
            <span key={`${it.label}-${i}`} className="marquee-item">
              {Icon && <Icon className="h-4 w-4 shrink-0 opacity-80" />}
              {it.label}
              <span className="marquee-dot" />
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Two counter-rotating tilted marquee ribbons with a badge in the middle. */
export function DoubleMarquee() {
  return (
    <section aria-hidden="true" className="marquee-wrap">
      <div className="marquee-band marquee-band-top">
        <Row items={topItems} />
      </div>
      <div className="marquee-band marquee-band-bottom">
        <Row items={bottomItems} reverse />
      </div>
      <div className="marquee-badge">
        <div className="marquee-badge-inner">
          <Smile className="h-6 w-6" />
        </div>
      </div>
    </section>
  );
}
