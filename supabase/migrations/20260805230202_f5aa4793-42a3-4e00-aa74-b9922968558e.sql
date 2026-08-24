-- helper: is this patient row owned by the signed-in user?
CREATE OR REPLACE FUNCTION public.is_my_patient(_patient_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.patients p WHERE p.id = _patient_id AND p.profile_id = auth.uid());
$$;

ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS allergies text,
  ADD COLUMN IF NOT EXISTS chronic_conditions text,
  ADD COLUMN IF NOT EXISTS current_medications text,
  ADD COLUMN IF NOT EXISTS blood_group text;

DO $$ BEGIN
  CREATE TYPE public.treatment_status AS ENUM ('planned','in_progress','completed','cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.treatments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  doctor_id uuid REFERENCES public.doctors(id) ON DELETE SET NULL,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  tooth_ref text,
  status public.treatment_status NOT NULL DEFAULT 'planned',
  cost numeric(12,2),
  started_on date,
  completed_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.treatments TO authenticated;
GRANT ALL ON public.treatments TO service_role;
ALTER TABLE public.treatments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "treatments_select" ON public.treatments FOR SELECT TO authenticated
  USING (public.is_my_patient(patient_id) OR public.current_user_has_any_role('doctor','receptionist','admin','superadmin'));
CREATE POLICY "treatments_insert" ON public.treatments FOR INSERT TO authenticated
  WITH CHECK (public.current_user_has_any_role('doctor','receptionist','admin','superadmin'));
CREATE POLICY "treatments_update" ON public.treatments FOR UPDATE TO authenticated
  USING (public.current_user_has_any_role('doctor','receptionist','admin','superadmin'))
  WITH CHECK (public.current_user_has_any_role('doctor','receptionist','admin','superadmin'));
CREATE POLICY "treatments_delete" ON public.treatments FOR DELETE TO authenticated
  USING (public.current_user_has_any_role('admin','superadmin'));

CREATE TRIGGER trg_treatments_updated BEFORE UPDATE ON public.treatments
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE INDEX IF NOT EXISTS idx_treatments_patient ON public.treatments(patient_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.treatment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  treatment_id uuid NOT NULL REFERENCES public.treatments(id) ON DELETE CASCADE,
  status public.treatment_status,
  note text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.treatment_events TO authenticated;
GRANT ALL ON public.treatment_events TO service_role;
ALTER TABLE public.treatment_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "treatment_events_select" ON public.treatment_events FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.treatments t WHERE t.id = treatment_id
    AND (public.is_my_patient(t.patient_id) OR public.current_user_has_any_role('doctor','receptionist','admin','superadmin'))));
CREATE POLICY "treatment_events_insert" ON public.treatment_events FOR INSERT TO authenticated
  WITH CHECK (public.current_user_has_any_role('doctor','receptionist','admin','superadmin'));

CREATE INDEX IF NOT EXISTS idx_treatment_events_treatment ON public.treatment_events(treatment_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.patient_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  treatment_id uuid REFERENCES public.treatments(id) ON DELETE SET NULL,
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  kind text NOT NULL DEFAULT 'report',
  title text NOT NULL,
  url text NOT NULL,
  public_id text,
  resource_type text,
  mime_type text,
  bytes integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.patient_files TO authenticated;
GRANT ALL ON public.patient_files TO service_role;
ALTER TABLE public.patient_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "patient_files_select" ON public.patient_files FOR SELECT TO authenticated
  USING (public.is_my_patient(patient_id) OR public.current_user_has_any_role('doctor','receptionist','admin','superadmin'));
CREATE POLICY "patient_files_insert" ON public.patient_files FOR INSERT TO authenticated
  WITH CHECK (uploaded_by = auth.uid()
    AND (public.is_my_patient(patient_id) OR public.current_user_has_any_role('doctor','receptionist','admin','superadmin')));
CREATE POLICY "patient_files_delete" ON public.patient_files FOR DELETE TO authenticated
  USING (uploaded_by = auth.uid() OR public.current_user_has_any_role('admin','superadmin'));

CREATE INDEX IF NOT EXISTS idx_patient_files_patient ON public.patient_files(patient_id, created_at DESC);