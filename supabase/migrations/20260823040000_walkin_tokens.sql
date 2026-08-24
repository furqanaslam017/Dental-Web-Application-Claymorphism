-- ============================================================
-- WALK-IN / PHONE BOOKING SUPPORT
-- Allow appointments without a patient profile (walk-in or phone)
-- ============================================================

-- Add walk-in patient info columns
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS walkin_name TEXT,
  ADD COLUMN IF NOT EXISTS walkin_phone TEXT;

-- Make patient_id nullable so walk-in appointments can exist without a profile
ALTER TABLE public.appointments
  ALTER COLUMN patient_id DROP NOT NULL;

-- Add a check: either patient_id or walkin_name must be present
ALTER TABLE public.appointments
  ADD CONSTRAINT appointment_patient_or_walkin
  CHECK (patient_id IS NOT NULL OR walkin_name IS NOT NULL);
