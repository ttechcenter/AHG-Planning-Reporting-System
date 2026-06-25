import React, { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import {
  PieChart, Pie, Cell, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadialBarChart, RadialBar, Legend,
} from 'recharts';
import { TrendingUp, DollarSign, BarChart3, Activity, Eye, EyeOff, Lock, RefreshCw, Zap } from 'lucide-react';
import { getMondayOfWeek, addWeeks, addDays, toDateStr, formatWeekLabel, getDatesInRange } from '../lib/dateUtils';

const TV_PASSWORD = 'AHG@SALES';

const CHART_COLORS = [
  '#10b981','#3b82f6','#d4af37','#ef4444','#8b5cf6',
  '#06b6d4','#f97316','#ec4899','#84cc16','#14b8a6',
];

interface SaleCategory { id: string; name: string; color: string; unit: string; }
interface SaleRecord { id: string; category_id: string; department: string; sale_date: string; amount: number; quantity: number; }

function useCountUp(target: number, duration = 1200) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (target === 0) { setValue(0); return; }
    const start = Date.now();
    const startVal = value;
    const tick = () => {
      const elapsed = Date.now() - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(startVal + (target - startVal) * eased));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [target]);
  return value;
}

function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const animated = useCountUp(value);
  return <>{animated.toLocaleString()}{suffix}</>;
}

