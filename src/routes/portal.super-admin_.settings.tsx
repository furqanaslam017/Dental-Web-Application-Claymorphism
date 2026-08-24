import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, usePortalGuard } from "@/components/portal/PortalShell";
import { signHeroUpload } from "@/lib/staff.functions";
import { toast } from "sonner";
import { ImagePlus, Loader2, Trash2, ArrowUp, ArrowDown, Eye, EyeOff, Upload, Link2 } from "lucide-react";

export const Route = createFileRoute("/portal/super-admin_/settings")({
  head: () => ({
    meta: [
      { title: "System Settings — Verdant Dental" },
      { name: "description", content: "Manage the service catalogue, doctor availability, hero slides and clinic-wide preferences." },
    ],
  }),
  component: SettingsPage,
});

type Service = { id: string; title: string; short_description: string | null; price_min: number; price_max: number | null; is_active: boolean };
type Doctor = { id: string; name: string; specialization: string; consultation_fee: number; is_active: boolean };
type HeroSlide = { id: string; title: string; subtitle: string | null; image_url: string; link_url: string | null; sort_order: number; is_active: boolean };

function SettingsPage() {
  const guard = usePortalGuard(["superadmin"]);
  const [services, setServices] = useState<Service[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [tab, setTab] = useState<"services" | "doctors" | "hero">("services");

  useEffect(() => {
    if (!guard.ok) return;
    (async () => {
      const [s, d, h] = await Promise.all([
        supabase.from("services").select("id, title, short_description, price_min, price_max, is_active").order("sort_order"),
        supabase.from("doctors").select("id, name, specialization, consultation_fee, is_active").order("name"),
        supabase.from("hero_slides").select("id, title, subtitle, image_url, link_url, sort_order, is_active").order("sort_order"),
      ]);
      setServices((s.data as Service[]) ?? []);
      setDoctors((d.data as Doctor[]) ?? []);
      setSlides((h.data as HeroSlide[]) ?? []);
    })();
  }, [guard.ok]);

  if (!guard.ok) return null;

  const toggleService = async (s: Service) => {
    const { error } = await supabase.from("services").update({ is_active: !s.is_active }).eq("id", s.id);
    if (error) return toast.error(error.message);
    setServices((list) => list.map((x) => (x.id === s.id ? { ...x, is_active: !x.is_active } : x)));
  };

  const toggleDoctor = async (d: Doctor) => {
    const { error } = await supabase.from("doctors").update({ is_active: !d.is_active }).eq("id", d.id);
    if (error) return toast.error(error.message);
    setDoctors((list) => list.map((x) => (x.id === d.id ? { ...x, is_active: !x.is_active } : x)));
  };

  return (
    <PortalShell title="System Settings">
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { key: "services", label: "Services" },
          { key: "doctors", label: "Doctors" },
          { key: "hero", label: "Hero Slides" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as typeof tab)}
            className={`rounded-2xl px-4 py-2 text-sm font-semibold transition ${tab === t.key ? "clay-teal" : "clay-sm text-foreground/70"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "services" && (
        <section>
          <h2 className="mb-3 font-display text-lg font-semibold">Service catalogue</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s) => (
              <div key={s.id} className="rounded-3xl clay p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-display font-semibold">{s.title}</div>
                  <button onClick={() => toggleService(s)} className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${s.is_active ? "clay-teal" : "bg-secondary text-foreground/60"}`}>
                    {s.is_active ? "Active" : "Hidden"}
                  </button>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">{s.short_description}</div>
                <div className="mt-3 text-sm font-semibold">Rs {s.price_min}{s.price_max ? ` – Rs ${s.price_max}` : ""}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "doctors" && (
        <section>
          <h2 className="mb-3 font-display text-lg font-semibold">Doctor availability</h2>
          <div className="space-y-3">
            {doctors.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl clay p-4">
                <div>
                  <div className="font-semibold">{d.name}</div>
                  <div className="text-xs text-muted-foreground">{d.specialization} • Rs {Number(d.consultation_fee).toLocaleString()} consultation</div>
                </div>
                <button onClick={() => toggleDoctor(d)} className={`rounded-full px-3 py-1 text-[11px] font-semibold ${d.is_active ? "clay-teal" : "bg-secondary text-foreground/60"}`}>
                  {d.is_active ? "Accepting patients" : "Unavailable"}
                </button>
              </div>
            ))}
            {doctors.length === 0 && <div className="rounded-3xl clay p-6 text-sm text-muted-foreground">No doctors yet.</div>}
          </div>
        </section>
      )}

      {tab === "hero" && <HeroSlidesManager slides={slides} setSlides={setSlides} />}
    </PortalShell>
  );
}

