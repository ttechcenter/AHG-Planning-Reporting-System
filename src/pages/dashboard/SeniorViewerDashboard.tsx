import React, { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { Profile, WeeklyPlan, PlanItem, WeeklyReport, UserRole, ROLE_LABELS, Department } from '../../types';
import PlanViewer from '../../components/dashboard/PlanViewer';
import SalesDashboard from '../../components/dashboard/SalesDashboard';
import PerformanceRanking from '../../components/dashboard/PerformanceRanking';
import MotivationalBanner from '../../components/dashboard/MotivationalBanner';
import SWOTModal from '../../components/modals/SWOTModal';
import ReportModal from '../../components/modals/ReportModal';
import WeeklyPlanTable, { formatPlanAsText, formatWeekRange } from '../../components/dashboard/WeeklyPlanTable';
import {
  ClipboardList, DollarSign, TrendingUp, Award, Users, UserCog,
  Calendar, ChevronLeft, ChevronRight, PlusCircle, Save, Loader2,
  CheckCircle2, Cloud, CloudOff, FileBarChart, Send, Trash2, Edit2,
  Search, X, ChevronDown, Building2,
} from 'lucide-react';
import { getMondayOfWeek, addWeeks, formatWeekLabel, toDateStr } from '../../lib/dateUtils';

interface SeniorViewerDashboardProps {
  profile: Profile;
}

type Tab = 'my_plan' | 'all_plans' | 'resource' | 'sales' | 'ranking' | 'users';
type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const WEEK_DAYS_CONFIG = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(d => ({ day: d }));

function buildEmptyItem(planId: string, day: string, sNo: number, pageNum: number): Omit<PlanItem,'id'> {
  return { plan_id: planId, s_no: sNo, day_of_week: day, page_num: pageNum, a_epie:'', preparation:'', principle:'', plan_col:'', perform:'', productivity:'', profit_impl:'', pragmatism:'', persistence:'', profit_eval:'', is_completed: false };
}

export default function SeniorViewerDashboard({ profile }: SeniorViewerDashboardProps) {
  const [tab, setTab] = useState<Tab>('my_plan');
  const today = new Date();
  const [currentWeek, setCurrentWeek] = useState(getMondayOfWeek(today));
  const [plan, setPlan] = useState<WeeklyPlan | null>(null);
  const [items, setItems] = useState<PlanItem[]>([]);
  const [planLoading, setPlanLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [currentPage, setCurrentPage] = useState(1);
  const [showSWOTModal, setShowSWOTModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [existingReport, setExistingReport] = useState<WeeklyReport | null>(null);
  const [ceoComment, setCEOComment] = useState('');
  const debounceTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  // User management
  const [users, setUsers] = useState<Profile[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [usersLoading, setUsersLoading] = useState(false);
  const [editUser, setEditUser] = useState<Profile | null>(null);
  const [editRole, setEditRole] = useState<UserRole>('employee');
  const [editDeptId, setEditDeptId] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editLoading, setEditLoading] = useState(false);
  const [userMsg, setUserMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const saveItemToDb = useCallback(async (item: PlanItem) => {
    setSaveState('saving');
    const { error } = await supabase.from('plan_items').update({
      a_epie: item.a_epie, preparation: item.preparation, principle: item.principle,
      plan_col: item.plan_col, perform: item.perform, productivity: item.productivity,
      profit_impl: item.profit_impl, pragmatism: item.pragmatism, persistence: item.persistence,
      profit_eval: item.profit_eval, is_completed: item.is_completed,
    }).eq('id', item.id);
    setSaveState(error ? 'error' : 'saved');
    if (!error) setTimeout(() => setSaveState('idle'), 2000);
  }, []);

  const loadPlan = useCallback(async () => {
    setPlanLoading(true);
    setPlan(null); setItems([]); setExistingReport(null); setCEOComment('');
    const { data: planData } = await supabase.from('weekly_plans').select('*').eq('user_id', profile.id).eq('week_start_date', currentWeek).maybeSingle();
    if (planData) {
      setCEOComment((planData as any).ceo_comment ?? '');
      setPlan(planData as WeeklyPlan);
      const { data: itemData } = await supabase.from('plan_items').select('*').eq('plan_id', planData.id).order('page_num').order('s_no');
      setItems(itemData ?? []);
    }
    const { data: report } = await supabase.from('weekly_reports').select('*').eq('user_id', profile.id).eq('week_start_date', currentWeek).maybeSingle();
    if (report) setExistingReport(report as WeeklyReport);
    setPlanLoading(false);
  }, [profile.id, currentWeek]);

  useEffect(() => { if (tab === 'my_plan') { loadPlan(); setCurrentPage(1); } }, [loadPlan, tab]);

  useEffect(() => {
    if (tab === 'users') { loadUsers(); }
  }, [tab]);

  const loadUsers = async () => {
    setUsersLoading(true);
    const [{ data: u }, { data: d }] = await Promise.all([
      supabase.from('profiles').select('*').order('full_name'),
      supabase.from('departments').select('*').order('name'),
    ]);
    setUsers(u ?? []); setDepartments(d ?? []);
    setUsersLoading(false);
  };

  const handleItemChange = (id: string, field: keyof PlanItem, value: string | boolean) => {
    setItems(prev => {
      const updated = prev.map(item => item.id === id ? { ...item, [field]: value } : item);
      const updatedItem = updated.find(i => i.id === id);
      if (updatedItem) {
        const existing = debounceTimers.current.get(id);
        if (existing) clearTimeout(existing);
        const timer = setTimeout(() => { saveItemToDb(updatedItem); debounceTimers.current.delete(id); }, 800);
        debounceTimers.current.set(id, timer);
      }
      return updated;
    });
  };

  const handleToggleComplete = async (id: string, value: boolean) => {
    setItems(prev => prev.map(item => item.id === id ? { ...item, is_completed: value } : item));
    await supabase.from('plan_items').update({ is_completed: value }).eq('id', id);
  };

  const saveAllNow = async () => {
    if (!plan || items.length === 0) return;
    setSaveState('saving');
    debounceTimers.current.forEach(t => clearTimeout(t)); debounceTimers.current.clear();
    const results = await Promise.all(items.map(item =>
      supabase.from('plan_items').update({
        a_epie: item.a_epie, preparation: item.preparation, principle: item.principle,
        plan_col: item.plan_col, perform: item.perform, productivity: item.productivity,
        profit_impl: item.profit_impl, pragmatism: item.pragmatism, persistence: item.persistence,
        profit_eval: item.profit_eval, is_completed: item.is_completed,
      }).eq('id', item.id)
    ));
    setSaveState(results.some(r => r.error) ? 'error' : 'saved');
    setTimeout(() => setSaveState('idle'), 2500);
  };

  const createPlan = async () => {
    setCreating(true);
    const { data: newPlan, error } = await supabase.from('weekly_plans').insert({ user_id: profile.id, week_start_date: currentWeek }).select().single();
    if (error || !newPlan) { setCreating(false); return; }
    const { data: inserted } = await supabase.from('plan_items').insert(WEEK_DAYS_CONFIG.map(cfg => buildEmptyItem(newPlan.id, cfg.day, 1, 1))).select();
    setPlan(newPlan as WeeklyPlan); setItems(inserted ?? []);
    setCreating(false);
  };

  const addRowForDay = async (day: string) => {
    if (!plan) return;
    const dayItems = items.filter(i => i.day_of_week === day && i.page_num === currentPage);
    const nextSNo = dayItems.length > 0 ? Math.max(...dayItems.map(i => i.s_no)) + 1 : 1;
    const { data, error } = await supabase.from('plan_items').insert(buildEmptyItem(plan.id, day, nextSNo, currentPage)).select().single();
    if (!error && data) setItems(prev => [...prev, data]);
  };

  const removeRowForDay = async (day: string) => {
    if (!plan) return;
    const dayItems = items.filter(i => i.day_of_week === day && i.page_num === currentPage);
    if (dayItems.length === 0) return;
    const last = dayItems.reduce((a, b) => b.s_no > a.s_no ? b : a);
    const { error } = await supabase.from('plan_items').delete().eq('id', last.id);
    if (!error) setItems(prev => prev.filter(i => i.id !== last.id));
  };

  const addPage = async () => {
    if (!plan) return;
    const nextPage = Math.max(...items.map(i => i.page_num), 0) + 1;
    const { data, error } = await supabase.from('plan_items').insert(WEEK_DAYS_CONFIG.map(cfg => buildEmptyItem(plan.id, cfg.day, 1, nextPage))).select();
    if (!error && data) { setItems(prev => [...prev, ...data]); setCurrentPage(nextPage); }
  };

  const removePage = async (page: number) => {
    const ids = items.filter(i => i.page_num === page).map(i => i.id);
    if (ids.length === 0) return;
    await supabase.from('plan_items').delete().in('id', ids);
    const remaining = items.filter(i => i.page_num !== page);
    setItems(remaining);
    const remPages = Array.from(new Set(remaining.map(i => i.page_num))).sort((a,b) => a-b);
    setCurrentPage(remPages[remPages.length - 1] ?? 1);
  };

  const handleSWOTSubmit = async (data: any) => {
    const { data: saved, error } = await supabase.from('weekly_reports').upsert(
      { user_id: profile.id, week_start_date: currentWeek, ...data, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,week_start_date' }
    ).select().single();
    if (!error && saved) { setExistingReport(saved as WeeklyReport); setShowSWOTModal(false); setShowReportModal(true); }
  };

  const saveUser = async () => {
    if (!editUser) return;
    setEditLoading(true);
    const selectedDept = departments.find(d => d.id === editDeptId);
    const { error } = await supabase.from('profiles').update({
      full_name: editFullName.trim(), role: editRole,
      department_id: editDeptId || null,
      department: selectedDept?.name ?? editUser.department,
    }).eq('id', editUser.id);
    if (error) setUserMsg({ type: 'error', text: error.message });
    else { setUserMsg({ type: 'success', text: 'User updated.' }); setEditUser(null); loadUsers(); setTimeout(() => setUserMsg(null), 4000); }
    setEditLoading(false);
  };

  const pages = Array.from(new Set(items.map(i => i.page_num))).sort((a, b) => a - b);
  const isCurrentWeek = currentWeek === getMondayOfWeek(today);
  const dayStats = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(day => {
    const dayItems = items.filter(i => i.day_of_week === day);
    return { day, total: dayItems.length, completed: dayItems.filter(i => i.is_completed).length, percentage: dayItems.length > 0 ? Math.round((dayItems.filter(i => i.is_completed).length / dayItems.length) * 100) : 0 };
  });
  const filteredUsers = users.filter(u => {
    const matchSearch = !search || u.full_name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase());
    const matchDept = !deptFilter || u.department?.toLowerCase() === deptFilter.toLowerCase();
    return matchSearch && matchDept;
  });
  const roleBadge = (role: UserRole) => {
    const colors: Record<UserRole, string> = {
      ceo: 'bg-yellow-100 text-yellow-800', it_admin: 'bg-red-100 text-red-800',
      manager: 'bg-blue-100 text-blue-800', hr: 'bg-purple-100 text-purple-800',
      ceo_office_head: 'bg-amber-100 text-amber-800', strategic_advisor: 'bg-teal-100 text-teal-800',
      employee: 'bg-gray-100 text-gray-700',
    };
    return <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${colors[role]}`}>{ROLE_LABELS[role]}</span>;
  };

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'my_plan', label: 'My Plan', icon: <ClipboardList size={15} /> },
    { key: 'all_plans', label: 'All Plans', icon: <Users size={15} /> },
    { key: 'resource', label: 'Resources', icon: <DollarSign size={15} /> },
    { key: 'sales', label: 'Sales', icon: <TrendingUp size={15} /> },
    { key: 'ranking', label: 'Rankings', icon: <Award size={15} /> },
    { key: 'users', label: 'Manage Users', icon: <UserCog size={15} /> },
  ];

  return (
    <div className="space-y-5">
      <MotivationalBanner profile={profile} canEdit={['hr','ceo_office_head','strategic_advisor'].includes(profile.role)} />

      <div className="flex border-b border-gray-200 overflow-x-auto">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-4 py-3 text-sm font-semibold border-b-2 transition-colors -mb-px whitespace-nowrap ${tab === t.key ? 'border-green-600 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t.icon} <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>

      {tab === 'all_plans' && <PlanViewer viewerProfile={profile} viewerRole={profile.role} />}
      {tab === 'resource' && <PlanViewer viewerProfile={profile} viewerRole={profile.role} defaultViewMode="resource" />}
      {tab === 'sales' && <SalesDashboard profile={profile} />}
      {tab === 'ranking' && <PerformanceRanking viewerProfile={profile} />}

      {tab === 'users' && (
        <div className="space-y-4">
          {userMsg && (
            <div className={`flex items-center gap-2 p-3 rounded-lg text-sm border ${userMsg.type === 'success' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
              {userMsg.type === 'success' ? <CheckCircle2 size={14} /> : null} {userMsg.text}
            </div>
          )}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-40">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input type="text" placeholder="Search users…" value={search} onChange={e => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-400" />
            </div>
            <div className="relative">
              <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)}
                className="appearance-none border border-gray-200 rounded-lg px-3 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-green-400 bg-white">
                <option value="">All departments</option>
                {departments.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}
              </select>
              <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            {usersLoading ? <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-green-600" /></div> : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">User</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Dept</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Role</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {filteredUsers.map(u => (
                      <tr key={u.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-green-700 text-white flex items-center justify-center text-xs font-bold shrink-0">{u.full_name.charAt(0).toUpperCase()}</div>
                            <div><p className="font-semibold text-gray-800">{u.full_name}</p><p className="text-xs text-gray-500">{u.email}</p></div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-600 text-sm">{u.department || '—'}</td>
                        <td className="px-4 py-3">{roleBadge(u.role)}</td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => { setEditUser(u); setEditRole(u.role); setEditDeptId(u.department_id ?? ''); setEditFullName(u.full_name); }}
                            className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-500"><Edit2 size={14} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'my_plan' && (
        <div className="space-y-5">
          {ceoComment && (
            <div className="rounded-lg border-l-4 border-blue-600 bg-blue-50 p-4">
              <h3 className="text-sm font-bold text-blue-800 mb-1">CEO Feedback</h3>
              <p className="text-gray-700 text-sm whitespace-pre-wrap">{ceoComment}</p>
            </div>
          )}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="bg-gradient-to-r from-green-800 to-green-700 px-4 py-2 flex items-center justify-between">
              <span className="text-green-200 text-xs font-medium uppercase tracking-wide flex items-center gap-1.5"><Calendar size={13} /> Week Navigation</span>
              {isCurrentWeek && <span className="bg-yellow-500 text-white text-xs font-bold px-2.5 py-0.5 rounded-full">CURRENT WEEK</span>}
            </div>
            <div className="flex items-stretch">
              <button onClick={() => setCurrentWeek(addWeeks(currentWeek, -1))} className="flex flex-col items-center justify-center h-20 w-16 bg-green-50 hover:bg-green-100 border-r border-gray-100 text-green-700 transition-colors group shrink-0">
                <ChevronLeft size={28} className="group-hover:scale-110 transition-transform" />
                <span className="text-xs text-green-600 font-medium">Prev</span>
              </button>
              <div className="flex-1 text-center px-4 flex flex-col items-center justify-center">
                <p className="text-lg font-bold text-gray-800">{formatWeekLabel(currentWeek)}</p>
                <p className="text-xs text-gray-500 mt-0.5">Submit weekly plan to CEO</p>
              </div>
              <button onClick={() => setCurrentWeek(addWeeks(currentWeek, 1))} className="flex flex-col items-center justify-center h-20 w-16 bg-green-50 hover:bg-green-100 border-l border-gray-100 text-green-700 transition-colors group shrink-0">
                <ChevronRight size={28} className="group-hover:scale-110 transition-transform" />
                <span className="text-xs text-green-600 font-medium">Next</span>
              </button>
            </div>
          </div>

          {planLoading && <div className="flex justify-center py-16"><Loader2 size={28} className="animate-spin text-green-600" /></div>}

          {!planLoading && !plan && (
            <div className="bg-white rounded-2xl shadow-sm border border-dashed border-green-300 p-14 text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-2xl mb-5"><Calendar size={28} className="text-green-600" /></div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">No Plan for This Week</h3>
              <p className="text-gray-500 text-sm mb-7">Create your weekly plan and submit it to the CEO.</p>
              <button onClick={createPlan} disabled={creating} className="inline-flex items-center gap-2.5 bg-yellow-500 hover:bg-yellow-600 text-white font-bold px-8 py-3 rounded-xl shadow-lg text-sm transition-colors">
                {creating ? <Loader2 size={16} className="animate-spin" /> : <PlusCircle size={16} />}
                {creating ? 'Creating…' : 'Create Weekly Plan'}
              </button>
            </div>
          )}

          {!planLoading && plan && (
            <>
              {pages.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1">
                    <button onClick={() => { const idx = pages.indexOf(currentPage); if (idx > 0) setCurrentPage(pages[idx-1]); }} disabled={pages.indexOf(currentPage) === 0}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-50 text-green-700 text-sm font-semibold disabled:opacity-40 border border-green-200">
                      <ChevronLeft size={16} /> Prev
                    </button>
                    <div className="flex gap-1 mx-2">
                      {pages.map(p => <button key={p} onClick={() => setCurrentPage(p)} className={`w-8 h-8 rounded-lg text-xs font-bold ${p === currentPage ? 'bg-yellow-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>{p}</button>)}
                    </div>
                    <button onClick={() => { const idx = pages.indexOf(currentPage); if (idx < pages.length-1) setCurrentPage(pages[idx+1]); }} disabled={pages.indexOf(currentPage) === pages.length-1}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-50 text-green-700 text-sm font-semibold disabled:opacity-40 border border-green-200">
                      Next <ChevronRight size={16} />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={addPage} className="text-xs font-medium text-green-700 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-green-50"><PlusCircle size={13} /> Add Page</button>
                    {pages.length > 1 && <button onClick={() => removePage(currentPage)} className="text-xs font-medium text-red-500 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-red-50"><Trash2 size={13} /> Remove</button>}
                  </div>
                </div>
              )}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <WeeklyPlanTable items={items} weekStart={currentWeek} employeeName={profile.full_name} department={profile.department ?? ''} readOnly={false}
                  onItemChange={handleItemChange} onToggleComplete={handleToggleComplete}
                  onPasteRows={async (day, rows) => {
                    if (!plan) return;
                    const dayItems = items.filter(i => i.day_of_week === day && i.page_num === currentPage);
                    let nextSNo = dayItems.length > 0 ? Math.max(...dayItems.map(i => i.s_no)) + 1 : 1;
                    const toInsert = rows.map(row => ({ ...buildEmptyItem(plan.id, day, nextSNo++, currentPage), ...row }));
                    const { data, error } = await supabase.from('plan_items').insert(toInsert).select();
                    if (!error && data) setItems(prev => [...prev, ...data]);
                  }}
                  currentPage={currentPage}
                />
                <div className="px-4 py-3 bg-gray-50 border-t border-gray-100">
                  <p className="text-xs text-gray-500 font-medium mb-2">Adjust rows:</p>
                  <div className="flex flex-wrap gap-2">
                    {WEEK_DAYS_CONFIG.map(({ day }) => (
                      <div key={day} className="flex items-center bg-white border border-gray-200 rounded-lg overflow-hidden">
                        <button onClick={() => removeRowForDay(day)} className="text-xs px-2.5 py-1.5 border-r bg-gray-50 hover:bg-gray-100 text-gray-500">-</button>
                        <button onClick={() => addRowForDay(day)} className="text-xs px-3 py-1.5 bg-yellow-50 text-yellow-800 hover:bg-yellow-100">+ {day.slice(0,3)}</button>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="px-4 py-3 bg-green-50 border-t border-green-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-green-700">
                    <CheckCircle2 size={13} /> Auto-saved
                    {saveState === 'saving' && <span className="flex items-center gap-1 text-yellow-600"><Loader2 size={12} className="animate-spin" /> Saving…</span>}
                    {saveState === 'saved' && <span className="flex items-center gap-1 text-green-600"><Cloud size={12} /> Saved</span>}
                    {saveState === 'error' && <span className="flex items-center gap-1 text-red-600"><CloudOff size={12} /> Failed</span>}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button onClick={saveAllNow} disabled={saveState === 'saving'}
                      className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm shadow ${saveState === 'saved' ? 'bg-green-500 text-white' : 'bg-green-700 hover:bg-green-800 text-white'}`}>
                      {saveState === 'saving' ? <><Loader2 size={14} className="animate-spin" /> Saving…</> : saveState === 'saved' ? <><CheckCircle2 size={14} /> Saved!</> : <><Save size={14} /> Save</>}
                    </button>
                    <button onClick={() => { saveAllNow(); if (existingReport) setShowReportModal(true); else setShowSWOTModal(true); }}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm bg-slate-700 hover:bg-slate-800 text-white shadow">
                      <FileBarChart size={14} /> {existingReport ? 'View Report' : 'Submit Report'}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          <SWOTModal isOpen={showSWOTModal} onClose={() => setShowSWOTModal(false)} onSubmit={handleSWOTSubmit}
            employeeName={profile.full_name} weekLabel={formatWeekLabel(currentWeek)} existing={existingReport} />
          {existingReport && (
            <ReportModal isOpen={showReportModal} onClose={() => setShowReportModal(false)}
              report={existingReport} employeeName={profile.full_name} department={profile.department ?? ''}
              weekLabel={formatWeekLabel(currentWeek)} weekStart={currentWeek} dayStats={dayStats}
              totalTasks={items.length} completedTasks={items.filter(i => i.is_completed).length}
              onEdit={() => { setShowReportModal(false); setShowSWOTModal(true); }} />
          )}
        </div>
      )}

      {/* Edit User Modal */}
      {editUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-gradient-to-r from-green-800 to-green-700 px-6 py-4 flex items-center justify-between">
              <h3 className="text-white font-bold flex items-center gap-2"><UserCog size={18} /> Edit User</h3>
              <button onClick={() => setEditUser(null)} className="text-green-200 hover:text-white"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Full Name</label>
                <input value={editFullName} onChange={e => setEditFullName(e.target.value)} className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Role</label>
                <select value={editRole} onChange={e => setEditRole(e.target.value as UserRole)} className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white">
                  {(Object.keys(ROLE_LABELS) as UserRole[]).map(r => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Department</label>
                <select value={editDeptId} onChange={e => setEditDeptId(e.target.value)} className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white">
                  <option value="">No department</option>
                  {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setEditUser(null)} className="flex-1 px-4 py-2.5 border border-gray-200 rounded-lg text-sm font-semibold text-gray-600 hover:bg-gray-50">Cancel</button>
                <button onClick={saveUser} disabled={editLoading} className="flex-1 flex items-center justify-center gap-2 bg-green-700 hover:bg-green-800 text-white font-semibold px-4 py-2.5 rounded-lg text-sm">
                  {editLoading ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
