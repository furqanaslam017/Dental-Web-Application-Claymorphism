-- ============================================================
-- PHASE 2: TREATMENT PLANS
-- Multi-step treatment plans with progress tracking, cost estimates,
-- and linked appointments per patient
-- ============================================================

-- ============ TREATMENT PLANS ============
CREATE TABLE IF NOT EXISTS public.treatment_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  doctor_id UUID REFERENCES public.doctors(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  diagnosis TEXT,
  total_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount NUMERIC(12,2) NOT NULL DEFAULT 0,
  final_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'proposed', -- proposed, approved, in_progress, completed, cancelled
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.treatment_plans TO authenticated;
GRANT ALL ON public.treatment_plans TO service_role;
ALTER TABLE public.treatment_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "treatment_plans_read" ON public.treatment_plans FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.patients p WHERE p.id = patient_id AND p.profile_id = auth.uid())
    OR public.current_user_has_any_role('superadmin','admin','doctor','receptionist')
  );
CREATE POLICY "treatment_plans_write" ON public.treatment_plans FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','doctor','receptionist'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin','doctor','receptionist'));

DROP TRIGGER IF EXISTS treatment_plans_updated_at ON public.treatment_plans;
CREATE TRIGGER treatment_plans_updated_at
  BEFORE UPDATE ON public.treatment_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ TREATMENT PLAN STEPS ============
-- Individual steps/procedures within a treatment plan
CREATE TABLE IF NOT EXISTS public.treatment_plan_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  treatment_plan_id UUID NOT NULL REFERENCES public.treatment_plans(id) ON DELETE CASCADE,
  step_number INT NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  description TEXT,
  cost NUMERIC(10,2) NOT NULL DEFAULT 0,
  appointment_id UUID REFERENCES public.appointments(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, scheduled, in_progress, completed, skipped
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.treatment_plan_steps TO authenticated;
GRANT ALL ON public.treatment_plan_steps TO service_role;
ALTER TABLE public.treatment_plan_steps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "treatment_steps_read" ON public.treatment_plan_steps FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.treatment_plans tp WHERE tp.id = treatment_plan_id
      AND EXISTS (SELECT 1 FROM public.patients p WHERE p.id = tp.patient_id AND p.profile_id = auth.uid()))
    OR public.current_user_has_any_role('superadmin','admin','doctor','receptionist')
  );
CREATE POLICY "treatment_steps_write" ON public.treatment_plan_steps FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','doctor','receptionist'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin','doctor','receptionist'));

DROP TRIGGER IF EXISTS treatment_plan_steps_updated_at ON public.treatment_plan_steps;
CREATE TRIGGER treatment_plan_steps_updated_at
  BEFORE UPDATE ON public.treatment_plan_steps
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
