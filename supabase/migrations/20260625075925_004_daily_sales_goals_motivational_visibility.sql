
-- Daily sales records
CREATE TABLE IF NOT EXISTS daily_sales (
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

-- Financial goals set by managers for employees
CREATE TABLE IF NOT EXISTS financial_goals (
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

-- Weekly motivational messages
CREATE TABLE IF NOT EXISTS motivational_messages (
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

-- Visibility settings (IT admin controls what each role can see)
CREATE TABLE IF NOT EXISTS visibility_settings (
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

-- Seed default visibility settings
INSERT INTO visibility_settings (setting_key, roles_allowed, label, description) VALUES
  ('sales_dashboard', ARRAY['ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'], 'Sales Dashboard', 'Who can see the sales performance dashboard'),
  ('performance_ranking', ARRAY['ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'], 'Performance Ranking', 'Who can see department and employee performance rankings'),
  ('resource_mobilization', ARRAY['ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'], 'Resource Mobilization', 'Who can see financial resource mobilization data'),
  ('employee_plans', ARRAY['ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'], 'Employee Plans', 'Who can view other employee weekly plans'),
  ('financial_goals', ARRAY['ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor'], 'Financial Goals', 'Who can set and view financial goals')
ON CONFLICT (setting_key) DO NOTHING;
