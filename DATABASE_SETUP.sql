-- ============================================================
-- AFRICAN HOLDING GROUPS — Weekly Planning System
-- Complete Database Setup Script v3.0
-- Run this ONCE in a fresh Supabase project SQL Editor
-- ============================================================

-- ─── 1. DEPARTMENTS ──────────────────────────────────────────
CREATE TABLE departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dept_select_all" ON departments FOR SELECT TO authenticated USING (true);
CREATE POLICY "dept_insert_admin" ON departments FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('it_admin','ceo'))
);
CREATE POLICY "dept_update_admin" ON departments FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('it_admin','ceo'))
);
CREATE POLICY "dept_delete_admin" ON departments FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('it_admin','ceo'))
);

-- ─── 2. PROFILES ─────────────────────────────────────────────
CREATE TABLE profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'employee'
    CHECK (role IN ('ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor','employee')),
  department text DEFAULT '',
  department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  avatar_url text DEFAULT '',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_select_all" ON profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "profiles_insert_own" ON profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE TO authenticated USING (
  auth.uid() = id OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('it_admin','ceo','hr','ceo_office_head','strategic_advisor'))
);
CREATE POLICY "profiles_delete_admin" ON profiles FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('it_admin','ceo'))
);

-- ─── 3. WEEKLY PLANS ─────────────────────────────────────────
CREATE TABLE weekly_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  week_start_date date NOT NULL,
  ceo_comment text DEFAULT '',
  ceo_comment_at timestamptz,
  manager_comment text DEFAULT '',
  manager_comment_at timestamptz,
  manager_id uuid REFERENCES profiles(id),
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, week_start_date)
);
ALTER TABLE weekly_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "plans_select" ON weekly_plans FOR SELECT TO authenticated USING (
  user_id = auth.uid() OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'))
);
CREATE POLICY "plans_insert" ON weekly_plans FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "plans_update" ON weekly_plans FOR UPDATE TO authenticated USING (
  user_id = auth.uid() OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'))
);
CREATE POLICY "plans_delete" ON weekly_plans FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ─── 4. PLAN ITEMS ───────────────────────────────────────────
CREATE TABLE plan_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES weekly_plans(id) ON DELETE CASCADE,
  s_no integer NOT NULL DEFAULT 1,
  day_of_week text NOT NULL,
  page_num integer NOT NULL DEFAULT 1,
  a_epie text DEFAULT '',
  preparation text DEFAULT '',
  principle text DEFAULT '',
  plan_col text DEFAULT '',
  perform text DEFAULT '',
  productivity text DEFAULT '',
  profit_impl text DEFAULT '',
  pragmatism text DEFAULT '',
  persistence text DEFAULT '',
  profit_eval text DEFAULT '',
  is_completed boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE plan_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "items_select" ON plan_items FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM weekly_plans wp WHERE wp.id = plan_id AND (
    wp.user_id = auth.uid() OR
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'))
  ))
);
CREATE POLICY "items_insert" ON plan_items FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM weekly_plans wp WHERE wp.id = plan_id AND wp.user_id = auth.uid())
);
CREATE POLICY "items_update" ON plan_items FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM weekly_plans wp WHERE wp.id = plan_id AND (
    wp.user_id = auth.uid() OR
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'))
  ))
);
CREATE POLICY "items_delete" ON plan_items FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM weekly_plans wp WHERE wp.id = plan_id AND wp.user_id = auth.uid())
);

-- ─── 5. WEEKLY REPORTS ───────────────────────────────────────
CREATE TABLE weekly_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  week_start_date date NOT NULL,
  strengths text DEFAULT '',
  weaknesses text DEFAULT '',
  opportunities text DEFAULT '',
  threats text DEFAULT '',
  resource_financial numeric DEFAULT 0,
  resource_financial_comment text DEFAULT '',
  resource_social text DEFAULT '',
  departmental_work text DEFAULT '',
  additional_work text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, week_start_date)
);
ALTER TABLE weekly_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reports_select" ON weekly_reports FOR SELECT TO authenticated USING (
  user_id = auth.uid() OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'))
);
CREATE POLICY "reports_insert" ON weekly_reports FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "reports_update" ON weekly_reports FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "reports_delete" ON weekly_reports FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ─── 6. SALES CATEGORIES ─────────────────────────────────────
CREATE TABLE sales_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text DEFAULT '',
  color text DEFAULT '#10b981',
  unit text DEFAULT 'ETB',
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE sales_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sales_cat_select" ON sales_categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "sales_cat_insert" ON sales_categories FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('it_admin','ceo'))
);
CREATE POLICY "sales_cat_update" ON sales_categories FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('it_admin','ceo'))
);
CREATE POLICY "sales_cat_delete" ON sales_categories FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('it_admin','ceo'))
);

