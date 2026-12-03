import React from 'react';
import { Check, ShieldCheck } from 'lucide-react';
import { PERMISSIONS, PERMISSION_PRESETS, type PermissionKey } from '../../lib/permissions';

/**
 * Tick which sidebar pages a staff member may use.
 * Owner / manager always have every page, so the boxes are shown as locked for them.
 */
export const PermissionPicker: React.FC<{
  role: string;
  value: PermissionKey[];
  onChange: (next: PermissionKey[]) => void;
}> = ({ role, value, onChange }) => {
  const fullAccess = role === 'owner' || role === 'manager';
  const toggle = (k: PermissionKey) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  const samePreset = (keys: PermissionKey[]) => keys.length === value.length && keys.every((k) => value.includes(k));

  return (
    <div className="space-y-3 pt-2 border-t border-slate-100">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <label className="font-bold text-slate-700 block">
            Page permissions <span className="text-slate-400 font-normal">(কোন কোন পেজ দেখতে পারবে)</span>
          </label>
          <p className="text-[10.5px] text-slate-400">Only the ticked pages show in this person's sidebar. They can always open Profile & Settings.</p>
        </div>
        {!fullAccess && (
          <div className="flex flex-wrap gap-1.5">
            {PERMISSION_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onChange(p.keys)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  samePreset(p.keys) ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-400'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {fullAccess ? (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-100 px-3.5 py-2.5 text-[11px] text-emerald-800 font-semibold flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          {role === 'owner' ? 'Co-owner' : 'Branch manager'} can open every page and manage staff.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PERMISSIONS.map((p) => {
              const on = value.includes(p.key);
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => toggle(p.key)}
                  aria-pressed={on}
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    on ? 'border-emerald-400 bg-emerald-50/60' : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <span
                    className={`mt-0.5 h-4 w-4 rounded-md border flex items-center justify-center shrink-0 ${
                      on ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'
                    }`}
                  >
                    {on && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-xs font-bold ${on ? 'text-emerald-900' : 'text-slate-700'}`}>{p.label}</span>
                    <span className="block text-[10.5px] text-slate-400">{p.desc}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {value.length === 0 && (
            <p className="text-[11px] font-semibold text-amber-700">No page ticked — this person will only see Profile & Settings.</p>
          )}
        </>
      )}
    </div>
  );
};

export default PermissionPicker;
