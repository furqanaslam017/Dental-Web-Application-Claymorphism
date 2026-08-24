ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS token_number integer,
  ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS appointments_token_unique
  ON public.appointments (doctor_id, appointment_date, token_number)
  WHERE token_number IS NOT NULL;

CREATE OR REPLACE FUNCTION public.assign_appointment_token()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.token_number IS NULL THEN
    SELECT COALESCE(MAX(token_number), 0) + 1 INTO NEW.token_number
    FROM public.appointments
    WHERE doctor_id = NEW.doctor_id AND appointment_date = NEW.appointment_date;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tg_assign_appointment_token ON public.appointments;
CREATE TRIGGER tg_assign_appointment_token
  BEFORE INSERT ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.assign_appointment_token();

CREATE TABLE IF NOT EXISTS public.clinic_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  queue_date date NOT NULL,
  current_token integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (doctor_id, queue_date)
);

GRANT SELECT ON public.clinic_queue TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clinic_queue TO authenticated;
GRANT ALL ON public.clinic_queue TO service_role;

ALTER TABLE public.clinic_queue ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Queue is readable by everyone" ON public.clinic_queue;
CREATE POLICY "Queue is readable by everyone"
  ON public.clinic_queue FOR SELECT
  USING (true);

ALTER TABLE public.appointments REPLICA IDENTITY FULL;
ALTER TABLE public.clinic_queue REPLICA IDENTITY FULL;

DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.appointments;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.clinic_queue;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;

WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY doctor_id, appointment_date ORDER BY time_slot, created_at) AS rn
  FROM public.appointments WHERE token_number IS NULL
)
UPDATE public.appointments a SET token_number = r.rn FROM ranked r WHERE a.id = r.id;