-- ─── 7. DAILY SALES ──────────────────────────────────────────
CREATE TABLE daily_sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES sales_categories(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  department text DEFAULT '',
  sale_date date NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  quantity numeric DEFAULT 0,
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE daily_sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "daily_sales_select" ON daily_sales FOR SELECT TO authenticated USING (true);
CREATE POLICY "daily_sales_insert" ON daily_sales FOR INSERT TO authenticated WITH CHECK (
  user_id = auth.uid() OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('it_admin','ceo','manager'))
);
CREATE POLICY "daily_sales_update" ON daily_sales FOR UPDATE TO authenticated USING (
  user_id = auth.uid() OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('it_admin','ceo','manager'))
);
CREATE POLICY "daily_sales_delete" ON daily_sales FOR DELETE TO authenticated USING (
  user_id = auth.uid() OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('it_admin','ceo'))
);

-- ─── 8. FINANCIAL GOALS ──────────────────────────────────────
CREATE TABLE financial_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  set_by uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  department text DEFAULT '',
  period_type text NOT NULL DEFAULT 'weekly' CHECK (period_type IN ('weekly','monthly')),
  period_start date NOT NULL,
  goal_amount numeric NOT NULL DEFAULT 0,
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, period_type, period_start)
);
ALTER TABLE financial_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "goals_select" ON financial_goals FOR SELECT TO authenticated USING (
  user_id = auth.uid() OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'))
);
CREATE POLICY "goals_insert" ON financial_goals FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'))
);
CREATE POLICY "goals_update" ON financial_goals FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'))
);
CREATE POLICY "goals_delete" ON financial_goals FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'))
);

-- ─── 9. MOTIVATIONAL MESSAGES ────────────────────────────────
CREATE TABLE motivational_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message text NOT NULL,
  author text DEFAULT '',
  week_start_date date NOT NULL UNIQUE,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE motivational_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "motiv_select" ON motivational_messages FOR SELECT TO authenticated USING (true);
CREATE POLICY "motiv_insert" ON motivational_messages FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'))
);
CREATE POLICY "motiv_update" ON motivational_messages FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'))
);
CREATE POLICY "motiv_delete" ON motivational_messages FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ceo','it_admin'))
);

-- ─── 10. VISIBILITY SETTINGS ─────────────────────────────────
CREATE TABLE visibility_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key text NOT NULL UNIQUE,
  roles_allowed text[] NOT NULL DEFAULT '{}',
  departments_allowed text[] DEFAULT NULL,
  label text DEFAULT '',
  description text DEFAULT '',
  updated_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE visibility_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "vis_select" ON visibility_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "vis_insert" ON visibility_settings FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'it_admin')
);
CREATE POLICY "vis_update" ON visibility_settings FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'it_admin')
);
CREATE POLICY "vis_delete" ON visibility_settings FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'it_admin')
);

-- ─── 11. STORAGE BUCKET ──────────────────────────────────────
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true) ON CONFLICT (id) DO NOTHING;
CREATE POLICY "avatar_select_all" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'avatars');
CREATE POLICY "avatar_insert_own" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "avatar_update_own" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "avatar_delete_own" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ─── 12. SEED DATA ───────────────────────────────────────────
INSERT INTO departments (name) VALUES
  ('Executive'),('IT'),('HR'),('Finance'),('Marketing'),
  ('Operations'),('Sales'),('Legal'),('CEO Office'),('Strategy');

INSERT INTO sales_categories (name, description, color, unit) VALUES
  ('Product Sales',   'Revenue from product sales',        '#10b981', 'ETB'),
  ('Service Revenue', 'Revenue from services rendered',    '#3b82f6', 'ETB'),
  ('Consulting Fees', 'Consulting and advisory fees',      '#d4af37', 'ETB'),
  ('Partnerships',    'Revenue from partner deals',        '#8b5cf6', 'ETB');

INSERT INTO visibility_settings (setting_key, roles_allowed, label, description) VALUES
  ('sales_dashboard',       ARRAY['ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'], 'Sales Dashboard',         'Who can see the sales performance dashboard'),
  ('performance_ranking',   ARRAY['ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'], 'Performance Ranking',     'Who can see department and employee performance rankings'),
  ('resource_mobilization', ARRAY['ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'], 'Resource Mobilization',   'Who can see financial resource mobilization data'),
  ('employee_plans',        ARRAY['ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'], 'Employee Plans',          'Who can view other employee weekly plans'),
  ('financial_goals',       ARRAY['ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'], 'Financial Goals',         'Who can set and view financial goals')
ON CONFLICT (setting_key) DO NOTHING;
