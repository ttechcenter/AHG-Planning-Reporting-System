import React, { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { Profile, FinancialGoal } from '../../types';
import {
  Target, Save, Loader2, CheckCircle2, AlertCircle,
  TrendingUp, Users, Award, ChevronDown, DollarSign,
  ChevronLeft, ChevronRight, Calendar,
} from 'lucide-react';
import { getMondayOfWeek, getWeekStartsInMonth, formatWeekLabel, toDateStr, addWeeks } from '../../lib/dateUtils';

interface PerformanceData {
  userId: string;
  name: string;
  department: string;
  role: string;
  taskTotal: number;
  taskCompleted: number;
  taskRate: number; // This IS the performance score (100% task-based)
  actualFinancial: number;
  goalAmount: number;
  goalAchieved: boolean;
  goalSet: boolean;
}

interface DeptPerformanceData {
  dept: string;
  avgTaskRate: number;
  totalFinancial: number;
  goalAmount: number;
  memberCount: number;
  plansSubmitted: number;
}

interface FinancialRankEntry {
  userId: string;
  name: string;
  department: string;
  totalFinancial: number;
  weeksReported: number;
}

interface PerformanceRankingProps {
  viewerProfile: Profile;
  filterDepartment?: string;
}

type PeriodMode = 'weekly' | 'monthly' | 'yearly' | 'range';
type RankTab = 'task' | 'financial' | 'departments';

export default function PerformanceRanking({ viewerProfile, filterDepartment }: PerformanceRankingProps) {
  const today = new Date();
  const [mode, setMode] = useState<PeriodMode>('weekly');
  const [selectedWeek, setSelectedWeek] = useState(getMondayOfWeek(today));
  const [selectedMonth, setSelectedMonth] = useState({ year: today.getFullYear(), month: today.getMonth() + 1 });
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [rangeFrom, setRangeFrom] = useState(toDateStr(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [rangeTo, setRangeTo] = useState(toDateStr(today));
  const [empData, setEmpData] = useState<PerformanceData[]>([]);
  const [deptData, setDeptData] = useState<DeptPerformanceData[]>([]);
  const [financialData, setFinancialData] = useState<FinancialRankEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [rankTab, setRankTab] = useState<RankTab>('task');
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Goal form
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalUser, setGoalUser] = useState('');
  const [goalAmount, setGoalAmount] = useState('');
  const [goalPeriodType, setGoalPeriodType] = useState<'weekly' | 'monthly'>('weekly');
  const [goalPeriodStart, setGoalPeriodStart] = useState(getMondayOfWeek(today));
  const [goalSaving, setGoalSaving] = useState(false);
  const [allProfiles, setAllProfiles] = useState<Profile[]>([]);

  const canSetGoals = ['ceo', 'it_admin', 'manager', 'hr', 'ceo_office_head', 'strategic_advisor'].includes(viewerProfile.role);

  const getWeeks = useCallback((): string[] => {
    if (mode === 'weekly') return [selectedWeek];
    if (mode === 'monthly') return getWeekStartsInMonth(selectedMonth.year, selectedMonth.month);
    if (mode === 'yearly') {
      const weeks: string[] = [];
      for (let m = 1; m <= 12; m++) weeks.push(...getWeekStartsInMonth(selectedYear, m));
      return Array.from(new Set(weeks));
    }
    const weeks: string[] = [];
    let w = getMondayOfWeek(new Date(rangeFrom + 'T00:00:00'));
    const end = new Date(rangeTo + 'T00:00:00');
    while (new Date(w + 'T00:00:00') <= end) {
      weeks.push(w);
      w = addWeeks(w, 1);
    }
    return Array.from(new Set(weeks));
  }, [mode, selectedWeek, selectedMonth, selectedYear, rangeFrom, rangeTo]);

  const load = useCallback(async () => {
    setLoading(true);
    const weeks = getWeeks();

    let profileQuery = supabase.from('profiles').select('*').order('full_name');
    if (filterDepartment) profileQuery = profileQuery.eq('department', filterDepartment);
    const { data: profiles } = await profileQuery;
    const profs = (profiles ?? []) as Profile[];
    setAllProfiles(profs);

    const ids = profs.map(p => p.id);
    if (ids.length === 0) { setLoading(false); return; }

    // Load plans, reports, and goals in parallel
    const [{ data: plans }, { data: reports }, { data: goals }] = await Promise.all([
      supabase.from('weekly_plans').select('id, user_id').in('user_id', ids).in('week_start_date', weeks),
      supabase.from('weekly_reports').select('user_id, resource_financial, week_start_date').in('user_id', ids).in('week_start_date', weeks),
      supabase.from('financial_goals').select('*').in('user_id', ids),
    ]);

    const planIds = (plans ?? []).map(p => p.id);
    let items: any[] = [];
    if (planIds.length > 0) {
      const { data } = await supabase.from('plan_items').select('plan_id, is_completed').in('plan_id', planIds);
      items = data ?? [];
    }

    // Build employee performance — score is PURELY task completion rate
    const empPerf: PerformanceData[] = profs.map(p => {
      const userPlans = (plans ?? []).filter(pl => pl.user_id === p.id);
      const userPlanIds = userPlans.map(pl => pl.id);
      const userItems = items.filter(i => userPlanIds.includes(i.plan_id));
      const taskTotal = userItems.length;
      const taskCompleted = userItems.filter(i => i.is_completed).length;
      const taskRate = taskTotal > 0 ? Math.round((taskCompleted / taskTotal) * 100) : 0;

      const actualFinancial = (reports ?? [])
        .filter(r => r.user_id === p.id)
        .reduce((s: number, r: any) => s + (r.resource_financial ?? 0), 0);

      // Find matching goal for the selected period
      const matchedGoal = (goals ?? []).find((g: any) => {
        if (g.user_id !== p.id) return false;
        if (mode === 'weekly') {
          return g.period_type === 'weekly' && g.period_start === selectedWeek;
        }
        if (mode === 'monthly') {
          const mStart = `${selectedMonth.year}-${String(selectedMonth.month).padStart(2, '0')}-01`;
          return g.period_type === 'monthly' && g.period_start === mStart;
        }
        return false; // For yearly/range, skip goal matching
      });

      const goalAmount = matchedGoal ? Number(matchedGoal.goal_amount) : 0;
      const goalAchieved = goalAmount > 0 && actualFinancial >= goalAmount;

      return {
        userId: p.id, name: p.full_name, department: p.department, role: p.role,
        taskTotal, taskCompleted, taskRate,
        actualFinancial, goalAmount, goalAchieved, goalSet: goalAmount > 0,
      };
    });

    setEmpData(empPerf.sort((a, b) => b.taskRate - a.taskRate));

    // Department aggregation
    const depts = Array.from(new Set(profs.map(p => p.department).filter(Boolean))) as string[];
    const deptPerf: DeptPerformanceData[] = depts.map(dept => {
      const members = empPerf.filter(e => e.department === dept);
      const avgTaskRate = members.length > 0 ? Math.round(members.reduce((s, m) => s + m.taskRate, 0) / members.length) : 0;
      const totalFinancial = members.reduce((s, m) => s + m.actualFinancial, 0);
      const totalGoal = members.reduce((s, m) => s + m.goalAmount, 0);
      const plansSubmitted = (plans ?? []).filter(pl => {
        const emp = profs.find(p => p.id === pl.user_id);
        return emp?.department === dept;
      }).length;
      return { dept, avgTaskRate, totalFinancial, goalAmount: totalGoal, memberCount: members.length, plansSubmitted };
    });
    setDeptData(deptPerf.sort((a, b) => b.avgTaskRate - a.avgTaskRate));

    // Financial ranking — only employees who have submitted financial data
    const finRank: FinancialRankEntry[] = profs
      .map(p => {
        const userReports = (reports ?? []).filter(r => r.user_id === p.id);
        const totalFinancial = userReports.reduce((s: number, r: any) => s + (r.resource_financial ?? 0), 0);
        return {
          userId: p.id, name: p.full_name, department: p.department,
          totalFinancial, weeksReported: userReports.filter((r: any) => r.resource_financial > 0).length,
        };
      })
      .filter(e => e.totalFinancial > 0) // Only include those who actually submitted financial data
      .sort((a, b) => b.totalFinancial - a.totalFinancial);
    setFinancialData(finRank);

    setLoading(false);
  }, [getWeeks, filterDepartment, mode, selectedWeek, selectedMonth]);

  useEffect(() => { load(); }, [load]);

  const showMsg2 = (type: 'success' | 'error', text: string) => {
    setMsg({ type, text }); setTimeout(() => setMsg(null), 5000);
  };

  const saveGoal = async () => {
    if (!goalUser || !goalAmount || parseFloat(goalAmount) <= 0) {
      showMsg2('error', 'Please select an employee and enter a valid amount.');
      return;
    }
    setGoalSaving(true);

    // Use INSERT with ON CONFLICT DO UPDATE via raw upsert
    // First try to find existing
    const { data: existing } = await supabase
      .from('financial_goals')
      .select('id')
      .eq('user_id', goalUser)
      .eq('period_type', goalPeriodType)
      .eq('period_start', goalPeriodStart)
      .maybeSingle();

    let error;
    if (existing) {
      const { error: updErr } = await supabase
        .from('financial_goals')
        .update({ goal_amount: parseFloat(goalAmount), set_by: viewerProfile.id })
        .eq('id', existing.id);
      error = updErr;
    } else {
      const { error: insErr } = await supabase.from('financial_goals').insert({
        user_id: goalUser,
        set_by: viewerProfile.id,
        department: allProfiles.find(p => p.id === goalUser)?.department ?? '',
        period_type: goalPeriodType,
        period_start: goalPeriodStart,
        goal_amount: parseFloat(goalAmount),
      });
      error = insErr;
    }

    if (error) {
      showMsg2('error', `Failed to save: ${error.message}`);
    } else {
      showMsg2('success', 'Financial goal saved successfully.');
      setShowGoalForm(false);
      setGoalUser('');
      setGoalAmount('');
      load();
    }
    setGoalSaving(false);
  };

  const periodLabel = () => {
    if (mode === 'weekly') return formatWeekLabel(selectedWeek);
    if (mode === 'monthly') return new Date(selectedMonth.year, selectedMonth.month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    if (mode === 'yearly') return `Year ${selectedYear}`;
    return `${rangeFrom} – ${rangeTo}`;
  };

  const scoreColor = (s: number) => s >= 80 ? 'text-emerald-600' : s >= 60 ? 'text-amber-600' : 'text-red-500';
  const scoreBg = (s: number) => s >= 80 ? 'bg-emerald-100 text-emerald-700' : s >= 60 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700';
  const scoreBarColor = (s: number) => s >= 80 ? '#10b981' : s >= 60 ? '#f59e0b' : '#ef4444';

  const rankBadge = (i: number) => {
    if (i === 0) return <span className="text-2xl">🥇</span>;
    if (i === 1) return <span className="text-2xl">🥈</span>;
    if (i === 2) return <span className="text-2xl">🥉</span>;
    return <span className="text-sm font-bold text-gray-400 w-8 text-center">#{i + 1}</span>;
  };

  return (
    <div className="space-y-5">
      {msg && (
        <div className={`flex items-center gap-2 p-3 rounded-lg text-sm border ${msg.type === 'success' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
          {msg.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          {msg.text}
        </div>
      )}

      {/* Period controls */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div className="flex bg-gray-100 rounded-xl p-1 gap-1">
            {(['weekly', 'monthly', 'yearly', 'range'] as PeriodMode[]).map(m => (
              <button key={m} onClick={() => setMode(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${mode === m ? 'bg-white shadow text-green-700' : 'text-gray-500 hover:text-gray-700'}`}>
                {m}
              </button>
            ))}
          </div>
          {canSetGoals && (
            <button onClick={() => setShowGoalForm(!showGoalForm)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-green-700 hover:bg-green-800 text-white rounded-xl text-xs font-semibold shadow transition-colors">
              <Target size={13} /> Set Financial Goal
            </button>
          )}
        </div>

        {mode === 'weekly' && (
          <div className="flex items-center gap-2">
            <button onClick={() => setSelectedWeek(w => addWeeks(w, -1))} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"><ChevronLeft size={16} /></button>
            <span className="text-sm font-semibold text-gray-700 flex-1">{formatWeekLabel(selectedWeek)}</span>
            <button onClick={() => setSelectedWeek(w => addWeeks(w, 1))} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"><ChevronRight size={16} /></button>
            <button onClick={() => setSelectedWeek(getMondayOfWeek(today))} className="text-xs px-2 py-1 rounded-lg bg-green-50 text-green-700 font-semibold">Current</button>
          </div>
        )}
        {mode === 'monthly' && (
          <div className="flex items-center gap-2">
            <button onClick={() => setSelectedMonth(p => { const d = new Date(p.year, p.month - 2, 1); return { year: d.getFullYear(), month: d.getMonth() + 1 }; })} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"><ChevronLeft size={16} /></button>
            <span className="text-sm font-semibold text-gray-700 flex-1">{new Date(selectedMonth.year, selectedMonth.month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span>
            <button onClick={() => setSelectedMonth(p => { const d = new Date(p.year, p.month, 1); return { year: d.getFullYear(), month: d.getMonth() + 1 }; })} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"><ChevronRight size={16} /></button>
          </div>
        )}
        {mode === 'yearly' && (
          <div className="flex items-center gap-2">
            <button onClick={() => setSelectedYear(y => y - 1)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"><ChevronLeft size={16} /></button>
            <span className="text-sm font-semibold text-gray-700 flex-1">Year {selectedYear}</span>
            <button onClick={() => setSelectedYear(y => y + 1)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"><ChevronRight size={16} /></button>
          </div>
        )}
        {mode === 'range' && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2"><label className="text-xs font-semibold text-gray-500">From:</label>
              <input type="date" value={rangeFrom} max={rangeTo} onChange={e => setRangeFrom(e.target.value)}
                className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-400" /></div>
            <div className="flex items-center gap-2"><label className="text-xs font-semibold text-gray-500">To:</label>
              <input type="date" value={rangeTo} min={rangeFrom} onChange={e => setRangeTo(e.target.value)}
                className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-400" /></div>
          </div>
        )}
      </div>

      {/* Goal Form */}
      {showGoalForm && canSetGoals && (
        <div className="bg-white rounded-2xl shadow-sm border border-green-200 p-5 space-y-4">
          <h3 className="font-bold text-gray-800 flex items-center gap-2"><Target size={16} className="text-green-700" /> Set Financial Goal</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Employee</label>
              <div className="relative">
                <select value={goalUser} onChange={e => setGoalUser(e.target.value)}
                  className="appearance-none w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-400 bg-white pr-8">
                  <option value="">Select employee…</option>
                  {allProfiles.map(p => (
                    <option key={p.id} value={p.id}>{p.full_name} — {p.department}</option>
                  ))}
                </select>
                <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Goal Amount (ETB)</label>
              <input type="number" min="0" placeholder="e.g. 50000" value={goalAmount} onChange={e => setGoalAmount(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-400" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Period Type</label>
              <div className="relative">
                <select value={goalPeriodType} onChange={e => setGoalPeriodType(e.target.value as any)}
                  className="appearance-none w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-400 bg-white pr-8">
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
                <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Period Start Date</label>
              <input type="date" value={goalPeriodStart} onChange={e => setGoalPeriodStart(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-400" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={() => setShowGoalForm(false)} className="px-4 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100">Cancel</button>
            <button onClick={saveGoal} disabled={goalSaving || !goalUser || !goalAmount}
              className="flex items-center gap-2 bg-green-700 hover:bg-green-800 disabled:bg-gray-300 text-white font-semibold px-5 py-2 rounded-xl text-sm shadow transition-colors">
              {goalSaving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              {goalSaving ? 'Saving…' : 'Save Goal'}
            </button>
          </div>
        </div>
      )}

      {/* Score info banner */}
      <div className="bg-gradient-to-r from-green-800 to-green-700 rounded-2xl p-4 text-white flex flex-wrap items-center gap-4">
        <TrendingUp size={20} className="opacity-80 shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm">Performance Score</p>
          <p className="text-xs text-green-200 mt-0.5">Score = Task Completion Rate (100%) · Financial goal tracked separately</p>
        </div>
      </div>

      {/* Rank Tabs */}
      <div className="flex bg-gray-100 rounded-xl p-1 gap-1 w-fit">
        <button onClick={() => setRankTab('task')} className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${rankTab === 'task' ? 'bg-white shadow text-green-700' : 'text-gray-500 hover:text-gray-700'}`}>
          <Award size={13} /> Task Ranking
        </button>
        <button onClick={() => setRankTab('financial')} className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${rankTab === 'financial' ? 'bg-white shadow text-green-700' : 'text-gray-500 hover:text-gray-700'}`}>
          <DollarSign size={13} /> Financial Ranking
        </button>
        <button onClick={() => setRankTab('departments')} className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${rankTab === 'departments' ? 'bg-white shadow text-green-700' : 'text-gray-500 hover:text-gray-700'}`}>
          <Users size={13} /> Departments
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 size={28} className="animate-spin text-green-600" /></div>
      ) : rankTab === 'task' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-gray-800 flex items-center gap-2"><Award size={17} className="text-green-700" /> Task Performance Ranking — {periodLabel()}</h3>
            <span className="text-xs text-gray-400">{empData.length} staff</span>
          </div>
          {empData.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400 text-sm">No performance data for this period.</div>
          ) : (
            <div className="space-y-3">
              {empData.map((emp, i) => (
                <div key={emp.userId} className={`bg-white rounded-2xl border shadow-sm p-4 transition-all hover:shadow-md ${i === 0 ? 'border-yellow-200 bg-gradient-to-r from-yellow-50 to-white' : i === 1 ? 'border-gray-200 bg-gradient-to-r from-gray-50 to-white' : i === 2 ? 'border-amber-200 bg-gradient-to-r from-amber-50 to-white' : 'border-gray-100'}`}>
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="w-10 flex items-center justify-center shrink-0">{rankBadge(i)}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-bold text-gray-800">{emp.name}</p>
                        <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{emp.department}</span>
                        {emp.goalSet && (
                          <span className={`text-xs px-2 py-0.5 rounded-full font-semibold flex items-center gap-1 ${emp.goalAchieved ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                            {emp.goalAchieved ? <CheckCircle2 size={10} /> : null}
                            {emp.goalAchieved ? 'Goal Achieved' : `Goal: ${emp.goalAmount.toLocaleString()} ETB`}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-4 mt-2 text-xs">
                        <div><span className="text-gray-400">Tasks: </span><span className="font-bold text-gray-700">{emp.taskCompleted}/{emp.taskTotal}</span></div>
                        {emp.actualFinancial > 0 && <div><span className="text-gray-400">Financial: </span><span className="font-bold text-green-700">{emp.actualFinancial.toLocaleString()} ETB</span></div>}
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="flex-1 max-w-52 h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-700"
                            style={{ width: `${emp.taskRate}%`, background: scoreBarColor(emp.taskRate) }} />
                        </div>
                        <span className={`text-xs font-bold ${scoreColor(emp.taskRate)}`}>{emp.taskRate}%</span>
                      </div>
                    </div>
                    <div className={`shrink-0 w-14 h-14 rounded-2xl flex items-center justify-center font-black text-lg ${scoreBg(emp.taskRate)}`}>
                      {emp.taskRate}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : rankTab === 'financial' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-gray-800 flex items-center gap-2"><DollarSign size={17} className="text-green-700" /> Financial Contribution Ranking — {periodLabel()}</h3>
            <span className="text-xs text-gray-400">{financialData.length} contributors</span>
          </div>
          {financialData.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
              <DollarSign size={32} className="mx-auto text-gray-300 mb-3" />
              <p className="text-gray-400 text-sm">No financial data submitted for this period.</p>
              <p className="text-xs text-gray-400 mt-1">Only employees who submitted resource mobilization in weekly reports are listed here.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {financialData.map((emp, i) => {
                const maxFin = financialData[0]?.totalFinancial ?? 1;
                const pct = Math.round((emp.totalFinancial / maxFin) * 100);
                return (
                  <div key={emp.userId} className={`bg-white rounded-2xl border shadow-sm p-4 transition-all hover:shadow-md ${i === 0 ? 'border-yellow-200 bg-gradient-to-r from-yellow-50 to-white' : 'border-gray-100'}`}>
                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="w-10 flex items-center justify-center shrink-0">{rankBadge(i)}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-bold text-gray-800">{emp.name}</p>
                          <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{emp.department}</span>
                          <span className="text-xs text-blue-600">{emp.weeksReported} week{emp.weeksReported !== 1 ? 's' : ''} reported</span>
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <div className="flex-1 max-w-52 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div className="h-full rounded-full transition-all duration-700 bg-green-600" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs font-bold text-gray-500">{pct}% of top</span>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xl font-black text-green-700">{emp.totalFinancial.toLocaleString()}</p>
                        <p className="text-xs text-gray-400">ETB mobilized</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-gray-800 flex items-center gap-2"><Users size={17} className="text-green-700" /> Department Ranking — {periodLabel()}</h3>
            <span className="text-xs text-gray-400">{deptData.length} departments</span>
          </div>
          {deptData.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400 text-sm">No data for this period.</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {deptData.map((dept, i) => (
                <div key={dept.dept} className={`bg-white rounded-2xl border shadow-sm p-5 transition-all hover:shadow-md ${i === 0 ? 'border-yellow-200 ring-1 ring-yellow-200' : 'border-gray-100'}`}>
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">{rankBadge(i)}<span className="font-bold text-gray-800">{dept.dept}</span></div>
                    <div className={`text-sm font-black px-2.5 py-1 rounded-xl ${scoreBg(dept.avgTaskRate)}`}>{dept.avgTaskRate}%</div>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-3">
                    <div className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${dept.avgTaskRate}%`, background: scoreBarColor(dept.avgTaskRate) }} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div><p className="text-gray-400">Members</p><p className="font-bold text-gray-700">{dept.memberCount}</p></div>
                    <div><p className="text-gray-400">Plans Submitted</p><p className="font-bold text-gray-700">{dept.plansSubmitted}</p></div>
                    <div><p className="text-gray-400">Avg Task Rate</p><p className={`font-bold ${scoreColor(dept.avgTaskRate)}`}>{dept.avgTaskRate}%</p></div>
                    <div><p className="text-gray-400">Financial</p><p className="font-bold text-green-700">{dept.totalFinancial > 0 ? `${(dept.totalFinancial / 1000).toFixed(0)}K ETB` : '—'}</p></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
