
-- Sales categories (defined by IT admin)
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

-- Sales records entered per department/user per week
CREATE TABLE sales_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES sales_categories(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  department text DEFAULT '',
  week_start_date date NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  quantity numeric DEFAULT 0,
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE sales_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sales_rec_select" ON sales_records FOR SELECT TO authenticated USING (true);
CREATE POLICY "sales_rec_insert" ON sales_records FOR INSERT TO authenticated WITH CHECK (
  user_id = auth.uid() OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('it_admin','ceo','manager'))
);
CREATE POLICY "sales_rec_update" ON sales_records FOR UPDATE TO authenticated USING (
  user_id = auth.uid() OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('it_admin','ceo','manager'))
);
CREATE POLICY "sales_rec_delete" ON sales_records FOR DELETE TO authenticated USING (
  user_id = auth.uid() OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('it_admin','ceo'))
);

-- Seed a few default sales categories
INSERT INTO sales_categories (name, description, color, unit) VALUES
  ('Product Sales', 'Revenue from product sales', '#10b981', 'ETB'),
  ('Service Revenue', 'Revenue from services rendered', '#3b82f6', 'ETB'),
  ('Consulting Fees', 'Consulting and advisory fees', '#f59e0b', 'ETB'),
  ('Partnerships', 'Revenue from partner deals', '#8b5cf6', 'ETB');
