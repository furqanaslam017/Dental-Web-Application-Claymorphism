-- Queue controls
ALTER TABLE public.clinic_queue
  ADD COLUMN IF NOT EXISTS is_paused boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pause_reason text,
  ADD COLUMN IF NOT EXISTS last_reset_reason text,
  ADD COLUMN IF NOT EXISTS avg_minutes integer NOT NULL DEFAULT 15;

-- Reschedule tracking
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS reschedule_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS previous_date date,
  ADD COLUMN IF NOT EXISTS previous_time_slot text;

-- Notification preferences (opt-in)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS notify_inapp boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_email boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_sms boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS notify_whatsapp boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sms_number text;

-- Allow staff to create notifications for patients; users may delete their own
DROP POLICY IF EXISTS notif_staff_insert ON public.notifications;
CREATE POLICY notif_staff_insert ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    OR public.current_user_has_any_role(VARIADIC ARRAY['superadmin'::app_role,'admin'::app_role,'receptionist'::app_role,'doctor'::app_role])
  );

DROP POLICY IF EXISTS notif_self_delete ON public.notifications;
CREATE POLICY notif_self_delete ON public.notifications
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;

-- Realtime streaming
ALTER TABLE public.notifications REPLICA IDENTITY FULL;
ALTER TABLE public.clinic_queue REPLICA IDENTITY FULL;
ALTER TABLE public.appointments REPLICA IDENTITY FULL;

DO $$
BEGIN
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.clinic_queue; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.appointments; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.invoices; EXCEPTION WHEN duplicate_object THEN NULL; END;
END $$;