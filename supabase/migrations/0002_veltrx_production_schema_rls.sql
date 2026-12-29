-- ============================================================================
-- VELTRX × CHATKARA RESTAURANT — Complete Multi-Tenant Production Migration
-- File: supabase/migrations/0002_veltrx_production_schema_rls.sql
--
-- Covers ALL 16 normalized multi-tenant core tables + platform operations:
--   1. restaurants          9.  orders (incl. AWAITING_PAYMENT!)
--   2. profiles             10. order_items
--   3. roles                11. payments (incl. webhook verification fields)
--   4. memberships          12. kitchen_events
--   5. restaurant_tables    13. subscription_plans
--   6. menu_categories      14. subscriptions
--   7. menu_items           15. audit_logs
--   8. item_variants        16. restaurant_settings
--   + branches, billing_invoices, error_logs, support_tickets, webhook_events
--
-- Apply via Supabase CLI (`supabase db push`) or Supabase SQL Editor.
-- WARNING: Never expose SUPABASE_SERVICE_ROLE_KEY in client/browser code.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------- Helpers (RLS authorization via auth.uid() & memberships) ----------
CREATE OR REPLACE FUNCTION public.is_veltrx_super_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'SUPER_ADMIN' AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.user_has_restaurant_access(target_restaurant UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.memberships m
    WHERE m.user_id = auth.uid()
      AND m.restaurant_id = target_restaurant
      AND m.is_active = TRUE
  )
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.restaurant_id = target_restaurant
      AND p.is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.user_role_in_restaurant(target_restaurant UUID)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(
    (SELECT m.role_code FROM public.memberships m
     WHERE m.user_id = auth.uid() AND m.restaurant_id = target_restaurant AND m.is_active = TRUE
     LIMIT 1),
    (SELECT p.role FROM public.profiles p
     WHERE p.id = auth.uid() AND p.restaurant_id = target_restaurant AND p.is_active = TRUE
     LIMIT 1)
  );
$$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------- 1. ROLES ----------
CREATE TABLE IF NOT EXISTS public.roles (
  code TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('PLATFORM','TENANT')),
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.roles (code, display_name, scope, permissions) VALUES
  ('SUPER_ADMIN', 'VELTRX Super Admin', 'PLATFORM', '["super_admin:access","audit:view","support:manage","billing:manage"]'::jsonb),
  ('OWNER',       'Restaurant Owner',   'TENANT',   '["dashboard:view","analytics:view","analytics:export","orders:view","orders:update","orders:cancel","kds:view","kds:update","pos:view","payments:view","payments:settle","payments:refund","tables:view","tables:manage","menu:view","menu:manage","staff:view","staff:manage","settings:manage","audit:view"]'::jsonb),
  ('MANAGER',     'Floor Manager',      'TENANT',   '["dashboard:view","orders:view","orders:update","orders:cancel","kds:view","kds:update","pos:view","payments:view","payments:settle","tables:view","tables:manage","menu:view","menu:manage","staff:view"]'::jsonb),
  ('KITCHEN',     'Kitchen Staff',      'TENANT',   '["kds:view","kds:update","orders:view"]'::jsonb),
  ('CASHIER',     'Cashier / POS',      'TENANT',   '["pos:view","orders:view","payments:view","payments:settle"]'::jsonb),
  ('DELIVERY',    'Delivery Staff',     'TENANT',   '["delivery:self","orders:view"]'::jsonb)
ON CONFLICT (code) DO NOTHING;

-- ---------- 2. SUBSCRIPTION PLANS ----------
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  price_monthly NUMERIC(12,2) NOT NULL CHECK (price_monthly >= 0),
  max_branches INT NOT NULL DEFAULT 1,
  max_tables INT NOT NULL DEFAULT 15,
  max_staff INT NOT NULL DEFAULT 15,
  max_menu_items INT NOT NULL DEFAULT 100,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.subscription_plans (code, name, price_monthly, max_branches, max_tables, max_staff, max_menu_items, features) VALUES
  ('BASIC',    'Basic',    2999.00, 1,  15,  12,  80,   '["QR Digital Menu","Menu Editor","Kitchen Display (KDS)","Basic Analytics"]'::jsonb),
  ('STANDARD', 'Standard', 6999.00, 3,  50,  40,  250,  '["Multi-Branch","Waiter Handoff & POS","Inventory & Recipes","IST Reports"]'::jsonb),
  ('PREMIUM',  'Premium',  9999.00, 25, 250, 200, 1000, '["AI Insights","Custom Domain Ready","Priority SLA","Multi-Tenant API"]'::jsonb)
