export type UserRole =
  | 'ceo'
  | 'it_admin'
  | 'manager'
  | 'hr'
  | 'ceo_office_head'
  | 'strategic_advisor'
  | 'employee';

export interface Department {
  id: string;
  name: string;
  created_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  department: string;
  department_id: string | null;
  avatar_url: string;
  created_at: string;
}

export interface WeeklyPlan {
  id: string;
  user_id: string;
  week_start_date: string;
  ceo_comment: string;
  ceo_comment_at: string | null;
  manager_comment: string;
  manager_comment_at: string | null;
  manager_id: string | null;
  created_at: string;
}

export interface PlanItem {
  id: string;
  plan_id: string;
  s_no: number;
  day_of_week: string;
  page_num: number;
  a_epie: string;
  preparation: string;
  principle: string;
  plan_col: string;
  perform: string;
  productivity: string;
  profit_impl: string;
  pragmatism: string;
  persistence: string;
  profit_eval: string;
  is_completed: boolean;
}

export interface WeeklyReport {
  id: string;
  user_id: string;
  week_start_date: string;
  strengths: string;
  weaknesses: string;
  opportunities: string;
  threats: string;
  resource_financial: number;
  resource_financial_comment: string;
  resource_social: string;
  departmental_work: string;
  additional_work: string;
  created_at: string;
  updated_at: string;
}

export interface SalesCategory {
  id: string;
  name: string;
  description: string;
  color: string;
  unit: string;
  created_by: string | null;
  created_at: string;
}

export interface SalesRecord {
  id: string;
  category_id: string;
  user_id: string;
  department_id: string | null;
  department: string;
  week_start_date: string;
  amount: number;
  quantity: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface DailySale {
  id: string;
  category_id: string;
  user_id: string;
  department_id: string | null;
  department: string;
  sale_date: string;
  amount: number;
  quantity: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface FinancialGoal {
  id: string;
  user_id: string;
  set_by: string;
  department: string;
  period_type: 'weekly' | 'monthly';
  period_start: string;
  goal_amount: number;
  notes: string;
  created_at: string;
}

export interface MotivationalMessage {
  id: string;
  message: string;
  author: string;
  week_start_date: string;
  created_by: string | null;
  created_at: string;
}

export interface VisibilitySetting {
  id: string;
  setting_key: string;
  roles_allowed: string[];
  departments_allowed: string[] | null;
  label: string;
  description: string;
  updated_by: string | null;
  updated_at: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ceo: 'CEO (Founder)',
  it_admin: 'IT Admin',
  manager: 'Department Manager',
  hr: 'HR',
  ceo_office_head: 'CEO Office Head',
  strategic_advisor: 'Strategic Advisor',
  employee: 'Employee',
};

// Roles that can submit weekly plans
export const PLAN_SUBMITTER_ROLES: UserRole[] = [
  'manager', 'it_admin', 'hr', 'ceo_office_head', 'strategic_advisor', 'employee',
];

// Roles that can view plans of others
export const VIEWER_ROLES: UserRole[] = [
  'ceo', 'it_admin', 'manager', 'hr', 'ceo_office_head', 'strategic_advisor',
];

// Roles that can manage users
export const USER_MANAGER_ROLES: UserRole[] = [
  'ceo', 'it_admin', 'hr', 'ceo_office_head', 'strategic_advisor',
];

// Roles that see the sales dashboard
export const SALES_VIEWER_ROLES: UserRole[] = [
  'ceo', 'it_admin', 'manager', 'hr', 'ceo_office_head', 'strategic_advisor',
];

// Performance weights: 70% task completion, 30% financial goal achievement
export const PERF_TASK_WEIGHT = 0.70;
export const PERF_FINANCIAL_WEIGHT = 0.30;
