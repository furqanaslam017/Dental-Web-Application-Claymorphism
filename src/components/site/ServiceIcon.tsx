import {
  Sparkles, Sun, Anchor, AlignJustify, Activity, LifeBuoy, Baby, Gem,
  type LucideIcon,
} from "lucide-react";

const map: Record<string, LucideIcon> = {
  Sparkles, Sun, Anchor, AlignJustify, Activity, LifeBuoy, Baby, Gem,
};

export function ServiceIcon({ name, className }: { name: string; className?: string }) {
  const Icon = map[name] ?? Sparkles;
  return <Icon className={className} strokeWidth={1.8} />;
}