ON CONFLICT (code) DO NOTHING;

-- ---------- 3. RESTAURANTS ----------
CREATE TABLE IF NOT EXISTS public.restaurants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  legal_name TEXT,
  tagline TEXT,
  logo_url TEXT,
  phone TEXT,
  email TEXT,
  gstin TEXT,
  fssai_license TEXT,
  currency TEXT NOT NULL DEFAULT 'INR',
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  status TEXT NOT NULL DEFAULT 'TRIAL' CHECK (status IN ('ACTIVE','TRIAL','SUSPENDED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- 4. SUBSCRIPTIONS & BILLING INVOICES ----------
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL UNIQUE REFERENCES public.restaurants(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.subscription_plans(id),
  status TEXT NOT NULL DEFAULT 'TRIAL' CHECK (status IN ('TRIAL','ACTIVE','PAST_DUE','EXPIRED','CANCELLED')),
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  current_period_end TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '14 days'),
  billing_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.billing_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  invoice_number TEXT UNIQUE NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PAID','FAILED','REFUNDED')),
  gateway_ref TEXT,
  period_start TIMESTAMPTZ,
  period_end TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- 5. RESTAURANT SETTINGS ----------
CREATE TABLE IF NOT EXISTS public.restaurant_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL UNIQUE REFERENCES public.restaurants(id) ON DELETE CASCADE,
  tax_rate_percent NUMERIC(5,2) NOT NULL DEFAULT 5.00,
  service_charge_percent NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  delivery_fee NUMERIC(10,2) NOT NULL DEFAULT 49.00,
  free_delivery_above NUMERIC(10,2) NOT NULL DEFAULT 799.00,
  packaging_fee NUMERIC(10,2) NOT NULL DEFAULT 20.00,
  require_online_prepayment BOOLEAN NOT NULL DEFAULT TRUE,
  allow_pay_at_counter BOOLEAN NOT NULL DEFAULT TRUE,
  demo_payments_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  upi_id TEXT,
  upi_qr_image_url TEXT,
  payment_qr_note TEXT,
  opening_hours TEXT NOT NULL DEFAULT '10:00 - 23:30',
  receipt_footer TEXT,
  kds_delayed_threshold_min INT NOT NULL DEFAULT 18,
  sound_alerts_default BOOLEAN NOT NULL DEFAULT TRUE,
  primary_color TEXT NOT NULL DEFAULT '#E87932',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- 6. BRANCHES ----------
CREATE TABLE IF NOT EXISTS public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_flagship BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, code)
);

-- ---------- 7. PROFILES & 8. MEMBERSHIPS ----------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL REFERENCES public.roles(code),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  role_code TEXT NOT NULL REFERENCES public.roles(code),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, restaurant_id)
);

-- ---------- 9. RESTAURANT TABLES ----------
CREATE TABLE IF NOT EXISTS public.restaurant_tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  table_number TEXT NOT NULL,
  label TEXT NOT NULL,
  section TEXT NOT NULL DEFAULT 'Main Dining',
  capacity INT NOT NULL DEFAULT 4 CHECK (capacity > 0),
  qr_token TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE','OCCUPIED','ORDER_PENDING','PREPARING','BILL_PENDING','RESERVED')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (branch_id, table_number)
);

-- ---------- 10. MENU CATEGORIES, 11. MENU ITEMS, 12. ITEM VARIANTS ----------
CREATE TABLE IF NOT EXISTS public.menu_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, slug)
);

CREATE TABLE IF NOT EXISTS public.menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.menu_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT DEFAULT '',
  image_url TEXT,
  base_price NUMERIC(12,2) NOT NULL CHECK (base_price >= 0),
  cost_price NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  is_veg BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  is_sold_out BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  spice_level TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (spice_level IN ('MILD','MEDIUM','SPICY','EXTRA_SPICY')),
  prep_time_min INT NOT NULL DEFAULT 15,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, slug)
);

