-- ============ HERO SLIDES ============
-- Admin-managed carousel slides for the homepage hero section.
-- Each slide shows a service image + title that rotates automatically.

CREATE TABLE IF NOT EXISTS public.hero_slides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  subtitle text,
  image_url text NOT NULL,
  link_url text,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.hero_slides TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hero_slides TO authenticated;
GRANT ALL ON public.hero_slides TO service_role;
ALTER TABLE public.hero_slides ENABLE ROW LEVEL SECURITY;

-- Anyone can view active slides (public homepage)
CREATE POLICY "public read hero_slides" ON public.hero_slides FOR SELECT TO anon
  USING (is_active = true);

CREATE POLICY "auth read hero_slides" ON public.hero_slides FOR SELECT TO authenticated
  USING (true);

-- Only admins can create/update/delete
CREATE POLICY "admins manage hero_slides" ON public.hero_slides FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS hero_slides_updated_at ON public.hero_slides;
CREATE TRIGGER hero_slides_updated_at
  BEFORE UPDATE ON public.hero_slides
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