function HeroSlidesManager({ slides, setSlides }: { slides: HeroSlide[]; setSlides: (fn: (prev: HeroSlide[]) => HeroSlide[]) => void }) {
  const signFn = useServerFn(signHeroUpload);
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const uploadFile = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Please keep images under 10 MB");
      return;
    }
    setUploading(true);
    try {
      const ticket = await signFn({});
      const form = new FormData();
      form.append("file", file);
      form.append("api_key", ticket.apiKey);
      form.append("timestamp", String(ticket.timestamp));
      form.append("folder", ticket.folder);
      form.append("signature", ticket.signature);

      const res = await fetch(`https://api.cloudinary.com/v1_1/${ticket.cloudName}/auto/upload`, {
        method: "POST",
        body: form,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Upload failed");
      setImageUrl(json.secure_url as string);
      toast.success("Image uploaded");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const addSlide = async () => {
    if (!title.trim() || !imageUrl.trim()) {
      toast.error("Title and image are required");
      return;
    }
    setSaving(true);
    try {
      const maxOrder = slides.length > 0 ? Math.max(...slides.map((s) => s.sort_order)) : -1;
      const { data, error } = await supabase
        .from("hero_slides")
        .insert({
          title: title.trim(),
          subtitle: subtitle.trim() || null,
          image_url: imageUrl.trim(),
          link_url: linkUrl.trim() || null,
          sort_order: maxOrder + 1,
          is_active: true,
        })
        .select("id, title, subtitle, image_url, link_url, sort_order, is_active")
        .single();
      if (error) throw new Error(error.message);
      setSlides((prev) => [...prev, data as HeroSlide]);
      setTitle("");
      setSubtitle("");
      setImageUrl("");
      setLinkUrl("");
      setShowAdd(false);
      toast.success("Slide added");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const deleteSlide = async (id: string) => {
    const { error } = await supabase.from("hero_slides").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setSlides((prev) => prev.filter((s) => s.id !== id));
    toast.success("Slide removed");
  };

  const toggleSlide = async (s: HeroSlide) => {
    const { error } = await supabase.from("hero_slides").update({ is_active: !s.is_active }).eq("id", s.id);
    if (error) return toast.error(error.message);
    setSlides((prev) => prev.map((x) => (x.id === s.id ? { ...x, is_active: !x.is_active } : x)));
  };

  const moveSlide = async (s: HeroSlide, dir: -1 | 1) => {
    const idx = slides.findIndex((x) => x.id === s.id);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= slides.length) return;
    const other = slides[swapIdx];
    const newOrder = s.sort_order;
    const otherOrder = other.sort_order;
    await Promise.all([
      supabase.from("hero_slides").update({ sort_order: otherOrder }).eq("id", s.id),
      supabase.from("hero_slides").update({ sort_order: newOrder }).eq("id", other.id),
    ]);
    setSlides((prev) => {
      const next = [...prev];
      next[idx] = { ...s, sort_order: otherOrder };
      next[swapIdx] = { ...other, sort_order: newOrder };
      return next.sort((a, b) => a.sort_order - b.sort_order);
    });
  };

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold">Hero slider images</h2>
        <button
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 rounded-2xl clay-teal px-4 py-2 text-sm font-semibold lift lift-hover"
        >
          <ImagePlus className="h-4 w-4" /> Add slide
        </button>
      </div>

      {showAdd && (
        <div className="mb-6 rounded-3xl clay p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Title *</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Teeth Whitening" className="w-full rounded-2xl clay-inset px-4 py-2.5 text-sm outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Link URL (optional)</label>
              <input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="/book or /services" className="w-full rounded-2xl clay-inset px-4 py-2.5 text-sm outline-none" />
            </div>
          </div>
          <div className="mt-4">
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Subtitle (optional)</label>
            <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Short description shown on the slide" className="w-full rounded-2xl clay-inset px-4 py-2.5 text-sm outline-none" />
          </div>

          <div className="mt-4">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-foreground/60">Slide image *</label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <div className="flex-1">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadFile(f);
                  }}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {uploading ? "Uploading…" : "Upload image"}
                </button>
              </div>
              <div className="flex flex-1 items-center gap-2">
                <div className="flex flex-1 items-center gap-2 rounded-2xl clay-inset px-4 py-2.5">
                  <Link2 className="h-4 w-4 text-foreground/50" />
                  <input
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="…or paste image URL"
                    className="flex-1 bg-transparent text-sm outline-none"
                  />
                </div>
              </div>
            </div>

            {imageUrl && (
              <div className="mt-3 overflow-hidden rounded-2xl">
                <img src={imageUrl} alt="Preview" className="max-h-48 w-full object-cover" />
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button onClick={addSlide} disabled={saving} className="rounded-2xl clay-teal px-5 py-2.5 text-sm font-semibold lift lift-hover disabled:opacity-60">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save slide"}
            </button>
            <button onClick={() => setShowAdd(false)} className="rounded-2xl clay-sm px-5 py-2.5 text-sm font-semibold text-muted-foreground">Cancel</button>
          </div>
        </div>
      )}

      {slides.length === 0 ? (
        <div className="rounded-3xl clay p-8 text-center text-sm text-muted-foreground">
          No hero slides yet. Click "Add slide" to upload your first image.
        </div>
      ) : (
        <div className="space-y-3">
          {slides.map((s, i) => (
            <div key={s.id} className="flex flex-col gap-3 rounded-3xl clay p-4 sm:flex-row sm:items-center">
              <div className="h-20 w-full shrink-0 overflow-hidden rounded-2xl sm:h-16 sm:w-24">
                <img src={s.image_url} alt={s.title} className="h-full w-full object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-display font-semibold">{s.title}</span>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-foreground/60">#{s.sort_order}</span>
                </div>
                {s.subtitle && <div className="mt-0.5 truncate text-xs text-muted-foreground">{s.subtitle}</div>}
                {s.link_url && <div className="mt-0.5 text-xs text-primary">{s.link_url}</div>}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button onClick={() => moveSlide(s, -1)} disabled={i === 0} className="grid h-8 w-8 place-items-center rounded-xl clay-sm disabled:opacity-30" title="Move up">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => moveSlide(s, 1)} disabled={i === slides.length - 1} className="grid h-8 w-8 place-items-center rounded-xl clay-sm disabled:opacity-30" title="Move down">
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => toggleSlide(s)} className="grid h-8 w-8 place-items-center rounded-xl clay-sm" title={s.is_active ? "Hide" : "Show"}>
                  {s.is_active ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
                <button onClick={() => deleteSlide(s.id)} className="grid h-8 w-8 place-items-center rounded-xl bg-rose-50 text-rose-600" title="Delete">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