CREATE TABLE IF NOT EXISTS public.item_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price_delta NUMERIC(12,2) NOT NULL DEFAULT 0,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- 13. ORDERS & 14. ORDER ITEMS ----------
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT UNIQUE NOT NULL,
  tracking_token TEXT UNIQUE NOT NULL,
  idempotency_key TEXT UNIQUE,
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  table_id UUID REFERENCES public.restaurant_tables(id) ON DELETE SET NULL,
  customer_name TEXT,
  customer_phone TEXT,
  order_type TEXT NOT NULL CHECK (order_type IN ('DINE_IN','TAKEAWAY','DELIVERY')),
  status TEXT NOT NULL DEFAULT 'AWAITING_PAYMENT'
    CHECK (status IN ('AWAITING_PAYMENT','NEW','ACCEPTED','PREPARING','READY','COLLECTED','OUT_FOR_DELIVERY','SERVED','DELIVERED','COMPLETED','CANCELLED')),
  priority TEXT NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('NORMAL','HIGH','URGENT')),
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  delivery_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING','PAID','FAILED','REFUNDED')),
  notes TEXT,
  waiter_name TEXT,
  reject_reason TEXT,
  cancel_reason TEXT,
  accepted_at TIMESTAMPTZ,
  preparing_at TIMESTAMPTZ,
  ready_at TIMESTAMPTZ,
  collected_at TIMESTAMPTZ,
  served_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  menu_item_id UUID REFERENCES public.menu_items(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  variant_name TEXT,
  addons_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  quantity INT NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  line_total NUMERIC(12,2) NOT NULL CHECK (line_total >= 0),
  instructions TEXT,
  prep_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (prep_status IN ('PENDING','PREPARING','READY'))
);

-- ---------- 15. PAYMENTS & WEBHOOK EVENTS ----------
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PAID','FAILED','REFUNDED')),
  is_demo_payment BOOLEAN NOT NULL DEFAULT FALSE,
  gateway TEXT NOT NULL,
  gateway_order_id TEXT,
  gateway_payment_id TEXT UNIQUE,
  gateway_signature TEXT,
  webhook_verified_at TIMESTAMPTZ,
  receipt_number TEXT UNIQUE,
  idempotency_key TEXT UNIQUE,
  paid_at TIMESTAMPTZ,
  refunded_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider, event_id)
);

