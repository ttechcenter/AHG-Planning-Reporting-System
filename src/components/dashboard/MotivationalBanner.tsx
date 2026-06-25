import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Profile } from '../../types';
import { Sparkles, Edit2, Save, X, Loader2 } from 'lucide-react';
import { getMondayOfWeek, toDateStr } from '../../lib/dateUtils';

interface MotivationalBannerProps {
  profile: Profile;
  canEdit?: boolean;
}

export default function MotivationalBanner({ profile, canEdit = false }: MotivationalBannerProps) {
  const [message, setMessage] = useState('');
  const [author, setAuthor] = useState('');
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState('');
  const [editAuthor, setEditAuthor] = useState('');
  const [saving, setSaving] = useState(false);
  const [weekStart] = useState(getMondayOfWeek(new Date()));

  useEffect(() => { loadMessage(); }, [weekStart]);

  const loadMessage = async () => {
    const { data } = await supabase
      .from('motivational_messages')
      .select('*')
      .eq('week_start_date', weekStart)
      .maybeSingle();
    if (data) { setMessage(data.message); setAuthor(data.author); }
    else {
      // Default rotating messages
      const defaults = [
        { msg: 'Excellence is not a destination but a continuous journey of improvement. Keep pushing forward — your work shapes the future of African Holding Groups.', auth: 'AHG Leadership' },
        { msg: 'Every plan you submit, every task you complete, and every goal you achieve brings our organization one step closer to its vision. Your contribution matters.', auth: 'CEO' },
        { msg: 'A great week starts with a clear plan. Focus on what you can control, execute with excellence, and reflect with honesty.', auth: 'Management Team' },
        { msg: 'Success is the sum of small efforts repeated day in and day out. Stay consistent, stay motivated, and trust the process.', auth: 'AHG Strategy' },
        { msg: 'Your dedication and professionalism are the foundation of our collective success. Walk into this week with purpose and confidence.', auth: 'HR Department' },
      ];
      const idx = new Date(weekStart).getTime() % defaults.length;
      const d = defaults[Math.abs(Math.floor(idx)) % defaults.length];
      setMessage(d.msg);
      setAuthor(d.auth);
    }
  };

  const saveMessage = async () => {
    if (!editText.trim()) return;
    setSaving(true);
    await supabase.from('motivational_messages').upsert({
      week_start_date: weekStart,
      message: editText.trim(),
      author: editAuthor.trim() || profile.full_name,
      created_by: profile.id,
    }, { onConflict: 'week_start_date' });
    setMessage(editText.trim());
    setAuthor(editAuthor.trim() || profile.full_name);
    setEditing(false);
    setSaving(false);
  };

  if (editing) {
    return (
      <div className="bg-green-800 rounded-2xl p-5 text-white shadow-lg space-y-3">
        <div className="flex items-center gap-2"><Sparkles size={17} className="text-yellow-300" /><span className="font-bold text-sm">Weekly Motivational Message</span></div>
        <textarea value={editText} onChange={e => setEditText(e.target.value)} rows={3}
          className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-sm text-white placeholder-green-300 focus:outline-none focus:ring-2 focus:ring-yellow-400 resize-none"
          placeholder="Enter this week's motivational message…" />
        <input value={editAuthor} onChange={e => setEditAuthor(e.target.value)} placeholder="Author (optional)"
          className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-2 text-sm text-white placeholder-green-300 focus:outline-none focus:ring-2 focus:ring-yellow-400" />
        <div className="flex gap-2">
          <button onClick={() => setEditing(false)} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-medium transition-colors"><X size={13} /> Cancel</button>
          <button onClick={saveMessage} disabled={saving || !editText.trim()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-green-900 text-sm font-bold transition-colors">
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Save
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-r from-green-800 to-green-700 rounded-2xl p-5 text-white shadow-lg relative overflow-hidden group">
      <div className="absolute inset-0 opacity-5">
        <div className="absolute top-2 right-8 w-32 h-32 rounded-full border-4 border-white" />
        <div className="absolute -bottom-4 right-24 w-20 h-20 rounded-full border-2 border-white" />
      </div>
      <div className="relative">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-yellow-400" />
            <span className="text-xs font-bold text-green-200 uppercase tracking-wider">This Week's Message</span>
          </div>
          {canEdit && (
            <button onClick={() => { setEditText(message); setEditAuthor(author); setEditing(true); }}
              className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-all">
              <Edit2 size={13} />
            </button>
          )}
        </div>
        <p className="text-white font-medium text-sm leading-relaxed">&ldquo;{message}&rdquo;</p>
        {author && <p className="text-green-300 text-xs mt-2 font-medium">— {author}</p>}
      </div>
    </div>
  );
}
