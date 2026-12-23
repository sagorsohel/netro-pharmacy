import React, { useState } from 'react';
import { AlarmClock, X } from 'lucide-react';
import type { LineSchedule } from '../../store/api/onlineOrderApi';

/**
 * When to take the medicine, written while the bill is made. When the order is delivered it becomes a reminder
 * in the customer's app, which also counts how many pieces are left.
 */
const SLOTS = [
  { time: '08:00', label: 'সকাল' },
  { time: '14:00', label: 'দুপুর' },
  { time: '21:00', label: 'রাত' },
];
const MEALS: { key: NonNullable<LineSchedule['meal']>; label: string }[] = [
  { key: 'before', label: 'খাবারের আগে' },
  { key: 'after', label: 'খাবারের পরে' },
  { key: 'with', label: 'খাবারের সাথে' },
  { key: 'empty', label: 'খালি পেটে' },
];
const chip = (on: boolean) =>
  `h-7 px-2 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:cursor-default ${
    on ? 'bg-violet-600 border-violet-600 text-white' : 'bg-white border-slate-200 text-slate-600 hover:border-violet-300'
  }`;
const field = 'h-7 rounded-lg border border-slate-200 bg-white px-1.5 text-[11px] focus:outline-none focus:ring-1 focus:ring-violet-500 disabled:bg-slate-50';

export const ScheduleEditor: React.FC<{ value: LineSchedule | null; onChange: (v: LineSchedule | null) => void; disabled?: boolean }> = ({ value: s, onChange, disabled }) => {
  const [time, setTime] = useState('');
  if (!s)
    return disabled ? null : (
      <button
        type="button"
        onClick={() => onChange({ times: ['08:00', '21:00'], qtyPerDose: 1, meal: 'after', regular: true, days: null })}
        className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-700 hover:underline cursor-pointer"
      >
        <AlarmClock className="h-3.5 w-3.5" /> Add medicine time (alarm in the app)
      </button>
    );
  const set = (patch: Partial<LineSchedule>) => onChange({ ...s, ...patch });
  const toggle = (t: string) => set({ times: s.times.includes(t) ? s.times.filter((x) => x !== t) : [...s.times, t].sort() });
  const others = s.times.filter((t) => !SLOTS.some((x) => x.time === t));

  return (
    <div className="p-2 rounded-xl bg-violet-50/60 border border-violet-100 flex flex-wrap items-center gap-1.5">
      <AlarmClock className="h-3.5 w-3.5 text-violet-600" />
      {SLOTS.map((x) => (
        <button key={x.time} type="button" disabled={disabled} aria-pressed={s.times.includes(x.time)} onClick={() => toggle(x.time)} className={chip(s.times.includes(x.time))}>
          {x.label}
        </button>
      ))}
      {others.map((t) => (
        <button key={t} type="button" disabled={disabled} onClick={() => toggle(t)} title="Remove this time" className={chip(true)}>
          {t} ×
        </button>
      ))}
      {!disabled && (
        <span className="inline-flex items-center gap-1">
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Other time" className={field} />
          <button
            type="button"
            disabled={!time || s.times.includes(time)}
            onClick={() => {
              toggle(time);
              setTime('');
            }}
            className={`${chip(false)} disabled:opacity-40`}
          >
            Add
          </button>
        </span>
      )}
      <label className="inline-flex items-center gap-1 text-[10.5px] text-slate-500">
        Pieces each time
        <input
          type="number"
          min={0}
          step="0.5"
          value={s.qtyPerDose ?? ''}
          disabled={disabled}
          placeholder="—"
          title="Used to tell the customer before the medicine runs out. Leave it empty for syrup, drops etc."
          onChange={(e) => set({ qtyPerDose: e.target.value === '' ? null : Math.max(0, Number(e.target.value) || 0) || null })}
          className={`${field} w-14 font-mono`}
        />
      </label>
      <select value={s.meal || ''} disabled={disabled} aria-label="Food" onChange={(e) => set({ meal: (e.target.value || null) as LineSchedule['meal'] })} className={field}>
        <option value="">খাবার —</option>
        {MEALS.map((m) => (
          <option key={m.key} value={m.key}>
            {m.label}
          </option>
        ))}
      </select>
      <select
        value={s.regular ? 'regular' : 'days'}
        disabled={disabled}
        aria-label="How long"
        onChange={(e) => set(e.target.value === 'regular' ? { regular: true, days: null } : { regular: false, days: s.days || 7 })}
        className={field}
      >
        <option value="regular">Regular (every day)</option>
        <option value="days">For some days</option>
      </select>
      {!s.regular && (
        <label className="inline-flex items-center gap-1 text-[10.5px] text-slate-500">
          <input
            type="number"
            min={1}
            max={365}
            value={s.days ?? ''}
            disabled={disabled}
            aria-label="Days"
            onChange={(e) => set({ days: Math.max(1, Math.min(365, Math.floor(Number(e.target.value)) || 1)) })}
            className={`${field} w-14 font-mono`}
          />
          days
        </label>
      )}
      {!disabled && (
        <button type="button" onClick={() => onChange(null)} title="Remove the medicine time" aria-label="Remove the medicine time" className="ml-auto h-7 w-7 rounded-lg text-slate-400 hover:bg-white hover:text-rose-600 flex items-center justify-center cursor-pointer">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};

/** "সকাল, রাত · 1 each time · খাবারের পরে" */
export const scheduleText = (s: LineSchedule) =>
  [
    s.times.map((t) => SLOTS.find((x) => x.time === t)?.label || t).join(', '),
    s.qtyPerDose ? `${s.qtyPerDose} each time` : '',
    MEALS.find((m) => m.key === s.meal)?.label || '',
    s.regular ? 'regular' : s.days ? `${s.days} days` : '',
  ]
    .filter(Boolean)
    .join(' · ');
