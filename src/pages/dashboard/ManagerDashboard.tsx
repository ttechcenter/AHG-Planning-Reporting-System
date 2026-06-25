import React, { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { Profile, WeeklyPlan, PlanItem, WeeklyReport } from '../../types';
import PlanViewer from '../../components/dashboard/PlanViewer';
import SalesDashboard from '../../components/dashboard/SalesDashboard';
import PerformanceRanking from '../../components/dashboard/PerformanceRanking';
import MotivationalBanner from '../../components/dashboard/MotivationalBanner';
import SWOTModal from '../../components/modals/SWOTModal';
import ReportModal from '../../components/modals/ReportModal';
import WeeklyPlanTable, { formatPlanAsText, formatWeekRange } from '../../components/dashboard/WeeklyPlanTable';
import {
  Users, BarChart3, DollarSign, ClipboardList, ChevronLeft, ChevronRight,
  Calendar, PlusCircle, Save, Loader2, CloudOff, Cloud, CheckCircle2,
  FileBarChart, Send, Trash2, TrendingUp,
} from 'lucide-react';
import { getMondayOfWeek, addWeeks, formatWeekLabel } from '../../lib/dateUtils';

interface ManagerDashboardProps {
  profile: Profile;
}

type Tab = 'my_plan' | 'team_plans' | 'resource' | 'sales' | 'ranking';

const WEEK_DAYS_CONFIG = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(d => ({ day: d }));

function buildEmptyItem(planId: string, day: string, sNo: number, pageNum: number): Omit<PlanItem,'id'> {
  return { plan_id: planId, s_no: sNo, day_of_week: day, page_num: pageNum, a_epie:'', preparation:'', principle:'', plan_col:'', perform:'', productivity:'', profit_impl:'', pragmatism:'', persistence:'', profit_eval:'', is_completed: false };
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export default function ManagerDashboard({ profile }: ManagerDashboardProps) {
  const [tab, setTab] = useState<Tab>('my_plan');
  const today = new Date();
  const [currentWeek, setCurrentWeek] = useState(getMondayOfWeek(today));
  const [plan, setPlan] = useState<WeeklyPlan | null>(null);
  const [items, setItems] = useState<PlanItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [currentPage, setCurrentPage] = useState(1);
  const [showSWOTModal, setShowSWOTModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [existingReport, setExistingReport] = useState<WeeklyReport | null>(null);
  const [ceoComment, setCEOComment] = useState('');
  const debounceTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const saveItemToDb = useCallback(async (item: PlanItem) => {
    setSaveState('saving');
    const { error: err } = await supabase.from('plan_items').update({
      a_epie: item.a_epie, preparation: item.preparation, principle: item.principle,
      plan_col: item.plan_col, perform: item.perform, productivity: item.productivity,
      profit_impl: item.profit_impl, pragmatism: item.pragmatism, persistence: item.persistence,
      profit_eval: item.profit_eval, is_completed: item.is_completed,
    }).eq('id', item.id);
    setSaveState(err ? 'error' : 'saved');
    if (!err) setTimeout(() => setSaveState('idle'), 2000);
  }, []);

  const loadPlan = useCallback(async () => {
    setLoading(true);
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
    setLoading(false);
  }, [profile.id, currentWeek]);

  useEffect(() => { if (tab === 'my_plan') { loadPlan(); setCurrentPage(1); } }, [loadPlan, tab]);

  const createPlan = async () => {
    setCreating(true);
    const { data: newPlan, error } = await supabase.from('weekly_plans').insert({ user_id: profile.id, week_start_date: currentWeek }).select().single();
    if (error || !newPlan) { setCreating(false); return; }
    const { data: inserted } = await supabase.from('plan_items').insert(WEEK_DAYS_CONFIG.map((cfg) => buildEmptyItem(newPlan.id, cfg.day, 1, 1))).select();
    setPlan(newPlan as WeeklyPlan);
    setItems(inserted ?? []);
    setCreating(false);
  };

  const handleItemChange = (id: string, field: keyof PlanItem, value: string | boolean) => {
    setItems((prev) => {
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
    debounceTimers.current.forEach(t => clearTimeout(t));
    debounceTimers.current.clear();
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
    const remPages = Array.from(new Set(remaining.map(i => i.page_num))).sort((a, b) => a - b);
    setCurrentPage(remPages[remPages.length - 1] ?? 1);
  };

  const handlePasteRows = async (day: string, rows: Partial<Record<string, string>>[]) => {
    if (!plan) return;
    const dayItems = items.filter(i => i.day_of_week === day && i.page_num === currentPage);
    let nextSNo = dayItems.length > 0 ? Math.max(...dayItems.map(i => i.s_no)) + 1 : 1;
    const toInsert = rows.map(row => ({ ...buildEmptyItem(plan.id, day, nextSNo++, currentPage), ...row }));
    const { data, error } = await supabase.from('plan_items').insert(toInsert).select();
    if (!error && data) setItems(prev => [...prev, ...data]);
  };

  const handleSWOTSubmit = async (data: any) => {
    const reportData = { user_id: profile.id, week_start_date: currentWeek, ...data, updated_at: new Date().toISOString() };
    const { data: saved, error } = await supabase.from('weekly_reports').upsert(reportData, { onConflict: 'user_id,week_start_date' }).select().single();
    if (!error && saved) { setExistingReport(saved as WeeklyReport); setShowSWOTModal(false); setShowReportModal(true); }
  };

  const handleReportClick = async () => {
    await saveAllNow();
    if (existingReport) setShowReportModal(true);
    else setShowSWOTModal(true);
  };

  const handleDownload = () => {
    const text = formatPlanAsText(items, currentWeek, profile.full_name, profile.department ?? '');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Manager-Plan-${formatWeekRange(currentWeek)}.txt`;
    document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
  };

  const pages = Array.from(new Set(items.map(i => i.page_num))).sort((a, b) => a - b);
  const isCurrentWeek = currentWeek === getMondayOfWeek(today);
  const dayStats = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(day => {
    const dayItems = items.filter(i => i.day_of_week === day);
    const total = dayItems.length;
    const completed = dayItems.filter(i => i.is_completed).length;
    return { day, total, completed, percentage: total > 0 ? Math.round((completed / total) * 100) : 0 };
  });

  const tabs = [
    { key: 'my_plan', label: 'My Weekly Plan', icon: <ClipboardList size={15} /> },
    { key: 'team_plans', label: 'Team Plans', icon: <Users size={15} /> },
    { key: 'resource', label: 'Financial Resources', icon: <DollarSign size={15} /> },
    { key: 'sales', label: 'Sales', icon: <TrendingUp size={15} /> },
    { key: 'ranking', label: 'Rankings', icon: <TrendingUp size={15} /> },
  ];

  return (
    <div className="space-y-6">
      <MotivationalBanner profile={profile} canEdit={profile.role === 'manager'} />
      <div className="flex border-b border-gray-200 overflow-x-auto">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key as Tab)}
            className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-colors -mb-px whitespace-nowrap ${tab === t.key ? 'border-green-600 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {tab === 'team_plans' && (
        <PlanViewer viewerProfile={profile} viewerRole={profile.role} filterDepartment={profile.department || undefined} />
      )}

      {tab === 'resource' && (
        <PlanViewer viewerProfile={profile} viewerRole={profile.role} filterDepartment={profile.department || undefined} defaultViewMode="resource" />
      )}

      {tab === 'sales' && (
        <SalesDashboard profile={profile} />
      )}

      {tab === 'ranking' && (
        <PerformanceRanking viewerProfile={profile} filterDepartment={profile.department || undefined} />
      )}

      {tab === 'my_plan' && (
        <div className="space-y-5">
          {ceoComment && (
            <div className="rounded-lg border-l-4 border-blue-600 bg-blue-50 p-4 shadow">
              <h3 className="text-sm font-bold text-blue-800 mb-1">CEO Feedback</h3>
              <p className="text-gray-700 text-sm whitespace-pre-wrap">{ceoComment}</p>
            </div>
          )}

          {/* Week nav */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="bg-gradient-to-r from-green-800 to-green-700 px-4 py-2 flex items-center justify-between">
              <span className="text-green-200 text-xs font-medium uppercase tracking-wide flex items-center gap-1.5"><Calendar size={13} /> Week Navigation</span>
              {isCurrentWeek && <span className="bg-orange-500 text-white text-xs font-bold px-2.5 py-0.5 rounded-full">CURRENT WEEK</span>}
            </div>
            <div className="flex items-stretch">
              <button onClick={() => setCurrentWeek(addWeeks(currentWeek, -1))} className="flex flex-col items-center justify-center h-20 w-16 bg-green-50 hover:bg-green-100 border-r border-gray-100 text-green-700 transition-colors group shrink-0">
                <ChevronLeft size={28} className="group-hover:scale-110 transition-transform" />
                <span className="text-xs text-green-600 font-medium">Prev</span>
              </button>
              <div className="flex-1 text-center px-4 flex flex-col items-center justify-center">
                <p className="text-lg font-bold text-gray-800">{formatWeekLabel(currentWeek)}</p>
                <p className="text-xs text-gray-500 mt-0.5">Submit your weekly plan to the CEO</p>
              </div>
              <button onClick={() => setCurrentWeek(addWeeks(currentWeek, 1))} className="flex flex-col items-center justify-center h-20 w-16 bg-green-50 hover:bg-green-100 border-l border-gray-100 text-green-700 transition-colors group shrink-0">
                <ChevronRight size={28} className="group-hover:scale-110 transition-transform" />
                <span className="text-xs text-green-600 font-medium">Next</span>
              </button>
            </div>
          </div>

          {loading && <div className="flex justify-center py-16"><Loader2 size={28} className="animate-spin text-green-600" /></div>}

          {!loading && !plan && (
            <div className="bg-white rounded-2xl shadow-sm border border-dashed border-green-300 p-14 text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-2xl mb-5"><Calendar size={28} className="text-green-600" /></div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">No Plan for This Week</h3>
              <p className="text-gray-500 text-sm mb-7">Create your weekly plan and submit it to the CEO.</p>
              <button onClick={createPlan} disabled={creating} className="inline-flex items-center gap-2.5 bg-orange-500 hover:bg-orange-600 text-white font-bold px-8 py-3 rounded-xl transition-colors shadow-lg text-sm">
                {creating ? <Loader2 size={16} className="animate-spin" /> : <PlusCircle size={16} />}
                {creating ? 'Creating…' : 'Create Weekly Plan'}
              </button>
            </div>
          )}

          {!loading && plan && (
            <>
              {pages.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1">
                    <button onClick={() => { const idx = pages.indexOf(currentPage); if (idx > 0) setCurrentPage(pages[idx-1]); }} disabled={pages.indexOf(currentPage) === 0}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-50 hover:bg-green-100 text-green-700 text-sm font-semibold disabled:opacity-40 border border-green-200">
                      <ChevronLeft size={16} /> Previous
                    </button>
                    <div className="flex items-center gap-1 mx-2">
                      {pages.map(p => (
                        <button key={p} onClick={() => setCurrentPage(p)}
                          className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${p === currentPage ? 'bg-orange-500 text-white shadow' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>{p}</button>
                      ))}
                    </div>
                    <button onClick={() => { const idx = pages.indexOf(currentPage); if (idx < pages.length-1) setCurrentPage(pages[idx+1]); }} disabled={pages.indexOf(currentPage) === pages.length-1}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-50 hover:bg-green-100 text-green-700 text-sm font-semibold disabled:opacity-40 border border-green-200">
                      Next <ChevronRight size={16} />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={addPage} className="text-xs font-medium text-green-700 hover:text-green-900 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-green-50"><PlusCircle size={13} /> Add Page</button>
                    {pages.length > 1 && <button onClick={() => removePage(currentPage)} className="text-xs font-medium text-red-500 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-red-50"><Trash2 size={13} /> Remove Page</button>}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <WeeklyPlanTable
                  items={items} weekStart={currentWeek} employeeName={profile.full_name}
                  department={profile.department ?? ''} readOnly={false}
                  onItemChange={handleItemChange} onToggleComplete={handleToggleComplete}
                  onPasteRows={handlePasteRows} currentPage={currentPage}
                />

                <div className="px-4 py-3 bg-gray-50 border-t border-gray-100">
                  <p className="text-xs text-gray-500 font-medium mb-2">Adjust rows per day:</p>
                  <div className="flex flex-wrap gap-2">
                    {WEEK_DAYS_CONFIG.map(({ day }) => (
                      <div key={day} className="flex items-center bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
                        <button onClick={() => removeRowForDay(day)} className="text-xs font-medium px-2.5 py-1.5 border-r border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-500">-</button>
                        <button onClick={() => addRowForDay(day)} className={`text-xs font-medium px-3 py-1.5 transition-colors ${day === 'Saturday' ? 'bg-green-50 text-green-800 hover:bg-green-100' : 'bg-orange-50 text-orange-800 hover:bg-orange-100'}`}>+ {day.slice(0, 3)}</button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="px-4 py-3 bg-green-50 border-t border-green-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-green-700">
                    <CheckCircle2 size={13} />
                    <span>Auto-saved · Submit weekly to CEO</span>
                    {saveState === 'saving' && <span className="flex items-center gap-1 text-orange-600"><Loader2 size={12} className="animate-spin" /> Saving…</span>}
                    {saveState === 'saved' && <span className="flex items-center gap-1 text-green-600"><Cloud size={12} /> Saved</span>}
                    {saveState === 'error' && <span className="flex items-center gap-1 text-red-600"><CloudOff size={12} /> Failed</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={saveAllNow} disabled={saveState === 'saving'}
                      className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all shadow ${saveState === 'saved' ? 'bg-green-500 text-white' : 'bg-green-700 hover:bg-green-800 text-white'}`}>
                      {saveState === 'saving' ? <><Loader2 size={14} className="animate-spin" /> Saving…</> : saveState === 'saved' ? <><CheckCircle2 size={14} /> Saved!</> : <><Save size={14} /> Save</>}
                    </button>
                    <button onClick={handleDownload} className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm bg-blue-500 hover:bg-blue-600 text-white shadow">Download</button>
                    <button onClick={handleReportClick} className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm bg-slate-700 hover:bg-slate-800 text-white shadow">
                      <FileBarChart size={14} /> {existingReport ? 'View Report' : 'Submit Report'}
                    </button>
                    <button onClick={() => window.open(`https://t.me/share/url?text=${encodeURIComponent(formatPlanAsText(items, currentWeek, profile.full_name, profile.department ?? ''))}`, '_blank')}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm bg-sky-500 hover:bg-sky-600 text-white shadow">
                      <Send size={14} /> Send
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
    </div>
  );
}
