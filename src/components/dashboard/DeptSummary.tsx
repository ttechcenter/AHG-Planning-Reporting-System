import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Profile } from '../../types';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { DollarSign, ClipboardList, TrendingUp, Users, Calendar, Loader2, Sparkles } from 'lucide-react';
import { getMondayOfWeek, addWeeks, formatWeekLabel, toDateStr, getWeekStartsInMonth } from '../../lib/dateUtils';

interface DeptSummaryProps {
  profile: Profile;
}

export default function DeptSummary({ profile }: DeptSummaryProps) {
  const [loading, setLoading] = useState(true);
  const [weeklyFinancial, setWeeklyFinancial] = useState(0);
  const [monthlyFinancial, setMonthlyFinancial] = useState(0);
  const [weeklyTasks, setWeeklyTasks] = useState({ total: 0, completed: 0 });
  const [monthlyTasks, setMonthlyTasks] = useState({ total: 0, completed: 0 });
  const [deptMemberCount, setDeptMemberCount] = useState(0);
  const [chartData, setChartData] = useState<Array<{ label: string; financial: number }>>([]);
  const [aiTip, setAiTip] = useState('');

  useEffect(() => {
    if (!profile.department) { setLoading(false); return; }
    loadSummary();
  }, [profile.department]);

  const generateAiTip = (weekRate: number, monthRate: number, weekFin: number, monthFin: number) => {
    if (weekRate >= 80) return `Excellent pace! Your department is at ${weekRate}% this week. Keep the momentum going.`;
    if (weekRate >= 50 && monthFin > weekFin) return `Good progress at ${weekRate}% completion. Financial trend is improving — push to close remaining tasks.`;
    if (weekRate < 50 && weekRate > 0) return `Your team is at ${weekRate}% this week. Focus on completing high-priority tasks before the week ends.`;
    if (weekRate === 0) return `No tasks recorded yet this week. Start logging your weekly plan to track progress.`;
    return `Monthly average: ${monthRate}% completion. Consistent execution is the key to hitting targets.`;
  };

  const loadSummary = async () => {
    setLoading(true);
    const today = new Date();
    const currentWeek = getMondayOfWeek(today);
    const monthWeeks = getWeekStartsInMonth(today.getFullYear(), today.getMonth() + 1);

    const { data: deptMembers } = await supabase.from('profiles').select('id').eq('department', profile.department);
    const memberIds = (deptMembers ?? []).map(m => m.id);
    setDeptMemberCount(memberIds.length);
    if (memberIds.length === 0) { setLoading(false); return; }

    const [{ data: weekReports }, { data: monthReports }] = await Promise.all([
      supabase.from('weekly_reports').select('resource_financial').in('user_id', memberIds).eq('week_start_date', currentWeek),
      supabase.from('weekly_reports').select('resource_financial').in('user_id', memberIds).in('week_start_date', monthWeeks),
    ]);

    const wFin = (weekReports ?? []).reduce((s, r) => s + (r.resource_financial ?? 0), 0);
    const mFin = (monthReports ?? []).reduce((s, r) => s + (r.resource_financial ?? 0), 0);
    setWeeklyFinancial(wFin);
    setMonthlyFinancial(mFin);

    const { data: weekPlans } = await supabase.from('weekly_plans').select('id').in('user_id', memberIds).eq('week_start_date', currentWeek);
    const weekPlanIds = (weekPlans ?? []).map(p => p.id);
    const { data: monthPlans } = await supabase.from('weekly_plans').select('id').in('user_id', memberIds).in('week_start_date', monthWeeks);
    const monthPlanIds = (monthPlans ?? []).map(p => p.id);

    const [{ data: wItems }, { data: mItems }] = await Promise.all([
      weekPlanIds.length > 0 ? supabase.from('plan_items').select('is_completed').in('plan_id', weekPlanIds) : Promise.resolve({ data: [] }),
      monthPlanIds.length > 0 ? supabase.from('plan_items').select('is_completed').in('plan_id', monthPlanIds) : Promise.resolve({ data: [] }),
    ]);

    const wRate = { total: (wItems ?? []).length, completed: (wItems ?? []).filter((i: any) => i.is_completed).length };
    const mRate = { total: (mItems ?? []).length, completed: (mItems ?? []).filter((i: any) => i.is_completed).length };
    setWeeklyTasks(wRate);
    setMonthlyTasks(mRate);

    const weekRate = wRate.total > 0 ? Math.round((wRate.completed / wRate.total) * 100) : 0;
    const monthRate = mRate.total > 0 ? Math.round((mRate.completed / mRate.total) * 100) : 0;
    setAiTip(generateAiTip(weekRate, monthRate, wFin, mFin));

    // 6-week trend
    const trendWeeks: string[] = [];
    for (let i = 5; i >= 0; i--) trendWeeks.push(addWeeks(currentWeek, -i));
    const { data: trendReports } = await supabase.from('weekly_reports').select('resource_financial, week_start_date').in('user_id', memberIds).in('week_start_date', trendWeeks);
    const chart = trendWeeks.map(wk => ({
      label: formatWeekLabel(wk).split(' – ')[0],
      financial: (trendReports ?? []).filter((r: any) => r.week_start_date === wk).reduce((s: number, r: any) => s + (r.resource_financial ?? 0), 0),
    }));
    setChartData(chart);
    setLoading(false);
  };

  if (!profile.department) return null;

  const weekRate = weeklyTasks.total > 0 ? Math.round((weeklyTasks.completed / weeklyTasks.total) * 100) : 0;
  const monthRate = monthlyTasks.total > 0 ? Math.round((monthlyTasks.completed / monthlyTasks.total) * 100) : 0;

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="bg-gradient-to-r from-green-800 to-green-700 px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp size={15} className="text-green-200" />
          <h3 className="text-white font-bold text-sm">{profile.department} Department Summary</h3>
        </div>
        <span className="bg-white/20 text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1"><Users size={11} /> {deptMemberCount} members</span>
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-green-600" /></div>
      ) : (
        <div className="p-5 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3">
              <div className="flex items-center gap-1.5 mb-1 text-emerald-600"><DollarSign size={13} /><span className="text-xs font-semibold uppercase tracking-wide">This Week</span></div>
              <p className="text-lg font-bold text-gray-800">{weeklyFinancial.toLocaleString()}</p>
              <p className="text-xs text-gray-500">ETB mobilized</p>
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3">
              <div className="flex items-center gap-1.5 mb-1 text-blue-600"><Calendar size={13} /><span className="text-xs font-semibold uppercase tracking-wide">This Month</span></div>
              <p className="text-lg font-bold text-gray-800">{monthlyFinancial.toLocaleString()}</p>
              <p className="text-xs text-gray-500">ETB mobilized</p>
            </div>
            <div className="bg-yellow-50 border border-yellow-100 rounded-xl p-3">
              <div className="flex items-center gap-1.5 mb-1 text-yellow-600"><ClipboardList size={13} /><span className="text-xs font-semibold uppercase tracking-wide">Weekly Tasks</span></div>
              <p className="text-lg font-bold text-gray-800">{weekRate}%</p>
              <p className="text-xs text-gray-500">{weeklyTasks.completed}/{weeklyTasks.total} done</p>
            </div>
            <div className="bg-teal-50 border border-teal-100 rounded-xl p-3">
              <div className="flex items-center gap-1.5 mb-1 text-teal-600"><TrendingUp size={13} /><span className="text-xs font-semibold uppercase tracking-wide">Monthly Tasks</span></div>
              <p className="text-lg font-bold text-gray-800">{monthRate}%</p>
              <p className="text-xs text-gray-500">{monthlyTasks.completed}/{monthlyTasks.total} done</p>
            </div>
          </div>

          {chartData.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">6-Week Financial Trend</p>
              <ResponsiveContainer width="100%" height={120}>
                <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9ca3af' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} />
                  <Tooltip formatter={(v: number) => [`${v.toLocaleString()} ETB`, 'Financial']} />
                  <Bar dataKey="financial" fill="#10b981" radius={[3, 3, 0, 0]} isAnimationActive animationDuration={700} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {aiTip && (
            <div className="flex items-start gap-3 bg-green-50 border border-green-100 rounded-xl p-3">
              <Sparkles size={16} className="text-green-600 shrink-0 mt-0.5" />
              <p className="text-xs text-green-800 leading-relaxed"><span className="font-bold">AI Insight: </span>{aiTip}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
