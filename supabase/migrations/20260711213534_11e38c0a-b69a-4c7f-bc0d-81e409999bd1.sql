
-- Fix search_path on trigger function
CREATE OR REPLACE FUNCTION public.tg_set_updated_at() RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- Restrict SECURITY DEFINER helpers to authenticated only
REVOKE ALL ON FUNCTION public.has_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.current_user_has_any_role(public.app_role[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_has_any_role(public.app_role[]) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.tg_set_updated_at() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tg_set_updated_at() TO authenticated, service_role;

-- Seed services
INSERT INTO public.services (id, title, short_description, description, price_min, price_max, duration_minutes, icon, tint, span, sort_order) VALUES
('cleaning','Teeth Cleaning','Gentle hygiene visits','Professional scaling and polishing to keep your smile fresh and healthy.',60,120,45,'Sparkles','teal','wide',1),
('whitening','Teeth Whitening','Brighten your smile','Safe, in-clinic whitening that reveals a naturally brighter smile in one session.',180,350,60,'Sun','mint',NULL,2),
('implants','Dental Implants','Permanent tooth replacement','Titanium implants restore function and confidence with natural-looking results.',1200,3000,90,'Anchor','sky','tall',3),
('orthodontics','Orthodontics','Clear aligners & braces','Modern aligners and braces for straighter teeth at any age.',2500,6000,60,'AlignJustify','teal',NULL,4),
('root-canal','Root Canal','Pain-free endodontics','Save your natural tooth with our gentle, modern endodontic care.',400,900,75,'Activity','soft',NULL,5),
('emergency','Emergency Care','Same-day appointments','Fast, compassionate care when unexpected dental pain strikes.',80,300,45,'LifeBuoy','mint','wide',6),
('pediatric','Pediatric Dentistry','Care for little smiles','A warm, child-friendly approach that makes visits fun and stress-free.',50,150,30,'Baby','sky',NULL,7),
('cosmetic','Cosmetic Veneers','Smile makeovers','Custom veneers designed to enhance your smile beautifully and naturally.',800,1500,60,'Gem','teal',NULL,8);

-- Seed doctors (no profile linked yet; admin can link once staff accounts are created)
INSERT INTO public.doctors (slug, name, specialization, bio, years_experience, consultation_fee) VALUES
('amelia-chen','Dr. Amelia Chen','General','Amelia leads our general dentistry team with a gentle, patient-first approach.',12,120),
('marcus-hale','Dr. Marcus Hale','Surgery','Marcus specialises in implants and oral surgery, trusted for precise, painless results.',15,180),
('priya-shah','Dr. Priya Shah','Orthodontics','Priya guides patients through modern aligner and braces treatments with warmth and clarity.',10,150),
('liam-oconnor','Dr. Liam O''Connor','Pediatric','Liam makes every child feel at home — turning first visits into happy memories.',8,100);