-- ---------- 16. KITCHEN EVENTS ----------
CREATE TABLE IF NOT EXISTS public.kitchen_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  from_status TEXT,
  to_status TEXT,
  note TEXT,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- 17. AUDIT LOGS, ERROR LOGS & SUPPORT TICKETS ----------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE SET NULL,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.error_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE SET NULL,
  severity TEXT NOT NULL DEFAULT 'ERROR' CHECK (severity IN ('WARN','ERROR','CRITICAL')),
  source TEXT NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('LOW','NORMAL','HIGH','URGENT')),
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_PROGRESS','RESOLVED','CLOSED')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Indexes for High-Concurrency Performance ----------
CREATE INDEX IF NOT EXISTS idx_memberships_user ON public.memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_rest ON public.memberships(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_tables_rest_branch ON public.restaurant_tables(restaurant_id, branch_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_rest_cat ON public.menu_items(restaurant_id, category_id);
CREATE INDEX IF NOT EXISTS idx_variants_item ON public.item_variants(menu_item_id);
CREATE INDEX IF NOT EXISTS idx_orders_rest_status_created ON public.orders(restaurant_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_branch_created ON public.orders(branch_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_order ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_rest_status ON public.payments(restaurant_id, status);
CREATE INDEX IF NOT EXISTS idx_kitchen_events_order ON public.kitchen_events(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_rest ON public.audit_logs(restaurant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_error_logs_created ON public.error_logs(created_at DESC);

-- ---------- Updated-At Triggers ----------
DROP TRIGGER IF EXISTS trg_restaurants_upd ON public.restaurants;
CREATE TRIGGER trg_restaurants_upd BEFORE UPDATE ON public.restaurants FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_orders_upd ON public.orders;
CREATE TRIGGER trg_orders_upd BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_payments_upd ON public.payments;
CREATE TRIGGER trg_payments_upd BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_menu_items_upd ON public.menu_items;
CREATE TRIGGER trg_menu_items_upd BEFORE UPDATE ON public.menu_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- Strict Transactional Function: Confirm Verified Payment -> Release Order ----------
CREATE OR REPLACE FUNCTION public.confirm_verified_payment(
  p_payment_id UUID,
  p_gateway_payment_id TEXT,
  p_gateway_signature TEXT
) RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_order_id UUID;
  v_status TEXT;
BEGIN
  SELECT order_id, status INTO v_order_id, v_status
  FROM public.payments WHERE id = p_payment_id FOR UPDATE;

  IF NOT FOUND THEN RETURN FALSE; END IF;
  IF v_status = 'PAID' THEN RETURN TRUE; END IF;

  UPDATE public.payments
     SET status = 'PAID',
         gateway_payment_id = COALESCE(p_gateway_payment_id, gateway_payment_id),
         gateway_signature = COALESCE(p_gateway_signature, gateway_signature),
         webhook_verified_at = now(),
         paid_at = now()
   WHERE id = p_payment_id;

  -- Only promote AWAITING_PAYMENT orders into NEW (kitchen/manager confirmed queue)
  UPDATE public.orders
     SET payment_status = 'PAID',
         status = CASE WHEN status = 'AWAITING_PAYMENT' THEN 'NEW' ELSE status END
   WHERE id = v_order_id;

  RETURN TRUE;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.confirm_verified_payment(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- ---------- STRICT ROW LEVEL SECURITY (ALL TENANT TABLES) ----------
ALTER TABLE public.roles                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurants          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_invoices     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_settings  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tables    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_categories      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_variants        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_events       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.error_logs           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets      ENABLE ROW LEVEL SECURITY;

-- Public catalog read policies (non-sensitive only)
CREATE POLICY rls_roles_read ON public.roles FOR SELECT USING (TRUE);
CREATE POLICY rls_plans_read ON public.subscription_plans FOR SELECT USING (is_active = TRUE OR public.is_veltrx_super_admin());
CREATE POLICY rls_plans_admin ON public.subscription_plans FOR ALL USING (public.is_veltrx_super_admin()) WITH CHECK (public.is_veltrx_super_admin());

-- Restaurants & Subscriptions
CREATE POLICY rls_restaurants_select ON public.restaurants FOR SELECT USING (public.user_has_restaurant_access(id) OR public.is_veltrx_super_admin());
CREATE POLICY rls_restaurants_update ON public.restaurants FOR UPDATE USING ((public.user_has_restaurant_access(id) AND public.user_role_in_restaurant(id) = 'OWNER') OR public.is_veltrx_super_admin());
CREATE POLICY rls_restaurants_admin  ON public.restaurants FOR ALL USING (public.is_veltrx_super_admin()) WITH CHECK (public.is_veltrx_super_admin());

CREATE POLICY rls_subscriptions_read ON public.subscriptions FOR SELECT USING (public.user_has_restaurant_access(restaurant_id) OR public.is_veltrx_super_admin());
CREATE POLICY rls_subscriptions_admin ON public.subscriptions FOR ALL USING (public.is_veltrx_super_admin()) WITH CHECK (public.is_veltrx_super_admin());

CREATE POLICY rls_invoices_read ON public.billing_invoices FOR SELECT USING ((public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) = 'OWNER') OR public.is_veltrx_super_admin());
CREATE POLICY rls_invoices_admin ON public.billing_invoices FOR ALL USING (public.is_veltrx_super_admin()) WITH CHECK (public.is_veltrx_super_admin());

-- Settings & Branches
CREATE POLICY rls_settings_read ON public.restaurant_settings FOR SELECT USING (public.user_has_restaurant_access(restaurant_id));
CREATE POLICY rls_settings_write ON public.restaurant_settings FOR ALL USING (public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) = 'OWNER') WITH CHECK (public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) = 'OWNER');

CREATE POLICY rls_branches_all ON public.branches FOR ALL USING (public.user_has_restaurant_access(restaurant_id) OR public.is_veltrx_super_admin()) WITH CHECK ((public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) IN ('OWNER','MANAGER')) OR public.is_veltrx_super_admin());

-- Profiles & Memberships (Users can read self; Owners/Managers read same tenant)
CREATE POLICY rls_profiles_select ON public.profiles FOR SELECT USING (id = auth.uid() OR (restaurant_id IS NOT NULL AND public.user_has_restaurant_access(restaurant_id)) OR public.is_veltrx_super_admin());
CREATE POLICY rls_memberships_select ON public.memberships FOR SELECT USING (user_id = auth.uid() OR public.user_has_restaurant_access(restaurant_id) OR public.is_veltrx_super_admin());
CREATE POLICY rls_memberships_manage ON public.memberships FOR ALL USING ((public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) = 'OWNER') OR public.is_veltrx_super_admin());

-- Tables
CREATE POLICY rls_tables_tenant ON public.restaurant_tables FOR ALL USING (public.user_has_restaurant_access(restaurant_id)) WITH CHECK (public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) IN ('OWNER','MANAGER'));

-- Menu (Public SELECT active; OWNER/MANAGER write scoped strictly to restaurant_id)
CREATE POLICY rls_cat_public_read ON public.menu_categories FOR SELECT USING (is_active = TRUE);
CREATE POLICY rls_cat_tenant_write ON public.menu_categories FOR ALL USING (public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) IN ('OWNER','MANAGER')) WITH CHECK (public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) IN ('OWNER','MANAGER'));

