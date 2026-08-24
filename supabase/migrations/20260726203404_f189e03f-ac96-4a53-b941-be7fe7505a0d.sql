DROP POLICY IF EXISTS logs_superadmin_read ON public.activity_logs;
CREATE POLICY logs_staff_read ON public.activity_logs
FOR SELECT TO authenticated
USING (public.current_user_has_any_role('superadmin','admin','receptionist'));