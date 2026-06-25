import React, { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { Profile, SalesCategory, DailySale } from '../../types';
import {
  PieChart, Pie, Cell, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
  TrendingUp, Plus, Trash2, Edit2, Save, X, Loader2, DollarSign,
  BarChart3, PieChart as PieIcon, CheckCircle2, AlertCircle,
  Download, Calendar, ChevronDown,
} from 'lucide-react';
import {
  getMondayOfWeek, addWeeks, formatWeekLabel, toDateStr, addDays,
  formatWeekLabelWithEthiopic, getDatesInRange, getWeekStartsInMonth,
} from '../../lib/dateUtils';

interface SalesDashboardProps {
  profile: Profile;
  canManageCategories?: boolean;
}

type TimeMode = 'daily' | 'weekly' | 'monthly' | 'range';
type ChartMode = 'pie' | 'area' | 'bar';

const CHART_COLORS = [
  '#10b981','#3b82f6','#d4af37','#ef4444','#8b5cf6',
  '#06b6d4','#f97316','#ec4899','#84cc16','#14b8a6',
];

export default function SalesDashboard({ profile, canManageCategories = false }: SalesDashboardProps) {
  const today = toDateStr(new Date());
  const [categories, setCategories] = useState<SalesCategory[]>([]);
  const [records, setRecords] = useState<DailySale[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);
  const [timeMode, setTimeMode] = useState<TimeMode>('weekly');
  const [chartMode, setChartMode] = useState<ChartMode>('pie');

  const [currentDate, setCurrentDate] = useState(today);
  const [currentWeek, setCurrentWeek] = useState(getMondayOfWeek(new Date()));
  const [currentMonth, setCurrentMonth] = useState({ year: new Date().getFullYear(), month: new Date().getMonth() + 1 });
  const [rangeFrom, setRangeFrom] = useState(addDays(today, -29));
  const [rangeTo, setRangeTo] = useState(today);

  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [entryMode, setEntryMode] = useState(false);
  const [entryCategory, setEntryCategory] = useState('');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryQty, setEntryQty] = useState('');
  const [entryNotes, setEntryNotes] = useState('');
  const [entryDate, setEntryDate] = useState(today);
  const [entrySaving, setEntrySaving] = useState(false);

  const [showCatForm, setShowCatForm] = useState(false);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catColor, setCatColor] = useState('#10b981');
  const [catUnit, setCatUnit] = useState('ETB');
  const [catSaving, setCatSaving] = useState(false);
  const [editCat, setEditCat] = useState<SalesCategory | null>(null);

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 4000);
  };

  const getActiveDates = useCallback((): string[] => {
    if (timeMode === 'daily') return [currentDate];
    if (timeMode === 'weekly') {
      return Array.from({ length: 7 }, (_, i) => addDays(currentWeek, i));
    }
    if (timeMode === 'monthly') {
      const { year, month } = currentMonth;
      const daysInMonth = new Date(year, month, 0).getDate();
      const firstDay = `${year}-${String(month).padStart(2,'0')}-01`;
      return Array.from({ length: daysInMonth }, (_, i) => addDays(firstDay, i));
    }
    return getDatesInRange(rangeFrom, rangeTo);
  }, [timeMode, currentDate, currentWeek, currentMonth, rangeFrom, rangeTo]);

  const loadData = useCallback(async () => {
    setLoading(true);
    const dates = getActiveDates();
    if (dates.length === 0) { setLoading(false); return; }
    const [{ data: cats }, { data: recs }] = await Promise.all([
      supabase.from('sales_categories').select('*').order('created_at'),
      supabase.from('daily_sales').select('*').in('sale_date', dates).order('sale_date'),
    ]);
    setCategories(cats ?? []);
    setRecords(recs ?? []);
    setLoading(false);
  }, [getActiveDates, refreshTick]); // refreshTick forces reload after mutations

  useEffect(() => { loadData(); }, [loadData]);

  // Real-time: auto-refresh when any user inserts/deletes a sale
  useEffect(() => {
    const channel = supabase
      .channel('sales_rt_' + profile.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'daily_sales' }, () => {
        setRefreshTick(t => t + 1);
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'daily_sales' }, () => {
        setRefreshTick(t => t + 1);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [profile.id]);

  const totalSales = records.reduce((s, r) => s + r.amount, 0);
  const totalQty = records.reduce((s, r) => s + (r.quantity ?? 0), 0);

  const buildPieData = () =>
    categories.map((cat, i) => ({
      name: cat.name,
      value: records.filter(r => r.category_id === cat.id).reduce((s, r) => s + r.amount, 0),
      color: cat.color || CHART_COLORS[i % CHART_COLORS.length],
    })).filter(d => d.value > 0);

  const buildTrendData = () => {
    const dates = getActiveDates();
    if (timeMode === 'daily') {
      return categories.map(cat => ({
        name: cat.name,
        value: records.filter(r => r.category_id === cat.id).reduce((s, r) => s + r.amount, 0),
        color: cat.color,
      }));
    }
    if (timeMode === 'weekly') {
      return dates.map(d => {
        const dayRecs = records.filter(r => r.sale_date === d);
        const entry: Record<string, any> = { label: new Date(d + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) };
        categories.forEach(cat => { entry[cat.name] = dayRecs.filter(r => r.category_id === cat.id).reduce((s, r) => s + r.amount, 0); });
        entry['Total'] = dayRecs.reduce((s, r) => s + r.amount, 0);
        return entry;
      });
    }
    if (timeMode === 'monthly') {
      return dates.map(d => {
        const dayRecs = records.filter(r => r.sale_date === d);
        const entry: Record<string, any> = { label: new Date(d + 'T00:00:00').getDate().toString() };
        categories.forEach(cat => { entry[cat.name] = dayRecs.filter(r => r.category_id === cat.id).reduce((s, r) => s + r.amount, 0); });
        return entry;
      });
    }
    const weeks: string[] = [];
    const allDates = getDatesInRange(rangeFrom, rangeTo);
    allDates.forEach(d => {
      const w = getMondayOfWeek(new Date(d + 'T00:00:00'));
      if (!weeks.includes(w)) weeks.push(w);
    });
    return weeks.map(w => {
      const weekDates = Array.from({ length: 7 }, (_, i) => addDays(w, i));
      const weekRecs = records.filter(r => weekDates.includes(r.sale_date));
      const entry: Record<string, any> = { label: formatWeekLabel(w).split(' – ')[0] };
      categories.forEach(cat => { entry[cat.name] = weekRecs.filter(r => r.category_id === cat.id).reduce((s, r) => s + r.amount, 0); });
      return entry;
    });
  };

  const pieData = buildPieData();
  const trendData = buildTrendData();

  const navLabel = () => {
    if (timeMode === 'daily') {
      const { ethiopic } = formatWeekLabelWithEthiopic(currentDate);
      const gcLabel = new Date(currentDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      return { main: gcLabel, sub: ethiopic };
    }
    if (timeMode === 'weekly') {
      const { gregorian, ethiopic } = formatWeekLabelWithEthiopic(currentWeek);
      return { main: gregorian, sub: ethiopic };
    }
    if (timeMode === 'monthly') {
      const d = new Date(currentMonth.year, currentMonth.month - 1, 1);
      return { main: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }), sub: '' };
    }
    return { main: `${rangeFrom} – ${rangeTo}`, sub: '' };
  };

  const navPrev = () => {
    if (timeMode === 'daily') setCurrentDate(addDays(currentDate, -1));
    else if (timeMode === 'weekly') setCurrentWeek(addWeeks(currentWeek, -1));
    else if (timeMode === 'monthly') setCurrentMonth(p => { const d = new Date(p.year, p.month - 2, 1); return { year: d.getFullYear(), month: d.getMonth() + 1 }; });
  };
  const navNext = () => {
    if (timeMode === 'daily') setCurrentDate(addDays(currentDate, 1));
    else if (timeMode === 'weekly') setCurrentWeek(addWeeks(currentWeek, 1));
    else if (timeMode === 'monthly') setCurrentMonth(p => { const d = new Date(p.year, p.month, 1); return { year: d.getFullYear(), month: d.getMonth() + 1 }; });
  };
  const navToday = () => {
    if (timeMode === 'daily') setCurrentDate(today);
    else if (timeMode === 'weekly') setCurrentWeek(getMondayOfWeek(new Date()));
    else if (timeMode === 'monthly') setCurrentMonth({ year: new Date().getFullYear(), month: new Date().getMonth() + 1 });
  };

  const submitSalesEntry = async () => {
    if (!entryCategory || !entryAmount) return;
    setEntrySaving(true);
    const { error } = await supabase.from('daily_sales').insert({
      category_id: entryCategory,
      user_id: profile.id,
      department_id: profile.department_id,
      department: profile.department,
      sale_date: entryDate,
      amount: parseFloat(entryAmount) || 0,
      quantity: parseFloat(entryQty) || 0,
      notes: entryNotes.trim(),
    });
    if (error) {
      showMsg('error', error.message);
    } else {
      const cat = categories.find(c => c.id === entryCategory);
      showMsg('success', `Sale for "${cat?.name}" recorded!`);
      setEntryCategory(''); setEntryAmount(''); setEntryQty(''); setEntryNotes('');
      setEntryMode(false);
      // Switch view to match the entered date so user immediately sees the new record
      if (timeMode === 'weekly') {
        setCurrentWeek(getMondayOfWeek(new Date(entryDate + 'T00:00:00')));
      } else if (timeMode === 'daily') {
        setCurrentDate(entryDate);
      }
      setRefreshTick(t => t + 1);
    }
    setEntrySaving(false);
  };

  const deleteRecord = async (id: string) => {
    await supabase.from('daily_sales').delete().eq('id', id);
    setRefreshTick(t => t + 1);
  };

  const saveCategory = async () => {
    if (!catName.trim()) return;
    setCatSaving(true);
    const payload = { name: catName.trim(), description: catDesc.trim(), color: catColor, unit: catUnit, created_by: profile.id };
    const { error } = editCat
      ? await supabase.from('sales_categories').update(payload).eq('id', editCat.id)
      : await supabase.from('sales_categories').insert(payload);
    if (error) showMsg('error', error.message);
    else {
      showMsg('success', editCat ? 'Category updated.' : 'Category added.');
      setCatName(''); setCatDesc(''); setCatColor('#10b981'); setCatUnit('ETB');
      setShowCatForm(false); setEditCat(null);
      setRefreshTick(t => t + 1);
    }
    setCatSaving(false);
  };

  const deleteCategory = async (id: string) => {
    if (!confirm('Delete this category and all its records?')) return;
    await supabase.from('sales_categories').delete().eq('id', id);
    setRefreshTick(t => t + 1);
  };

  const downloadReport = () => {
    const { main } = navLabel();
    const catBreakdown = categories.map(cat => {
      const total = records.filter(r => r.category_id === cat.id).reduce((s, r) => s + r.amount, 0);
      const qty = records.filter(r => r.category_id === cat.id).reduce((s, r) => s + (r.quantity ?? 0), 0);
      return { name: cat.name, total, qty };
    }).filter(c => c.total > 0).sort((a, b) => b.total - a.total);
    const topCat = catBreakdown[0];
    const avgDaily = timeMode !== 'daily' ? (totalSales / Math.max(getActiveDates().length, 1)) : totalSales;
    const deptBreakdown = Array.from(new Set(records.map(r => r.department).filter(Boolean))).map(dept => ({
      dept,
      total: records.filter(r => r.department === dept).reduce((s, r) => s + r.amount, 0),
    })).sort((a, b) => b.total - a.total);

    const aiInsights = [
      topCat ? `• Top category: "${topCat.name}" contributing ${Math.round((topCat.total / totalSales) * 100)}% of total revenue.` : '',
      avgDaily > 0 && timeMode !== 'daily' ? `• Average daily revenue: ${Math.round(avgDaily).toLocaleString()} ETB.` : '',
      deptBreakdown.length > 1 ? `• Lead department: "${deptBreakdown[0]?.dept}" with ${deptBreakdown[0]?.total.toLocaleString()} ETB.` : '',
      `• Total entries recorded: ${records.length} with ${totalQty.toLocaleString()} units.`,
      totalSales === 0 ? '• No sales recorded. Engage the team to begin tracking daily sales.' : '',
    ].filter(Boolean).join('\n');

    const report = `
═══════════════════════════════════════════════════════════════
          AFRICAN HOLDING GROUPS — SALES PERFORMANCE REPORT
═══════════════════════════════════════════════════════════════
Report Period : ${main}
Period Type   : ${timeMode.charAt(0).toUpperCase() + timeMode.slice(1)}
Generated On  : ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
Generated By  : ${profile.full_name} (${profile.role.replace(/_/g, ' ')})
Department    : ${profile.department || 'N/A'}
───────────────────────────────────────────────────────────────

EXECUTIVE SUMMARY
─────────────────
Total Revenue       : ${totalSales.toLocaleString()} ETB
Total Entries       : ${records.length}
Total Quantity      : ${totalQty.toLocaleString()} units
${timeMode !== 'daily' ? `Avg Daily Revenue   : ${Math.round(avgDaily).toLocaleString()} ETB` : ''}

SALES BY CATEGORY
─────────────────
${catBreakdown.length === 0 ? 'No sales data.' : catBreakdown.map((c, i) =>
  `${String(i + 1).padStart(2,'0')}. ${c.name.padEnd(25)} ${c.total.toLocaleString().padStart(15)} ETB   (${Math.round((c.total / totalSales) * 100)}%)${c.qty > 0 ? `   ${c.qty} units` : ''}`
).join('\n')}

${deptBreakdown.length > 0 ? `SALES BY DEPARTMENT\n───────────────────\n${deptBreakdown.map((d, i) => `${String(i+1).padStart(2,'0')}. ${d.dept.padEnd(25)} ${d.total.toLocaleString().padStart(15)} ETB   (${Math.round((d.total / totalSales) * 100)}%)`).join('\n')}\n` : ''}
AI PERFORMANCE ANALYSIS
───────────────────────
${aiInsights}

RECOMMENDATIONS
───────────────
${totalSales > 0 ? [
  topCat ? `1. Reinforce "${topCat.name}" — it is the primary revenue driver.` : '',
  `2. Maintain or exceed the ${Math.round(avgDaily).toLocaleString()} ETB daily average.`,
  `3. Share this report with department managers for alignment.`,
].filter(Boolean).join('\n') : '1. Begin tracking daily sales to unlock trend analysis.\n2. Define sales categories aligned with company revenue streams.'}

═══════════════════════════════════════════════════════════════
                    END OF REPORT
═══════════════════════════════════════════════════════════════
    `.trim();

    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AHG-Sales-${main.replace(/[^a-zA-Z0-9]/g, '_')}.txt`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-white border border-gray-200 rounded-xl shadow-xl p-3 text-xs min-w-32">
        <p className="font-bold text-gray-700 mb-2">{label}</p>
        {payload.map((p: any, i: number) => (
          <div key={i} className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full shrink-0" style={{ background: p.color }} />
            <span className="text-gray-600 truncate">{p.name}:</span>
            <span className="font-bold text-gray-800 ml-auto pl-2">{(p.value || 0).toLocaleString()}</span>
          </div>
        ))}
      </div>
    );
  };

  const { main, sub } = navLabel();
  const hasData = records.length > 0;

  return (
    <div className="space-y-5">
      {msg && (
        <div className={`flex items-center gap-2 p-3 rounded-lg text-sm border ${msg.type === 'success' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
          {msg.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          {msg.text}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-green-700 to-green-800 rounded-2xl p-5 text-white shadow-lg relative overflow-hidden">
          <div className="absolute -right-4 -bottom-4 w-20 h-20 bg-white/5 rounded-full" />
          <div className="flex items-center gap-2 mb-2 opacity-80"><DollarSign size={15} /><span className="text-sm font-medium">Total Revenue</span></div>
          <p className="text-3xl font-bold">{totalSales.toLocaleString()}</p>
          <p className="text-xs opacity-60 mt-1">ETB · {records.length} entries</p>
        </div>
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-5 text-white shadow-lg relative overflow-hidden">
          <div className="absolute -right-4 -bottom-4 w-20 h-20 bg-white/5 rounded-full" />
          <div className="flex items-center gap-2 mb-2 opacity-80"><BarChart3 size={15} /><span className="text-sm font-medium">Avg / Day</span></div>
          <p className="text-3xl font-bold">{timeMode !== 'daily' ? Math.round(totalSales / Math.max(getActiveDates().length, 1)).toLocaleString() : totalSales.toLocaleString()}</p>
          <p className="text-xs opacity-60 mt-1">ETB per day</p>
        </div>
        <div className="bg-gradient-to-br from-amber-500 to-yellow-600 rounded-2xl p-5 text-white shadow-lg relative overflow-hidden">
          <div className="absolute -right-4 -bottom-4 w-20 h-20 bg-white/5 rounded-full" />
          <div className="flex items-center gap-2 mb-2 opacity-80"><TrendingUp size={15} /><span className="text-sm font-medium">Categories Active</span></div>
          <p className="text-3xl font-bold">{pieData.length}</p>
          <p className="text-xs opacity-60 mt-1">of {categories.length} categories</p>
        </div>
      </div>

      {/* Time Mode + Navigation */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div className="flex bg-gray-100 rounded-xl p-1 gap-1">
            {(['daily','weekly','monthly','range'] as TimeMode[]).map(m => (
              <button key={m} onClick={() => setTimeMode(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${timeMode === m ? 'bg-white shadow text-green-700' : 'text-gray-500 hover:text-gray-700'}`}>
                {m}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex bg-gray-100 rounded-xl p-1 gap-1">
              {([['pie', <PieIcon size={13} />],['area', <TrendingUp size={13} />],['bar', <BarChart3 size={13} />]] as [ChartMode, React.ReactNode][]).map(([m, icon]) => (
                <button key={m} onClick={() => setChartMode(m)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${chartMode === m ? 'bg-white shadow text-green-700' : 'text-gray-500 hover:text-gray-700'}`}>
                  {icon} {m}
                </button>
              ))}
            </div>
            <button onClick={downloadReport} className="flex items-center gap-1.5 px-3 py-1.5 bg-green-700 hover:bg-green-800 text-white rounded-xl text-xs font-semibold transition-colors shadow">
              <Download size={13} /> Report
            </button>
          </div>
        </div>

        {timeMode !== 'range' ? (
          <div className="flex items-center gap-2">
            <button onClick={navPrev} className="p-2 rounded-lg hover:bg-gray-100 text-gray-600 transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7"/></svg>
            </button>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-gray-800 text-sm truncate">{main}</p>
              {sub && <p className="text-xs text-amber-700 font-medium mt-0.5">&#1365; {sub}</p>}
            </div>
            <button onClick={navNext} className="p-2 rounded-lg hover:bg-gray-100 text-gray-600 transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7"/></svg>
            </button>
            <button onClick={navToday} className="text-xs px-3 py-1.5 rounded-lg bg-green-50 text-green-700 hover:bg-green-100 font-semibold">Today</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-gray-500">From:</label>
              <input type="date" value={rangeFrom} max={rangeTo} onChange={e => setRangeFrom(e.target.value)}
                className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-400" />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-gray-500">To:</label>
              <input type="date" value={rangeTo} min={rangeFrom} max={today} onChange={e => setRangeTo(e.target.value)}
                className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-400" />
            </div>
          </div>
        )}
      </div>

      {/* Chart */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 size={28} className="animate-spin text-green-600" /></div>
        ) : !hasData ? (
          <div className="text-center py-16 text-gray-400">
            <BarChart3 size={36} className="mx-auto mb-3 opacity-30" />
            <p className="font-medium">No sales data for this period.</p>
            <p className="text-xs mt-1">Use the form below to record a sale.</p>
          </div>
        ) : (
          <>
            {chartMode === 'pie' && (
              <div className="flex flex-wrap items-center justify-center gap-6">
                <ResponsiveContainer width={280} height={280}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={65} outerRadius={115}
                      paddingAngle={3} dataKey="value"
                      isAnimationActive animationDuration={900} animationEasing="ease-out"
                      labelLine={false}
                      label={({ cx, cy, midAngle, innerRadius, outerRadius, value }) => {
                        if (value === 0 || totalSales === 0) return null;
                        const RADIAN = Math.PI / 180;
                        const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
                        const x = cx + radius * Math.cos(-midAngle * RADIAN);
                        const y = cy + radius * Math.sin(-midAngle * RADIAN);
                        const pct = Math.round((value / totalSales) * 100);
                        if (pct < 8) return null;
                        return <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" style={{ fontSize: 11, fontWeight: 700 }}>{pct}%</text>;
                      }}>
                      {pieData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} stroke="white" strokeWidth={2} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => [`${v.toLocaleString()} ETB`, '']} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2.5 flex-1 min-w-48">
                  {pieData.map((entry, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="w-3 h-3 rounded-full shrink-0 shadow" style={{ background: entry.color }} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-semibold text-gray-700 truncate">{entry.name}</span>
                          <span className="text-xs text-gray-400 ml-2">{Math.round((entry.value / totalSales) * 100)}%</span>
                        </div>
                        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(entry.value / totalSales) * 100}%`, background: entry.color }} />
                        </div>
                        <span className="text-xs font-bold text-gray-600">{entry.value.toLocaleString()} ETB</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {chartMode === 'area' && (
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={trendData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <defs>
                    {categories.map((cat, i) => (
                      <linearGradient key={cat.id} id={`ag-${i}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={cat.color || CHART_COLORS[i % CHART_COLORS.length]} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={cat.color || CHART_COLORS[i % CHART_COLORS.length]} stopOpacity={0} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#6b7280' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  {categories.map((cat, i) => (
                    <Area key={cat.id} type="monotone" dataKey={cat.name}
                      stroke={cat.color || CHART_COLORS[i % CHART_COLORS.length]}
                      fill={`url(#ag-${i})`} strokeWidth={2.5}
                      dot={{ r: 3 }} activeDot={{ r: 6 }}
                      isAnimationActive animationDuration={800}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            )}

            {chartMode === 'bar' && (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={trendData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#6b7280' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  {categories.map((cat, i) => (
                    <Bar key={cat.id} dataKey={cat.name}
                      fill={cat.color || CHART_COLORS[i % CHART_COLORS.length]}
                      radius={[4, 4, 0, 0]}
                      isAnimationActive animationDuration={700}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            )}
          </>
        )}
      </div>

      {/* Sales Entry Form */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-gray-800 flex items-center gap-2"><Plus size={16} className="text-green-700" /> Record Daily Sale</h3>
          <button onClick={() => setEntryMode(!entryMode)}
            className={`px-4 py-1.5 rounded-xl text-sm font-semibold transition-colors shadow-sm ${entryMode ? 'bg-gray-100 text-gray-600' : 'bg-green-700 hover:bg-green-800 text-white'}`}>
            {entryMode ? 'Cancel' : '+ Add Sale'}
          </button>
        </div>
        {entryMode && (
          <div className="space-y-3 p-4 bg-gray-50 rounded-xl border border-gray-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Date</label>
                <input type="date" value={entryDate} max={today} onChange={e => setEntryDate(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-400 bg-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Category</label>
                <div className="relative">
                  <select value={entryCategory} onChange={e => setEntryCategory(e.target.value)}
                    className="appearance-none w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-400 bg-white pr-8">
                    <option value="">Select category…</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Amount (ETB)</label>
                <input type="number" placeholder="0.00" value={entryAmount} onChange={e => setEntryAmount(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-400 bg-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Qty (optional)</label>
                <input type="number" placeholder="0" value={entryQty} onChange={e => setEntryQty(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-400 bg-white" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Notes</label>
                <input type="text" placeholder="Optional notes…" value={entryNotes} onChange={e => setEntryNotes(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-400 bg-white" />
              </div>
            </div>
            <div className="flex justify-end">
              <button onClick={submitSalesEntry} disabled={entrySaving || !entryCategory || !entryAmount}
                className="flex items-center gap-2 bg-green-700 hover:bg-green-800 disabled:bg-gray-300 text-white font-semibold px-6 py-2.5 rounded-xl text-sm shadow transition-colors">
                {entrySaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                {entrySaving ? 'Saving…' : 'Submit Sale'}
              </button>
            </div>
          </div>
        )}

        {records.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Records in Period ({records.length})</p>
            <div className="overflow-x-auto rounded-xl border border-gray-100">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase">Date</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase">Category</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase">Dept</th>
                    <th className="px-4 py-2.5 text-right text-xs font-semibold text-gray-500 uppercase">Amount</th>
                    <th className="px-4 py-2.5 text-right text-xs font-semibold text-gray-500 uppercase"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {records.slice().reverse().slice(0, 25).map(rec => {
                    const cat = categories.find(c => c.id === rec.category_id);
                    return (
                      <tr key={rec.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-2.5 text-gray-600 text-xs">{rec.sale_date}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full" style={{ background: cat?.color ?? '#10b981' }} />
                            <span className="font-medium text-gray-800">{cat?.name ?? '?'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-gray-500 text-xs">{rec.department || '—'}</td>
                        <td className="px-4 py-2.5 text-right font-bold text-green-700">{rec.amount.toLocaleString()} ETB</td>
                        <td className="px-4 py-2.5 text-right">
                          {(rec.user_id === profile.id || ['ceo','it_admin'].includes(profile.role)) && (
                            <button onClick={() => deleteRecord(rec.id)} className="text-red-400 hover:text-red-600 p-1"><Trash2 size={12} /></button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Category Management */}
      {canManageCategories && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-gray-800 flex items-center gap-2"><BarChart3 size={16} className="text-amber-600" /> Manage Sales Categories</h3>
            <button onClick={() => { setShowCatForm(!showCatForm); setEditCat(null); setCatName(''); setCatDesc(''); setCatColor('#10b981'); setCatUnit('ETB'); }}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition-colors shadow">
              <Plus size={14} /> New Category
            </button>
          </div>
          {showCatForm && (
            <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 space-y-3">
              <p className="text-sm font-bold text-gray-700">{editCat ? 'Edit Category' : 'Add New Category'}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Name</label>
                  <input value={catName} onChange={e => setCatName(e.target.value)} placeholder="e.g. Product Sales"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Unit</label>
                  <input value={catUnit} onChange={e => setCatUnit(e.target.value)} placeholder="ETB"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Color</label>
                  <div className="flex items-center gap-2 flex-wrap">
                    <input type="color" value={catColor} onChange={e => setCatColor(e.target.value)} className="w-10 h-10 rounded-lg border border-gray-200 cursor-pointer" />
                    {CHART_COLORS.map(c => (
                      <button key={c} onClick={() => setCatColor(c)} className="w-5 h-5 rounded-full border-2 transition-transform hover:scale-125"
                        style={{ background: c, borderColor: catColor === c ? '#374151' : 'transparent' }} />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Description</label>
                  <input value={catDesc} onChange={e => setCatDesc(e.target.value)} placeholder="Optional…"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white" />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => { setShowCatForm(false); setEditCat(null); }} className="px-4 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100">Cancel</button>
                <button onClick={saveCategory} disabled={catSaving || !catName.trim()}
                  className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 disabled:bg-gray-300 text-white font-semibold px-5 py-2 rounded-xl text-sm shadow">
                  {catSaving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                  {editCat ? 'Update' : 'Add'}
                </button>
              </div>
            </div>
          )}
          <div className="space-y-2">
            {categories.map(cat => (
              <div key={cat.id} className="flex items-center justify-between px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="w-4 h-4 rounded-full shrink-0 shadow" style={{ background: cat.color }} />
                  <div>
                    <p className="font-semibold text-gray-800 text-sm">{cat.name}</p>
                    {cat.description && <p className="text-xs text-gray-500">{cat.description}</p>}
                  </div>
                  <span className="text-xs text-gray-400 ml-1">({cat.unit})</span>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => { setEditCat(cat); setCatName(cat.name); setCatDesc(cat.description); setCatColor(cat.color); setCatUnit(cat.unit); setShowCatForm(true); }}
                    className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-500"><Edit2 size={13} /></button>
                  <button onClick={() => deleteCategory(cat.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500"><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
            {categories.length === 0 && <p className="text-sm text-gray-400 text-center py-6">No categories yet.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
