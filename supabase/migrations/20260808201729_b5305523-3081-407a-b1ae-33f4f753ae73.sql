-- ============ ENUMS ============
CREATE TYPE public.po_status AS ENUM ('draft','ordered','partial','received','cancelled');
CREATE TYPE public.stock_move_type AS ENUM ('in','out','adjust','waste');
CREATE TYPE public.tooth_condition AS ENUM ('healthy','caries','missing','filling','crown','root_canal','extraction','implant','bridge','other');
CREATE TYPE public.message_channel AS ENUM ('email','sms','whatsapp','inapp');
CREATE TYPE public.campaign_status AS ENUM ('draft','scheduled','sending','sent','failed');

-- ============ SUPPLIERS ============
CREATE TABLE public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  contact_person text,
  phone text,
  email text,
  address text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.suppliers TO authenticated;
GRANT ALL ON public.suppliers TO service_role;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read suppliers" ON public.suppliers FOR SELECT TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist','doctor'));
CREATE POLICY "admins manage suppliers" ON public.suppliers FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

-- ============ INVENTORY ITEMS ============
CREATE TABLE public.inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sku text UNIQUE,
  barcode text,
  category text NOT NULL DEFAULT 'medicine',
  unit text NOT NULL DEFAULT 'pcs',
  quantity numeric NOT NULL DEFAULT 0,
  reorder_level numeric NOT NULL DEFAULT 0,
  unit_cost numeric NOT NULL DEFAULT 0,
  supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL,
  location text,
  expiry_date date,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.inventory_items TO authenticated;
GRANT ALL ON public.inventory_items TO service_role;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read inventory" ON public.inventory_items FOR SELECT TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist','doctor'));
CREATE POLICY "admins manage inventory" ON public.inventory_items FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

-- ============ STOCK MOVEMENTS ============
CREATE TABLE public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  move_type public.stock_move_type NOT NULL,
  quantity numeric NOT NULL,
  reason text,
  reference text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.stock_movements TO authenticated;
GRANT ALL ON public.stock_movements TO service_role;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read stock moves" ON public.stock_movements FOR SELECT TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist','doctor'));
CREATE POLICY "staff create stock moves" ON public.stock_movements FOR INSERT TO authenticated
  WITH CHECK (public.current_user_has_any_role('superadmin','admin','receptionist'));

-- apply movement to item quantity + low stock alert
CREATE OR REPLACE FUNCTION public.apply_stock_movement()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE delta numeric; newqty numeric; itm record;
BEGIN
  delta := CASE WHEN NEW.move_type = 'in' THEN NEW.quantity
                WHEN NEW.move_type = 'adjust' THEN NEW.quantity
                ELSE -NEW.quantity END;
  UPDATE public.inventory_items SET quantity = quantity + delta, updated_at = now()
  WHERE id = NEW.item_id RETURNING * INTO itm;

  IF itm.id IS NOT NULL AND itm.quantity <= itm.reorder_level THEN
    INSERT INTO public.notifications (user_id, title, message, type, link)
    SELECT ur.user_id,
           'Low stock: ' || itm.name,
           itm.name || ' is down to ' || itm.quantity || ' ' || itm.unit || ' (reorder at ' || itm.reorder_level || ').',
           'inventory',
           '/portal/super-admin/inventory'
    FROM public.user_roles ur WHERE ur.role IN ('admin','superadmin');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER tg_apply_stock_movement AFTER INSERT ON public.stock_movements
FOR EACH ROW EXECUTE FUNCTION public.apply_stock_movement();

-- ============ PURCHASE ORDERS ============
CREATE TABLE public.purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number text NOT NULL UNIQUE,
  supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL,
  status public.po_status NOT NULL DEFAULT 'draft',
  expected_date date,
  received_date date,
  total_amount numeric NOT NULL DEFAULT 0,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchase_orders TO authenticated;
GRANT ALL ON public.purchase_orders TO service_role;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read pos" ON public.purchase_orders FOR SELECT TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist'));
CREATE POLICY "admins manage pos" ON public.purchase_orders FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

