import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Profile, VisibilitySetting, UserRole, ROLE_LABELS } from '../../types';
import { Eye, Save, Loader2, CheckCircle2, AlertCircle, Shield } from 'lucide-react';

interface VisibilitySettingsProps {
  profile: Profile;
}

const ALL_ROLES: UserRole[] = ['ceo','it_admin','manager','hr','ceo_office_head','strategic_advisor','employee'];

export default function VisibilitySettings({ profile }: VisibilitySettingsProps) {
  const [settings, setSettings] = useState<VisibilitySetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => { loadSettings(); }, []);

  const loadSettings = async () => {
    setLoading(true);
    const { data } = await supabase.from('visibility_settings').select('*').order('label');
    setSettings(data ?? []);
    setLoading(false);
  };

  const toggleRole = (settingId: string, role: string) => {
    setSettings(prev => prev.map(s => {
      if (s.id !== settingId) return s;
      const allowed = s.roles_allowed.includes(role)
        ? s.roles_allowed.filter(r => r !== role)
        : [...s.roles_allowed, role];
      return { ...s, roles_allowed: allowed };
    }));
  };

  const saveSetting = async (setting: VisibilitySetting) => {
    setSaving(setting.id);
    const { error } = await supabase.from('visibility_settings').update({
      roles_allowed: setting.roles_allowed,
      updated_by: profile.id,
      updated_at: new Date().toISOString(),
    }).eq('id', setting.id);
    if (error) { setMsg({ type: 'error', text: error.message }); }
    else { setMsg({ type: 'success', text: `"${setting.label}" visibility updated.` }); }
    setSaving(null);
    setTimeout(() => setMsg(null), 4000);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-1">
        <Shield size={18} className="text-green-700" />
        <div>
          <h3 className="font-bold text-gray-800">Visibility & Access Control</h3>
          <p className="text-xs text-gray-500">Control which roles can access each feature</p>
        </div>
      </div>

      {msg && (
        <div className={`flex items-center gap-2 p-3 rounded-lg text-sm border ${msg.type === 'success' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
          {msg.type === 'success' ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
          {msg.text}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 size={24} className="animate-spin text-green-600" /></div>
      ) : (
        <div className="space-y-3">
          {settings.map(s => (
            <div key={s.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <p className="font-bold text-gray-800">{s.label}</p>
                  {s.description && <p className="text-xs text-gray-500 mt-0.5">{s.description}</p>}
                </div>
                <button onClick={() => saveSetting(s)} disabled={saving === s.id}
                  className="flex items-center gap-1.5 px-4 py-2 bg-green-700 hover:bg-green-800 text-white rounded-xl text-xs font-semibold shadow shrink-0 transition-colors">
                  {saving === s.id ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {ALL_ROLES.map(role => {
                  const active = s.roles_allowed.includes(role);
                  return (
                    <button key={role} onClick={() => toggleRole(s.id, role)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${active ? 'bg-green-700 text-white border-green-700 shadow-sm' : 'bg-gray-50 text-gray-500 border-gray-200 hover:border-gray-300'}`}>
                      {active && <Eye size={10} />}
                      {ROLE_LABELS[role]}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
