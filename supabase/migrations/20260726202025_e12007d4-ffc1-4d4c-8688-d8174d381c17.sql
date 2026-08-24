REVOKE ALL ON FUNCTION public.assign_appointment_token() FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS "Staff can manage queue" ON public.clinic_queue;
CREATE POLICY "Staff can manage queue"
  ON public.clinic_queue FOR ALL
  TO authenticated
  USING (public.current_user_has_any_role('receptionist','doctor','admin','superadmin'))
  WITH CHECK (public.current_user_has_any_role('receptionist','doctor','admin','superadmin'));

DROP TRIGGER IF EXISTS tg_clinic_queue_updated_at ON public.clinic_queue;
CREATE TRIGGER tg_clinic_queue_updated_at
  BEFORE UPDATE ON public.clinic_queue
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();