CREATE TABLE public.purchase_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id uuid NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  item_id uuid REFERENCES public.inventory_items(id) ON DELETE SET NULL,
  description text NOT NULL,
  quantity numeric NOT NULL DEFAULT 1,
  received_quantity numeric NOT NULL DEFAULT 0,
  unit_cost numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchase_order_items TO authenticated;
GRANT ALL ON public.purchase_order_items TO service_role;
ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read po items" ON public.purchase_order_items FOR SELECT TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist'));
CREATE POLICY "admins manage po items" ON public.purchase_order_items FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

-- ============ CLINIC STRUCTURE ============
CREATE TABLE public.branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text UNIQUE,
  address text,
  phone text,
  email text,
  timezone text NOT NULL DEFAULT 'Asia/Karachi',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.branches TO authenticated;
GRANT SELECT ON public.branches TO anon;
GRANT ALL ON public.branches TO service_role;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read active branches" ON public.branches FOR SELECT TO anon, authenticated USING (is_active);
CREATE POLICY "admins manage branches" ON public.branches FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

CREATE TABLE public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES public.branches(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.departments TO authenticated;
GRANT ALL ON public.departments TO service_role;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read departments" ON public.departments FOR SELECT TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist','doctor'));
CREATE POLICY "admins manage departments" ON public.departments FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

CREATE TABLE public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES public.branches(id) ON DELETE CASCADE,
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'chair',
  capacity integer NOT NULL DEFAULT 1,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rooms TO authenticated;
GRANT ALL ON public.rooms TO service_role;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read rooms" ON public.rooms FOR SELECT TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist','doctor'));
CREATE POLICY "admins manage rooms" ON public.rooms FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

CREATE TABLE public.branch_working_hours (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  weekday smallint NOT NULL,
  open_time time,
  close_time time,
  is_closed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (branch_id, weekday)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.branch_working_hours TO authenticated;
GRANT SELECT ON public.branch_working_hours TO anon;
GRANT ALL ON public.branch_working_hours TO service_role;
ALTER TABLE public.branch_working_hours ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read working hours" ON public.branch_working_hours FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admins manage working hours" ON public.branch_working_hours FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

CREATE TABLE public.holidays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES public.branches(id) ON DELETE CASCADE,
  title text NOT NULL,
  holiday_date date NOT NULL,
  is_recurring boolean NOT NULL DEFAULT false,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.holidays TO authenticated;
GRANT SELECT ON public.holidays TO anon;
GRANT ALL ON public.holidays TO service_role;
ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read holidays" ON public.holidays FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admins manage holidays" ON public.holidays FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

-- ============ SECURITY MODULES ============
CREATE TABLE public.user_2fa (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  is_enabled boolean NOT NULL DEFAULT false,
  method text NOT NULL DEFAULT 'totp',
  secret_ciphertext text,
  recovery_codes_hash text[],
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_2fa TO authenticated;
GRANT ALL ON public.user_2fa TO service_role;
ALTER TABLE public.user_2fa ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own 2fa" ON public.user_2fa FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_label text,
  user_agent text,
  ip_address text,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_sessions TO authenticated;
GRANT ALL ON public.user_sessions TO service_role;
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own sessions" ON public.user_sessions FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "admins read sessions" ON public.user_sessions FOR SELECT TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'));

CREATE TABLE public.login_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  email text,
  success boolean NOT NULL DEFAULT true,
  ip_address text,
  user_agent text,
  location text,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.login_history TO authenticated;
GRANT ALL ON public.login_history TO service_role;
ALTER TABLE public.login_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own login history" ON public.login_history FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.current_user_has_any_role('superadmin','admin'));
CREATE POLICY "insert own login history" ON public.login_history FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE TABLE public.api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  key_prefix text NOT NULL,
  key_hash text NOT NULL,
  scopes text[] NOT NULL DEFAULT '{}',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.api_keys TO authenticated;
GRANT ALL ON public.api_keys TO service_role;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "superadmins manage api keys" ON public.api_keys FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin'))
  WITH CHECK (public.current_user_has_any_role('superadmin'));

-- ============ MESSAGE TEMPLATES & CAMPAIGNS ============
CREATE TABLE public.message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  channel public.message_channel NOT NULL DEFAULT 'email',
  subject text,
  body text NOT NULL,
  variables text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.message_templates TO authenticated;
GRANT ALL ON public.message_templates TO service_role;
ALTER TABLE public.message_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read templates" ON public.message_templates FOR SELECT TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist'));
CREATE POLICY "admins manage templates" ON public.message_templates FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

CREATE TABLE public.campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  channel public.message_channel NOT NULL DEFAULT 'email',
  template_id uuid REFERENCES public.message_templates(id) ON DELETE SET NULL,
  audience text NOT NULL DEFAULT 'all_patients',
  status public.campaign_status NOT NULL DEFAULT 'draft',
  scheduled_at timestamptz,
  sent_at timestamptz,
  total_recipients integer NOT NULL DEFAULT 0,
  sent_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.campaigns TO authenticated;
GRANT ALL ON public.campaigns TO service_role;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read campaigns" ON public.campaigns FOR SELECT TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist'));
CREATE POLICY "admins manage campaigns" ON public.campaigns FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

CREATE TABLE public.message_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES public.campaigns(id) ON DELETE CASCADE,
  template_id uuid REFERENCES public.message_templates(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  channel public.message_channel NOT NULL,
  recipient text NOT NULL,
  subject text,
  body text,
  status text NOT NULL DEFAULT 'queued',
  error text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.message_logs TO authenticated;
GRANT ALL ON public.message_logs TO service_role;
ALTER TABLE public.message_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read message logs" ON public.message_logs FOR SELECT TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist') OR user_id = auth.uid());
CREATE POLICY "admins manage message logs" ON public.message_logs FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

-- ============ DENTAL CHART ============
CREATE TABLE public.tooth_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  doctor_id uuid REFERENCES public.doctors(id) ON DELETE SET NULL,
  tooth_number integer NOT NULL,
  condition public.tooth_condition NOT NULL DEFAULT 'healthy',
  surface text,
  note text,
  recorded_on date NOT NULL DEFAULT CURRENT_DATE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tooth_records TO authenticated;
GRANT ALL ON public.tooth_records TO service_role;
ALTER TABLE public.tooth_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read tooth records" ON public.tooth_records FOR SELECT TO authenticated
  USING (public.is_my_patient(patient_id) OR public.current_user_has_any_role('superadmin','admin','doctor','receptionist'));
CREATE POLICY "clinicians manage tooth records" ON public.tooth_records FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','doctor'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin','doctor'));

-- ============ updated_at triggers ============
CREATE TRIGGER tg_suppliers_updated BEFORE UPDATE ON public.suppliers FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER tg_inventory_items_updated BEFORE UPDATE ON public.inventory_items FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER tg_purchase_orders_updated BEFORE UPDATE ON public.purchase_orders FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER tg_branches_updated BEFORE UPDATE ON public.branches FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER tg_departments_updated BEFORE UPDATE ON public.departments FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER tg_rooms_updated BEFORE UPDATE ON public.rooms FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER tg_bwh_updated BEFORE UPDATE ON public.branch_working_hours FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER tg_holidays_updated BEFORE UPDATE ON public.holidays FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER tg_user2fa_updated BEFORE UPDATE ON public.user_2fa FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER tg_apikeys_updated BEFORE UPDATE ON public.api_keys FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER tg_templates_updated BEFORE UPDATE ON public.message_templates FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER tg_campaigns_updated BEFORE UPDATE ON public.campaigns FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER tg_tooth_records_updated BEFORE UPDATE ON public.tooth_records FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- ============ INDEXES ============
CREATE INDEX idx_stock_movements_item ON public.stock_movements(item_id, created_at DESC);
CREATE INDEX idx_po_items_po ON public.purchase_order_items(purchase_order_id);
CREATE INDEX idx_tooth_records_patient ON public.tooth_records(patient_id, tooth_number);
CREATE INDEX idx_message_logs_campaign ON public.message_logs(campaign_id, created_at DESC);
CREATE INDEX idx_login_history_user ON public.login_history(user_id, created_at DESC);