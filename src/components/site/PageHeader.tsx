import type { ReactNode } from "react";
import { Reveal } from "./Reveal";

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-[var(--gradient-hero)] opacity-70" />
      <div className="mx-auto max-w-5xl px-4 pt-14 pb-14 text-center sm:px-6 sm:pt-20 sm:pb-20 lg:px-8">
        <Reveal>
          {eyebrow && (
            <span className="inline-flex rounded-full clay-sm px-4 py-1.5 text-xs font-medium text-primary-foreground/80">
              {eyebrow}
            </span>
          )}
          <h1 className="mt-4 font-display text-4xl font-semibold sm:text-5xl md:text-6xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
              {subtitle}
            </p>
          )}
          {children && <div className="mt-8">{children}</div>}
        </Reveal>
      </div>
    </section>
  );
}