// Password gate
function PasswordGate({ onUnlock }: { onUnlock: () => void }) {
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [shake, setShake] = useState(false);
  const [error, setError] = useState('');

  const tryUnlock = () => {
    if (pw === TV_PASSWORD) {
      onUnlock();
    } else {
      setError('Incorrect password. Please try again.');
      setShake(true);
      setTimeout(() => setShake(false), 600);
      setPw('');
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden">
        {[...Array(20)].map((_, i) => (
          <div key={i} className="absolute rounded-full opacity-5 animate-pulse"
            style={{
              width: Math.random() * 200 + 50,
              height: Math.random() * 200 + 50,
              background: CHART_COLORS[i % CHART_COLORS.length],
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 3}s`,
              animationDuration: `${3 + Math.random() * 4}s`,
            }} />
        ))}
      </div>
      <div className={`relative bg-gray-900 border border-gray-700 rounded-3xl p-10 w-full max-w-md shadow-2xl transition-all ${shake ? 'animate-bounce' : ''}`}>
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-green-900 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <Lock size={28} className="text-green-400" />
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">AHG Sales Dashboard</h1>
          <p className="text-gray-400 text-sm mt-2">Enter the access password to view the live sales TV</p>
        </div>
        <div className="space-y-4">
          <div className="relative">
            <input
              type={show ? 'text' : 'password'}
              value={pw}
              onChange={e => { setPw(e.target.value); setError(''); }}
              onKeyDown={e => e.key === 'Enter' && tryUnlock()}
              placeholder="Password"
              className="w-full bg-gray-800 border border-gray-600 text-white rounded-xl px-5 py-4 pr-12 text-center text-xl font-bold tracking-widest placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-green-500 transition-all"
            />
            <button onClick={() => setShow(!show)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {error && <p className="text-red-400 text-sm text-center">{error}</p>}
          <button onClick={tryUnlock}
            className="w-full bg-green-600 hover:bg-green-500 active:scale-95 text-white font-black py-4 rounded-xl text-lg transition-all shadow-lg shadow-green-900">
            Unlock Dashboard
          </button>
        </div>
        <p className="text-center text-gray-600 text-xs mt-6">African Holding Groups · Sales Intelligence</p>
      </div>
    </div>
  );
}

export default function SalesTVPage() {
  const [unlocked, setUnlocked] = useState(false);
  const [categories, setCategories] = useState<SaleCategory[]>([]);
  const [records, setRecords] = useState<SaleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [refreshTick, setRefreshTick] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [viewMode, setViewMode] = useState<'alltime' | 'monthly' | 'weekly'>('monthly');

  const today = toDateStr(new Date());
  const currentWeek = getMondayOfWeek(new Date());
  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2,'0')}-01`;

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [{ data: cats }, { data: recs }] = await Promise.all([
      supabase.from('sales_categories').select('*').order('created_at'),
      supabase.from('daily_sales').select('*').order('sale_date', { ascending: false }),
    ]);
    setCategories(cats ?? []);
    setRecords(recs ?? []);
    setLastRefresh(new Date());
    setLoading(false);
  }, [refreshTick]);

  useEffect(() => {
    if (!unlocked) return;
    loadAll();
  }, [loadAll, unlocked]);

  // Real-time updates
  useEffect(() => {
    if (!unlocked) return;
    const channel = supabase
      .channel('sales_tv_rt')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_sales' }, () => {
        setRefreshTick(t => t + 1);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [unlocked]);

  // Auto-refresh every 60 seconds
  useEffect(() => {
    if (!unlocked) return;
    const interval = setInterval(() => setRefreshTick(t => t + 1), 60000);
    return () => clearInterval(interval);
  }, [unlocked]);

  if (!unlocked) return <PasswordGate onUnlock={() => setUnlocked(true)} />;

  // Filter records by view mode
  const filteredRecords = records.filter(r => {
    if (viewMode === 'weekly') {
      const weekDates = Array.from({ length: 7 }, (_, i) => addDays(currentWeek, i));
      return weekDates.includes(r.sale_date);
    }
    if (viewMode === 'monthly') return r.sale_date >= monthStart;
    return true; // alltime
  });

  const totalRevenue = filteredRecords.reduce((s, r) => s + r.amount, 0);
  const totalQty = filteredRecords.reduce((s, r) => s + (r.quantity ?? 0), 0);
  const todaySales = records.filter(r => r.sale_date === today).reduce((s, r) => s + r.amount, 0);
  const weekSales = records.filter(r => {
    const weekDates = Array.from({ length: 7 }, (_, i) => addDays(currentWeek, i));
    return weekDates.includes(r.sale_date);
  }).reduce((s, r) => s + r.amount, 0);

  // Category breakdown
  const catBreakdown = categories.map((cat, i) => ({
    name: cat.name,
    value: filteredRecords.filter(r => r.category_id === cat.id).reduce((s, r) => s + r.amount, 0),
    color: cat.color || CHART_COLORS[i % CHART_COLORS.length],
  })).filter(c => c.value > 0).sort((a, b) => b.value - a.value);

  // Dept breakdown
  const depts = Array.from(new Set(filteredRecords.map(r => r.department).filter(Boolean)));
  const deptBreakdown = depts.map(dept => ({
    name: dept,
    value: filteredRecords.filter(r => r.department === dept).reduce((s, r) => s + r.amount, 0),
  })).sort((a, b) => b.value - a.value);

  // Daily trend (last 30 days)
  const last30 = Array.from({ length: 30 }, (_, i) => addDays(today, -(29 - i)));
  const dailyTrend = last30.map(d => ({
    label: new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    total: records.filter(r => r.sale_date === d).reduce((s, r) => s + r.amount, 0),
  }));

  // Weekly trend (last 12 weeks)
  const last12Weeks = Array.from({ length: 12 }, (_, i) => addWeeks(currentWeek, -(11 - i)));
  const weeklyTrend = last12Weeks.map(w => {
    const weekDates = Array.from({ length: 7 }, (_, i) => addDays(w, i));
    return {
      label: formatWeekLabel(w).split(' – ')[0],
      total: records.filter(r => weekDates.includes(r.sale_date)).reduce((s, r) => s + r.amount, 0),
    };
  });

  // Category radial data
  const radialData = catBreakdown.slice(0, 6).map((c, i) => ({
    name: c.name, value: totalRevenue > 0 ? Math.round((c.value / totalRevenue) * 100) : 0,
    fill: c.color,
  }));

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-gray-900 border border-gray-700 rounded-xl p-3 shadow-2xl">
        <p className="text-gray-300 text-xs font-bold mb-2">{label}</p>
        {payload.map((p: any, i: number) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <div className="w-2 h-2 rounded-full" style={{ background: p.color || p.fill }} />
            <span className="text-gray-400">{p.name}:</span>
            <span className="text-white font-bold ml-1">{(p.value || 0).toLocaleString()} ETB</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white overflow-x-hidden" style={{ zoom }}>
      {/* Header */}
      <div className="bg-gray-900 border-b border-gray-800 px-6 py-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-green-600 flex items-center justify-center">
            <Activity size={16} />
          </div>
          <div>
            <h1 className="text-lg font-black text-white tracking-tight">AHG Sales Intelligence</h1>
            <p className="text-gray-500 text-xs">African Holding Groups · Live Dashboard</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* View mode */}
          <div className="flex bg-gray-800 rounded-lg p-1 gap-1">
            {(['weekly','monthly','alltime'] as const).map(m => (
              <button key={m} onClick={() => setViewMode(m)}
                className={`px-3 py-1 rounded-md text-xs font-semibold capitalize transition-all ${viewMode === m ? 'bg-green-600 text-white' : 'text-gray-400 hover:text-white'}`}>
                {m === 'alltime' ? 'All Time' : m}
              </button>
            ))}
          </div>
          {/* Zoom */}
          <div className="flex items-center gap-1 bg-gray-800 rounded-lg p-1">
            <button onClick={() => setZoom(z => Math.max(0.5, +(z - 0.1).toFixed(1)))} className="px-2 py-1 text-gray-400 hover:text-white text-sm font-bold">−</button>
            <span className="text-xs text-gray-400 px-1">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(z => Math.min(2, +(z + 0.1).toFixed(1)))} className="px-2 py-1 text-gray-400 hover:text-white text-sm font-bold">+</button>
          </div>
          <button onClick={() => setRefreshTick(t => t + 1)} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white px-3 py-2 bg-gray-800 rounded-lg transition-colors">
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            {lastRefresh.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
          </button>
          <div className="flex items-center gap-1.5 text-xs text-green-400 bg-green-950 border border-green-800 rounded-lg px-3 py-1.5">
            <Zap size={12} className="animate-pulse" /> Live
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="w-12 h-12 border-2 border-green-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-gray-400">Loading sales data…</p>
            </div>
          </div>
        ) : (
          <>
            {/* Hero KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: viewMode === 'weekly' ? 'This Week' : viewMode === 'monthly' ? 'This Month' : 'All-Time Revenue', value: totalRevenue, sub: `${filteredRecords.length} entries`, gradient: 'from-green-900 via-green-800 to-emerald-900', icon: <DollarSign size={20} />, glow: 'shadow-green-900' },
                { label: "Today's Sales", value: todaySales, sub: today, gradient: 'from-blue-900 via-blue-800 to-cyan-900', icon: <Activity size={20} />, glow: 'shadow-blue-900' },
                { label: 'This Week', value: weekSales, sub: formatWeekLabel(currentWeek), gradient: 'from-yellow-900 via-amber-800 to-yellow-900', icon: <TrendingUp size={20} />, glow: 'shadow-yellow-900' },
                { label: 'Total Units', value: totalQty, sub: 'units sold', gradient: 'from-purple-900 via-purple-800 to-violet-900', icon: <BarChart3 size={20} />, glow: 'shadow-purple-900' },
              ].map((card, i) => (
                <div key={i} className={`bg-gradient-to-br ${card.gradient} border border-gray-800 rounded-2xl p-6 shadow-2xl ${card.glow} relative overflow-hidden group hover:scale-[1.02] transition-transform`}>
                  <div className="absolute -right-4 -bottom-4 w-24 h-24 rounded-full bg-white/5" />
                  <div className="absolute -right-2 -top-2 w-16 h-16 rounded-full bg-white/3" />
                  <div className="relative">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-gray-300 text-xs font-semibold uppercase tracking-wider">{card.label}</span>
                      <div className="opacity-60">{card.icon}</div>
                    </div>
                    <p className="text-3xl font-black text-white mb-1">
                      <AnimatedNumber value={card.value} />
                    </p>
                    <p className="text-gray-400 text-xs">{card.sub}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Main charts row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Animated Pie */}
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-xl">
                <h3 className="text-white font-bold text-sm mb-1 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" /> Revenue by Category
                </h3>
                <p className="text-gray-500 text-xs mb-5">{viewMode === 'weekly' ? 'This week' : viewMode === 'monthly' ? 'This month' : 'All time'}</p>
                {catBreakdown.length === 0 ? (
                  <div className="flex items-center justify-center h-48 text-gray-600 text-sm">No data</div>
                ) : (
                  <div>
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie data={catBreakdown} cx="50%" cy="50%" innerRadius={55} outerRadius={95}
                          paddingAngle={4} dataKey="value"
                          isAnimationActive animationDuration={1200} animationEasing="ease-out"
                          label={({ midAngle, innerRadius, outerRadius, value }) => {
                            if (!value || totalRevenue === 0) return null;
                            const pct = Math.round((value / totalRevenue) * 100);
                            if (pct < 7) return null;
                            const RADIAN = Math.PI / 180;
                            const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
                            const x2 = 110 + radius * Math.cos(-midAngle * RADIAN);
                            const y2 = 110 + radius * Math.sin(-midAngle * RADIAN);
                            return <text x={x2} y={y2} fill="white" textAnchor="middle" dominantBaseline="central" style={{ fontSize: 10, fontWeight: 800 }}>{pct}%</text>;
                          }}
                          labelLine={false}>
                          {catBreakdown.map((entry, i) => (
                            <Cell key={i} fill={entry.color} stroke="transparent" />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v: number) => [`${v.toLocaleString()} ETB`]} contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: '12px', color: '#fff' }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="space-y-2 mt-2">
                      {catBreakdown.map((c, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: c.color }} />
                          <span className="text-gray-300 text-xs flex-1 truncate">{c.name}</span>
                          <span className="text-white text-xs font-bold">{c.value.toLocaleString()}</span>
                          <span className="text-gray-500 text-xs w-8 text-right">{totalRevenue > 0 ? Math.round((c.value / totalRevenue) * 100) : 0}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Weekly trend area chart */}
              <div className="lg:col-span-2 bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-xl">
                <h3 className="text-white font-bold text-sm mb-1 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" /> 12-Week Revenue Trend
                </h3>
                <p className="text-gray-500 text-xs mb-5">Weekly total revenue in ETB</p>
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={weeklyTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="tv_area" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#6b7280' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}K` : v} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area type="monotone" dataKey="total" name="Revenue (ETB)" stroke="#10b981" fill="url(#tv_area)"
                      strokeWidth={3} dot={{ r: 4, fill: '#10b981', stroke: '#064e3b', strokeWidth: 2 }}
                      activeDot={{ r: 7, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }}
                      isAnimationActive animationDuration={1200} animationEasing="ease-out"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Second row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Daily trend */}
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-xl">
                <h3 className="text-white font-bold text-sm mb-1 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" /> Daily Revenue — Last 30 Days
                </h3>
                <p className="text-gray-500 text-xs mb-5">Revenue per day in ETB</p>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={dailyTrend} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                    <XAxis dataKey="label" tick={{ fontSize: 9, fill: '#6b7280' }} interval={4} />
                    <YAxis tick={{ fontSize: 9, fill: '#6b7280' }} tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}K` : v} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="total" name="Revenue (ETB)" fill="#d4af37" radius={[3, 3, 0, 0]}
                      isAnimationActive animationDuration={1000} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Department breakdown + recent entries */}
              <div className="space-y-4">
                {/* Department bar */}
                <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-xl">
                  <h3 className="text-white font-bold text-sm mb-4 flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" /> By Department
                  </h3>
                  {deptBreakdown.length === 0 ? (
                    <p className="text-gray-600 text-sm text-center py-4">No department data</p>
                  ) : (
                    <div className="space-y-3">
                      {deptBreakdown.slice(0, 6).map((d, i) => {
                        const pct = totalRevenue > 0 ? (d.value / totalRevenue) * 100 : 0;
                        return (
                          <div key={i}>
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-gray-300 text-xs font-semibold">{d.name}</span>
                              <span className="text-white text-xs font-bold">{d.value.toLocaleString()} ETB</span>
                            </div>
                            <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                              <div className="h-full rounded-full transition-all duration-1000"
                                style={{ width: `${pct}%`, background: CHART_COLORS[i % CHART_COLORS.length] }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Recent entries */}
                <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-xl flex-1">
                  <h3 className="text-white font-bold text-sm mb-4 flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" /> Latest Entries
                  </h3>
                  <div className="space-y-2">
                    {records.slice(0, 6).map((r, i) => {
                      const cat = categories.find(c => c.id === r.category_id);
                      return (
                        <div key={r.id} className="flex items-center justify-between py-2 border-b border-gray-800 last:border-0">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full" style={{ background: cat?.color ?? '#10b981' }} />
                            <span className="text-gray-300 text-xs">{cat?.name ?? '?'}</span>
                            {r.department && <span className="text-gray-600 text-xs">· {r.department}</span>}
                          </div>
                          <div className="text-right">
                            <p className="text-green-400 text-xs font-bold">{r.amount.toLocaleString()} ETB</p>
                            <p className="text-gray-600 text-xs">{r.sale_date}</p>
                          </div>
                        </div>
                      );
                    })}
                    {records.length === 0 && <p className="text-gray-600 text-xs text-center py-4">No sales recorded yet.</p>}
                  </div>
                </div>
              </div>
            </div>

            {/* Category performance table */}
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-xl">
              <h3 className="text-white font-bold text-sm mb-5 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse" /> Full Category Performance Breakdown
              </h3>
              {catBreakdown.length === 0 ? (
                <p className="text-gray-600 text-sm text-center py-8">No sales data available for the selected period.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-800">
                        <th className="pb-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Rank</th>
                        <th className="pb-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Category</th>
                        <th className="pb-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Revenue (ETB)</th>
                        <th className="pb-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Share</th>
                        <th className="pb-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Entries</th>
                        <th className="pb-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider pl-6">Progress</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800">
                      {catBreakdown.map((cat, i) => {
                        const entries = filteredRecords.filter(r => r.category_id === categories.find(c => c.name === cat.name)?.id).length;
                        const pct = totalRevenue > 0 ? (cat.value / totalRevenue) * 100 : 0;
                        return (
                          <tr key={i} className="hover:bg-gray-800/50 transition-colors">
                            <td className="py-3 text-gray-500 font-bold text-xs">
                              {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i+1}`}
                            </td>
                            <td className="py-3">
                              <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded-full" style={{ background: cat.color }} />
                                <span className="text-white font-semibold">{cat.name}</span>
                              </div>
                            </td>
                            <td className="py-3 text-right text-green-400 font-black text-base">{cat.value.toLocaleString()}</td>
                            <td className="py-3 text-right text-gray-300 font-semibold">{Math.round(pct)}%</td>
                            <td className="py-3 text-right text-gray-400">{entries}</td>
                            <td className="py-3 pl-6">
                              <div className="w-full max-w-48 h-2 bg-gray-800 rounded-full overflow-hidden">
                                <div className="h-full rounded-full transition-all duration-1000"
                                  style={{ width: `${pct}%`, background: cat.color }} />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-gray-700">
                        <td colSpan={2} className="pt-4 text-white font-black">TOTAL</td>
                        <td className="pt-4 text-right text-green-400 font-black text-lg">{totalRevenue.toLocaleString()}</td>
                        <td className="pt-4 text-right text-gray-300 font-bold">100%</td>
                        <td className="pt-4 text-right text-gray-400 font-bold">{filteredRecords.length}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
