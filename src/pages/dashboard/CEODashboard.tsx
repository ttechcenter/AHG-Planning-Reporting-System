import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Profile } from '../../types';
import PlanViewer from '../../components/dashboard/PlanViewer';
import SalesDashboard from '../../components/dashboard/SalesDashboard';
import PerformanceRanking from '../../components/dashboard/PerformanceRanking';
import MotivationalBanner from '../../components/dashboard/MotivationalBanner';
import VisibilitySettings from '../../components/dashboard/VisibilitySettings';
import ITAdminDashboard from './ITAdminDashboard';
import {
  BarChart3, Users, Calendar, ChevronLeft, ChevronRight, UserCog, TrendingUp,
  Building2, ClipboardList, Award, Shield, Sparkles,
} from 'lucide-react';
import { getWeekStartsInMonth } from '../../lib/dateUtils';

interface CEODashboardProps {
  profile: Profile;
}

interface DeptPerformance {
  dept: string;
  totalTasks: number;
  completedTasks: number;
  rate: number;
  financial: number;
  employees: number;
  plansSubmitted: number;
}

type Tab = 'overview' | 'dept_plans' | 'all_plans' | 'performance' | 'ranking' | 'sales' | 'users' | 'access';

export default function CEODashboard({ profile }: CEODashboardProps) {
  const [tab, setTab] = useState<Tab>('overview');
  const [perfMonth, setPerfMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  });
  const [deptPerf, setDeptPerf] = useState<DeptPerformance[]>([]);
  const [perfLoading, setPerfLoading] = useState(false);

  const loadMonthlyPerformance = async () => {
    setPerfLoading(true);
    const weeks = getWeekStartsInMonth(perfMonth.year, perfMonth.month);
    const { data: allProfiles } = await supabase.from('profiles').select('id, full_name, department, role');
    if (!allProfiles) { setPerfLoading(false); return; }
    const { data: plans } = await supabase.from('weekly_plans').select('id, user_id').in('week_start_date', weeks);
    const planIds = (plans ?? []).map(p => p.id);
    let items: any[] = [];
    if (planIds.length > 0) {
      const { data } = await supabase.from('plan_items').select('plan_id, is_completed').in('plan_id', planIds);
      items = data ?? [];
    }
    const { data: reports } = await supabase.from('weekly_reports').select('user_id, resource_financial').in('week_start_date', weeks);
    const deptMap = new Map<string, DeptPerformance>();
    allProfiles.forEach(e => {
      const dept = e.department || 'Unassigned';
      if (!deptMap.has(dept)) deptMap.set(dept, { dept, totalTasks: 0, completedTasks: 0, rate: 0, financial: 0, employees: 0, plansSubmitted: 0 });
      deptMap.get(dept)!.employees++;
    });
    (plans ?? []).forEach(plan => {
      const emp = allProfiles.find(e => e.id === plan.user_id);
      if (!emp) return;
      const entry = deptMap.get(emp.department || 'Unassigned');
      if (!entry) return;
      entry.plansSubmitted++;
      const planItems = items.filter(i => i.plan_id === plan.id);
      entry.totalTasks += planItems.length;
      entry.completedTasks += planItems.filter((i: any) => i.is_completed).length;
    });
    (reports ?? []).forEach(r => {
      const emp = allProfiles.find(e => e.id === r.user_id);
      if (!emp) return;
      const entry = deptMap.get(emp.department || 'Unassigned');
      if (entry) entry.financial += r.resource_financial ?? 0;
    });
    setDeptPerf(Array.from(deptMap.values()).map(d => ({
      ...d,
      rate: d.totalTasks > 0 ? Math.round((d.completedTasks / d.totalTasks) * 100) : 0,
    })).sort((a, b) => b.rate - a.rate));
    setPerfLoading(false);
  };

  useEffect(() => { if (tab === 'performance') loadMonthlyPerformance(); }, [tab, perfMonth]);

  const monthLabel = new Date(perfMonth.year, perfMonth.month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: 'Overview', icon: <BarChart3 size={15} /> },
    { key: 'dept_plans', label: 'Dept Plans', icon: <Building2 size={15} /> },
    { key: 'all_plans', label: 'All Plans', icon: <ClipboardList size={15} /> },
    { key: 'performance', label: 'Performance', icon: <TrendingUp size={15} /> },
    { key: 'ranking', label: 'Rankings', icon: <Award size={15} /> },
    { key: 'sales', label: 'Sales', icon: <TrendingUp size={15} /> },
    { key: 'users', label: 'Manage Users', icon: <UserCog size={15} /> },
    { key: 'access', label: 'Access Control', icon: <Shield size={15} /> },
  ];

  return (
    <div className="space-y-5">
      <MotivationalBanner profile={profile} canEdit />

      <div className="flex border-b border-gray-200 overflow-x-auto">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-4 py-3 text-sm font-semibold border-b-2 transition-colors -mb-px whitespace-nowrap ${tab === t.key ? 'border-green-600 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t.icon} <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>

      {tab === 'overview' && <DepartmentalPlansView viewerProfile={profile} />}
      {tab === 'dept_plans' && <DepartmentalPlansView viewerProfile={profile} showDetailDefault />}
      {tab === 'all_plans' && <PlanViewer viewerProfile={profile} viewerRole={profile.role} />}
      {tab === 'sales' && <SalesDashboard profile={profile} />}
      {tab === 'ranking' && <PerformanceRanking viewerProfile={profile} />}
      {tab === 'users' && <ITAdminDashboard profile={profile} />}
      {tab === 'access' && <VisibilitySettings profile={profile} />}

      {tab === 'performance' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Calendar size={16} className="text-green-700" />
              <span className="font-semibold text-gray-700 text-sm">Monthly Performance:</span>
              <span className="text-gray-900 font-medium">{monthLabel}</span>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setPerfMonth(p => { const d = new Date(p.year, p.month - 2, 1); return { year: d.getFullYear(), month: d.getMonth() + 1 }; })} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"><ChevronLeft size={18} /></button>
              <button onClick={() => { const d = new Date(); setPerfMonth({ year: d.getFullYear(), month: d.getMonth() + 1 }); }} className="text-xs font-medium text-green-700 px-2 py-1 rounded-lg hover:bg-green-50">Current</button>
              <button onClick={() => setPerfMonth(p => { const d = new Date(p.year, p.month, 1); return { year: d.getFullYear(), month: d.getMonth() + 1 }; })} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"><ChevronRight size={18} /></button>
            </div>
          </div>
          {perfLoading ? (
            <div className="flex justify-center py-16"><div className="w-6 h-6 border-2 border-green-600 border-t-transparent rounded-full animate-spin" /></div>
          ) : deptPerf.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-12 text-center text-gray-400 text-sm">No performance data for this month.</div>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
                <BarChart3 size={17} className="text-green-700" />
                <h3 className="font-semibold text-gray-800">Departmental Performance — {monthLabel}</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Department</th>
                      <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Members</th>
                      <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Plans</th>
                      <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Tasks</th>
                      <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Completion</th>
                      <th className="px-5 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Financial</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {deptPerf.map(d => (
                      <tr key={d.dept} className="hover:bg-gray-50 transition-colors">
                        <td className="px-5 py-4 font-semibold text-gray-800">{d.dept}</td>
                        <td className="px-5 py-4 text-center text-gray-600">{d.employees}</td>
                        <td className="px-5 py-4 text-center text-gray-600">{d.plansSubmitted}</td>
                        <td className="px-5 py-4 text-center text-gray-600">{d.completedTasks}/{d.totalTasks}</td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2 justify-center">
                            <div className="flex-1 max-w-24 h-2 bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${d.rate}%`, backgroundColor: d.rate >= 80 ? '#10b981' : d.rate >= 50 ? '#d4af37' : '#ef4444' }} />
                            </div>
                            <span className={`text-xs font-bold w-10 ${d.rate >= 80 ? 'text-emerald-600' : d.rate >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>{d.rate}%</span>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-right font-bold text-green-700">{d.financial > 0 ? `${d.financial.toLocaleString()} ETB` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function DepartmentalPlansView({ viewerProfile, showDetailDefault = false }: { viewerProfile: Profile; showDetailDefault?: boolean }) {
  const [departments, setDepartments] = useState<string[]>([]);
  const [selectedDept, setSelectedDept] = useState<string | null>(null);
  const [deptStats, setDeptStats] = useState<Record<string, { members: number; plansThisWeek: number; completionRate: number; financial: number }>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadDeptOverview(); }, []);

  const loadDeptOverview = async () => {
    setLoading(true);
    const today = new Date();
    const day = today.getDay();
    const monday = new Date(today);
    monday.setDate(today.getDate() - day + (day === 0 ? -6 : 1));
    const weekStart = monday.toISOString().slice(0, 10);
    const { data: profiles } = await supabase.from('profiles').select('id, department');
    const { data: plans } = await supabase.from('weekly_plans').select('id, user_id').eq('week_start_date', weekStart);
    const planIds = (plans ?? []).map(p => p.id);
    let items: any[] = [];
    if (planIds.length > 0) {
      const { data } = await supabase.from('plan_items').select('plan_id, is_completed').in('plan_id', planIds);
      items = data ?? [];
    }
    const { data: reports } = await supabase.from('weekly_reports').select('user_id, resource_financial').eq('week_start_date', weekStart);
    const depts = Array.from(new Set((profiles ?? []).map(p => p.department).filter(Boolean)));
    setDepartments(depts as string[]);
    const stats: Record<string, any> = {};
    depts.forEach(dept => {
      const members = (profiles ?? []).filter(p => p.department === dept).map(p => p.id);
      const deptPlans = (plans ?? []).filter(p => members.includes(p.user_id));
      const deptItems = items.filter(i => deptPlans.some(p => p.id === i.plan_id));
      const financial = (reports ?? []).filter(r => members.includes(r.user_id)).reduce((s, r) => s + (r.resource_financial ?? 0), 0);
      const total = deptItems.length; const completed = deptItems.filter((i: any) => i.is_completed).length;
      stats[dept as string] = { members: members.length, plansThisWeek: deptPlans.length, completionRate: total > 0 ? Math.round((completed / total) * 100) : 0, financial };
    });
    setDeptStats(stats);
    setLoading(false);
  };

  if (selectedDept) {
    return (
      <div className="space-y-4">
        <button onClick={() => setSelectedDept(null)} className="flex items-center gap-2 text-sm text-green-700 font-semibold hover:text-green-900">
          <ChevronLeft size={16} /> Back to all departments
        </button>
        <div className="bg-gradient-to-r from-green-800 to-green-700 rounded-2xl p-5 text-white">
          <h2 className="text-xl font-bold">{selectedDept} Department</h2>
          <p className="text-green-200 text-sm mt-1">Weekly plans, completion status, and reports</p>
        </div>
        <PlanViewer viewerProfile={viewerProfile} viewerRole={viewerProfile.role} filterDepartment={selectedDept} />
      </div>
    );
  }

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-green-600 border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Building2 size={18} className="text-green-700" />
        <h3 className="font-bold text-gray-800">Departmental Plans — Current Week</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {departments.map(dept => {
          const s = deptStats[dept] ?? { members: 0, plansThisWeek: 0, completionRate: 0, financial: 0 };
          const rate = s.completionRate;
          return (
            <button key={dept} onClick={() => setSelectedDept(dept)}
              className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 text-left hover:shadow-md hover:border-green-200 transition-all group">
              <div className="flex items-start justify-between mb-4">
                <div className="w-10 h-10 rounded-xl bg-green-100 group-hover:bg-green-200 flex items-center justify-center transition-colors">
                  <Building2 size={18} className="text-green-700" />
                </div>
                <span className={`text-xs font-bold px-2 py-1 rounded-full ${rate >= 80 ? 'bg-emerald-100 text-emerald-700' : rate >= 50 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-600'}`}>
                  {rate}% done
                </span>
              </div>
              <h3 className="font-bold text-gray-800 mb-1">{dept}</h3>
              <div className="h-1.5 bg-gray-100 rounded-full mb-3 overflow-hidden">
                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${rate}%`, backgroundColor: rate >= 80 ? '#10b981' : rate >= 50 ? '#d4af37' : '#ef4444' }} />
              </div>
              <div className="grid grid-cols-3 gap-1 text-center">
                <div><p className="text-base font-bold text-gray-800">{s.members}</p><p className="text-xs text-gray-500">Members</p></div>
                <div><p className="text-base font-bold text-blue-600">{s.plansThisWeek}</p><p className="text-xs text-gray-500">Plans</p></div>
                <div><p className="text-sm font-bold text-green-700">{s.financial > 0 ? `${(s.financial/1000).toFixed(0)}K` : '—'}</p><p className="text-xs text-gray-500">ETB</p></div>
              </div>
              <p className="text-xs text-green-600 font-semibold mt-3 group-hover:text-green-700">View plans →</p>
            </button>
          );
        })}
      </div>
      {departments.length === 0 && (
        <div className="text-center py-16 text-gray-400"><Building2 size={36} className="mx-auto mb-3 opacity-30" /><p>No departments found.</p></div>
      )}
    </div>
  );
}
