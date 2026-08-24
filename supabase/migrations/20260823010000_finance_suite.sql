-- ============================================================
-- PHASE 1: FINANCE SUITE
-- Expenses, Tax Rates, Payment Plans, Insurance Claims
-- ============================================================

-- ============ EXPENSES ============
-- Track clinic operational expenses (rent, utilities, supplies, salaries, etc.)
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL DEFAULT 'general',
  description TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_method TEXT DEFAULT 'cash',
  vendor TEXT,
  receipt_url TEXT,
  status TEXT NOT NULL DEFAULT 'approved', -- pending, approved, rejected
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses TO authenticated;
GRANT ALL ON public.expenses TO service_role;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "expenses_staff_read" ON public.expenses FOR SELECT TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist'));
CREATE POLICY "expenses_admin_write" ON public.expenses FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

DROP TRIGGER IF EXISTS expenses_updated_at ON public.expenses;
CREATE TRIGGER expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ TAX RATES ============
-- Configurable tax rates per service category
CREATE TABLE IF NOT EXISTS public.tax_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  rate NUMERIC(5,2) NOT NULL DEFAULT 0, -- percentage e.g. 16.00 for 16%
  is_inclusive BOOLEAN NOT NULL DEFAULT false, -- if true, tax is included in price
  is_active BOOLEAN NOT NULL DEFAULT true,
  applies_to TEXT NOT NULL DEFAULT 'all', -- all, specific_category
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.tax_rates TO authenticated;
GRANT ALL ON public.tax_rates TO service_role;
ALTER TABLE public.tax_rates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tax_rates_staff_read" ON public.tax_rates FOR SELECT TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist','doctor'));
CREATE POLICY "tax_rates_admin_write" ON public.tax_rates FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin'));

DROP TRIGGER IF EXISTS tax_rates_updated_at ON public.tax_rates;
CREATE TRIGGER tax_rates_updated_at
  BEFORE UPDATE ON public.tax_rates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ PAYMENT PLANS ============
-- Installment plans for patients for expensive treatments
CREATE TABLE IF NOT EXISTS public.payment_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  installment_count INT NOT NULL DEFAULT 1,
  installment_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  frequency TEXT NOT NULL DEFAULT 'monthly', -- weekly, biweekly, monthly
  next_due_date DATE,
  status TEXT NOT NULL DEFAULT 'active', -- active, completed, defaulted, cancelled
  description TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_plans TO authenticated;
GRANT ALL ON public.payment_plans TO service_role;
ALTER TABLE public.payment_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payment_plans_read" ON public.payment_plans FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.patients p WHERE p.id = patient_id AND p.profile_id = auth.uid())
    OR public.current_user_has_any_role('superadmin','admin','receptionist')
  );
CREATE POLICY "payment_plans_staff_write" ON public.payment_plans FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin','receptionist'));

DROP TRIGGER IF EXISTS payment_plans_updated_at ON public.payment_plans;
CREATE TRIGGER payment_plans_updated_at
  BEFORE UPDATE ON public.payment_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ PAYMENT PLAN INSTALLMENTS ============
-- Individual installment records for each payment plan
CREATE TABLE IF NOT EXISTS public.payment_plan_installments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_plan_id UUID NOT NULL REFERENCES public.payment_plans(id) ON DELETE CASCADE,
  installment_number INT NOT NULL,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  due_date DATE NOT NULL,
  paid_date DATE,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, paid, overdue
  invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_plan_installments TO authenticated;
GRANT ALL ON public.payment_plan_installments TO service_role;
ALTER TABLE public.payment_plan_installments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "installments_read" ON public.payment_plan_installments FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.payment_plans pp WHERE pp.id = payment_plan_id
      AND EXISTS (SELECT 1 FROM public.patients p WHERE p.id = pp.patient_id AND p.profile_id = auth.uid()))
    OR public.current_user_has_any_role('superadmin','admin','receptionist')
  );
CREATE POLICY "installments_staff_write" ON public.payment_plan_installments FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin','receptionist'));

DROP TRIGGER IF EXISTS installments_updated_at ON public.payment_plan_installments;
CREATE TRIGGER installments_updated_at
  BEFORE UPDATE ON public.payment_plan_installments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ INSURANCE CLAIMS ============
-- Track insurance claims for patients
CREATE TABLE IF NOT EXISTS public.insurance_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
  provider_name TEXT NOT NULL,
  policy_number TEXT,
  claim_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  approved_amount NUMERIC(12,2),
  status TEXT NOT NULL DEFAULT 'submitted', -- submitted, under_review, approved, partially_approved, rejected, paid
  submitted_date DATE NOT NULL DEFAULT CURRENT_DATE,
  resolved_date DATE,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.insurance_claims TO authenticated;
GRANT ALL ON public.insurance_claims TO service_role;
ALTER TABLE public.insurance_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "insurance_claims_read" ON public.insurance_claims FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.patients p WHERE p.id = patient_id AND p.profile_id = auth.uid())
    OR public.current_user_has_any_role('superadmin','admin','receptionist')
  );
CREATE POLICY "insurance_claims_staff_write" ON public.insurance_claims FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin','receptionist'));

DROP TRIGGER IF EXISTS insurance_claims_updated_at ON public.insurance_claims;
CREATE TRIGGER insurance_claims_updated_at
  BEFORE UPDATE ON public.insurance_claims
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ INVOICE ITEMS ============
-- Line items for invoices (for itemized billing in POS)
CREATE TABLE IF NOT EXISTS public.invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  unit_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  discount NUMERIC(10,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoice_items TO authenticated;
GRANT ALL ON public.invoice_items TO service_role;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "invoice_items_read" ON public.invoice_items FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.invoices inv WHERE inv.id = invoice_id
      AND EXISTS (SELECT 1 FROM public.patients p WHERE p.id = inv.patient_id AND p.profile_id = auth.uid()))
    OR public.current_user_has_any_role('superadmin','admin','receptionist')
  );
CREATE POLICY "invoice_items_staff_write" ON public.invoice_items FOR ALL TO authenticated
  USING (public.current_user_has_any_role('superadmin','admin','receptionist'))
  WITH CHECK (public.current_user_has_any_role('superadmin','admin','receptionist'));

-- ============ SEED DEFAULT TAX RATE ============
INSERT INTO public.tax_rates (name, rate, is_inclusive, is_active, applies_to)
SELECT 'Standard GST', 16.00, false, true, 'all'
WHERE NOT EXISTS (SELECT 1 FROM public.tax_rates WHERE name = 'Standard GST');