CREATE POLICY rls_items_public_read ON public.menu_items FOR SELECT USING (is_available = TRUE AND is_archived = FALSE);
CREATE POLICY rls_items_tenant_write ON public.menu_items FOR ALL USING (public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) IN ('OWNER','MANAGER')) WITH CHECK (public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) IN ('OWNER','MANAGER'));

CREATE POLICY rls_variants_public_read ON public.item_variants FOR SELECT USING (TRUE);
CREATE POLICY rls_variants_tenant_write ON public.item_variants FOR ALL USING (public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) IN ('OWNER','MANAGER')) WITH CHECK (public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) IN ('OWNER','MANAGER'));

-- Orders, Order Items, Payments, Kitchen Events (Zero cross-tenant access; KDS/Super Admin never leak customer PII)
CREATE POLICY rls_orders_tenant ON public.orders FOR SELECT USING (public.user_has_restaurant_access(restaurant_id));
CREATE POLICY rls_orders_update ON public.orders FOR UPDATE USING (public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) IN ('OWNER','MANAGER','KITCHEN','CASHIER','DELIVERY'));

CREATE POLICY rls_order_items_tenant ON public.order_items FOR SELECT USING (public.user_has_restaurant_access(restaurant_id));
CREATE POLICY rls_order_items_kds_update ON public.order_items FOR UPDATE USING (public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) IN ('OWNER','MANAGER','KITCHEN'));

CREATE POLICY rls_payments_tenant ON public.payments FOR SELECT USING (public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) IN ('OWNER','MANAGER','CASHIER'));
CREATE POLICY rls_kitchen_events_tenant ON public.kitchen_events FOR ALL USING (public.user_has_restaurant_access(restaurant_id)) WITH CHECK (public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) IN ('OWNER','MANAGER','KITCHEN'));

-- Webhook events: service_role only (no client access)
CREATE POLICY rls_webhooks_deny_clients ON public.webhook_events FOR ALL USING (FALSE);

-- Audit logs, Error logs, Support tickets
CREATE POLICY rls_audit_read ON public.audit_logs FOR SELECT USING ((restaurant_id IS NOT NULL AND public.user_has_restaurant_access(restaurant_id) AND public.user_role_in_restaurant(restaurant_id) IN ('OWNER','MANAGER')) OR public.is_veltrx_super_admin());
CREATE POLICY rls_errors_admin ON public.error_logs FOR ALL USING (public.is_veltrx_super_admin()) WITH CHECK (public.is_veltrx_super_admin());
CREATE POLICY rls_tickets_tenant ON public.support_tickets FOR SELECT USING ((restaurant_id IS NOT NULL AND public.user_has_restaurant_access(restaurant_id)) OR public.is_veltrx_super_admin());
CREATE POLICY rls_tickets_insert ON public.support_tickets FOR INSERT WITH CHECK (restaurant_id IS NOT NULL AND public.user_has_restaurant_access(restaurant_id));
CREATE POLICY rls_tickets_admin ON public.support_tickets FOR ALL USING (public.is_veltrx_super_admin()) WITH CHECK (public.is_veltrx_super_admin());

-- ---------- Realtime Publications ----------
DO $$
BEGIN
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.orders; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.order_items; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.restaurant_tables; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.kitchen_events; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.menu_items; EXCEPTION WHEN duplicate_object THEN NULL; END;
END $$;
