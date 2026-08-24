import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/site/PageHeader";
import { Reveal } from "@/components/site/Reveal";
import { Phone, Mail, MessageCircle, MapPin, Clock, CheckCircle2 } from "lucide-react";
import { z } from "zod";
import { clinic } from "@/lib/site-data";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — Verdant Dental" },
      { name: "description", content: "Get in touch with Verdant Dental — call, message on WhatsApp, or send us a note." },
      { property: "og:title", content: "Contact — Verdant Dental" },
      { property: "og:description", content: "Get in touch with Verdant Dental." },
    ],
  }),
  component: ContactPage,
});

const schema = z.object({
  name: z.string().trim().min(2, "Please share your name").max(80),
  email: z.string().trim().email("Please share a valid email").max(120),
  message: z.string().trim().min(5, "Tell us a little more").max(1000),
});

function ContactPage() {
  const [values, setValues] = useState({ name: "", email: "", message: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[i.path[0] as string] = i.message));
      setErrors(errs);
      return;
    }
    setErrors({});
    setSent(true);
  };

  const contactBtns = [
    { icon: Phone, label: "Call us", value: clinic.phone, href: `tel:${clinic.phone}`, tint: "clay-teal" },
    { icon: MessageCircle, label: "WhatsApp", value: "Chat with us", href: `https://wa.me/${clinic.whatsapp.replace(/\D/g, "")}`, tint: "clay-mint" },
    { icon: Mail, label: "Email", value: clinic.email, href: `mailto:${clinic.email}`, tint: "clay-sm" },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Say hello"
        title={<>We'd love to <span className="gradient-text">hear from you.</span></>}
        subtitle="Questions, feedback, or ready to book — pick the way that feels easiest."
      />

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-3">
          {contactBtns.map((b) => (
            <Reveal key={b.label}>
              <a href={b.href} className={`flex items-center gap-4 rounded-3xl ${b.tint} p-5 lift lift-hover`}>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/70 text-primary">
                  <b.icon className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-xs uppercase tracking-wider text-foreground/60">{b.label}</div>
                  <div className="font-semibold">{b.value}</div>
                </div>
              </a>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-8 px-4 pb-24 sm:px-6 lg:grid-cols-5 lg:px-8">
        <Reveal className="lg:col-span-3">
          <div className="rounded-3xl clay p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold">Send us a note</h2>
            <p className="mt-2 text-sm text-muted-foreground">We usually reply within a few hours during clinic hours.</p>

            {sent ? (
              <div className="mt-8 flex flex-col items-center rounded-2xl clay-mint p-8 text-center">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-white pop-in">
                  <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                </span>
                <h3 className="mt-4 font-display text-xl font-semibold">Thanks — message on its way</h3>
                <p className="mt-1 text-sm text-foreground/70">We'll be in touch soon.</p>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
                <Field label="Your name" error={errors.name}>
                  <input
                    value={values.name}
                    onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
                    className="w-full rounded-2xl border border-border bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/40"
                    placeholder="Alex Morgan"
                    maxLength={80}
                  />
                </Field>
                <Field label="Email" error={errors.email}>
                  <input
                    type="email"
                    value={values.email}
                    onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
                    className="w-full rounded-2xl border border-border bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/40"
                    placeholder="alex@example.com"
                    maxLength={120}
                  />
                </Field>
                <Field label="Message" error={errors.message}>
                  <textarea
                    rows={5}
                    value={values.message}
                    onChange={(e) => setValues((v) => ({ ...v, message: e.target.value }))}
                    className="w-full resize-none rounded-2xl border border-border bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/40"
                    placeholder="How can we help?"
                    maxLength={1000}
                  />
                </Field>
                <button className="rounded-2xl clay-teal px-6 py-3 text-sm font-semibold lift lift-hover">
                  Send message
                </button>
              </form>
            )}
          </div>
        </Reveal>

        <div className="space-y-6 lg:col-span-2">
          <Reveal>
            <div className="overflow-hidden rounded-3xl clay p-2">
              <iframe
                title="Clinic location"
                src="https://www.openstreetmap.org/export/embed.html?bbox=-71.078%2C42.348%2C-71.054%2C42.362&layer=mapnik&marker=42.355%2C-71.066"
                className="aspect-square w-full rounded-[1.4rem]"
                loading="lazy"
              />
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div className="rounded-3xl clay p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl clay-teal"><Clock className="h-5 w-5" /></span>
                <h3 className="font-display text-lg font-semibold">Clinic hours</h3>
              </div>
              <ul className="mt-4 divide-y divide-border/60 text-sm">
                {clinic.hours.map((h) => (
                  <li key={h.day} className="flex justify-between py-2.5">
                    <span className="text-muted-foreground">{h.day}</span>
                    <span className="font-medium">{h.time}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-start gap-3 rounded-2xl clay-inset p-4">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <p className="text-sm text-muted-foreground">{clinic.address}</p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-amber-600">{error}</span>}
    </label>
  );
}
