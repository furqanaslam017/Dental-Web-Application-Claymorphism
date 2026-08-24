import { Link } from "@tanstack/react-router";
import { Facebook, Instagram, Twitter, Mail, Phone, MapPin, Sparkles } from "lucide-react";
import { useState } from "react";
import { clinic } from "@/lib/site-data";

export function Footer() {
  const [email, setEmail] = useState("");
  const [ok, setOk] = useState(false);
  return (
    <footer className="mt-24 border-t border-border/60 bg-gradient-to-b from-background to-[color:var(--mint-tint)]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-2xl clay-teal">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="font-display text-lg font-semibold">{clinic.name}</span>
          </div>
          <p className="mt-4 max-w-xs text-sm text-muted-foreground">
            Calm, modern dental care for every smile. Trusted by families across the neighborhood.
          </p>
          <div className="mt-5 flex gap-2">
            {[Facebook, Instagram, Twitter].map((Icon, i) => (
              <a key={i} href="#" aria-label="Social link" className="grid h-11 w-11 place-items-center rounded-2xl clay-sm lift lift-hover text-foreground/70 hover:text-primary">
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-sm font-semibold">Quick links</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            {[
              { to: "/about", label: "About" },
              { to: "/services", label: "Services" },
              { to: "/doctors", label: "Doctors" },
              { to: "/gallery", label: "Gallery" },
              { to: "/book", label: "Book appointment" },
            ].map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="hover:text-foreground">{l.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold">Get in touch</h4>
          <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
            <li className="flex items-start gap-2.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{clinic.address}</span></li>
            <li className="flex items-center gap-2.5"><Phone className="h-4 w-4 shrink-0 text-primary" /><a href={`tel:${clinic.phone}`} className="hover:text-foreground">{clinic.phone}</a></li>
            <li className="flex items-center gap-2.5"><Mail className="h-4 w-4 shrink-0 text-primary" /><a href={`mailto:${clinic.email}`} className="hover:text-foreground">{clinic.email}</a></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold">Smile letters</h4>
          <p className="mt-4 text-sm text-muted-foreground">Monthly tips, offers, and news from the clinic. No spam.</p>
          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (email.includes("@")) { setOk(true); setEmail(""); }
            }}
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="min-w-0 flex-1 rounded-2xl border border-border bg-card px-4 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/40"
            />
            <button className="rounded-2xl clay-teal px-4 py-2.5 text-sm font-semibold lift lift-hover">Join</button>
          </form>
          {ok && <p className="mt-2 text-xs text-emerald-600">Thanks — see you in your inbox soon.</p>}
        </div>
      </div>
      <div className="border-t border-border/60 py-5 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {clinic.name}. Crafted with care.
      </div>
    </footer>
  );
}
