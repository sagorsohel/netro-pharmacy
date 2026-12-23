import React, { useEffect, useMemo, useState } from 'react';
import { AlarmClock, BellRing, CalendarDays, Loader2, Pause, Pencil, Play, Plus, Search, Smartphone, Trash2, X } from 'lucide-react';
import {
  useAddCustomerReminderMutation,
  useDeleteCustomerReminderMutation,
  useGetCustomerRemindersQuery,
  useUpdateCustomerReminderMutation,
  type MedicineReminder,
  type ReminderInput,
  type ReminderMeal,
} from '../../store/api/customerApi';
import { useGetMedicinesQuery, type Medicine } from '../../store/api/medicineApi';

/**
 * Medicine reminders ("ওষুধ খাওয়ার সময়") for one customer — main branch only.
 * The customer's app rings an alarm at each time with the medicine details.
 */

const SLOTS = [
  { key: 'morning', label: 'Morning', bn: 'সকাল', time: '08:00' },
  { key: 'noon', label: 'Noon', bn: 'দুপুর', time: '14:00' },
  { key: 'night', label: 'Night', bn: 'রাত', time: '21:00' },
];
const MEALS: { key: ReminderMeal; label: string; bn: string }[] = [
  { key: 'before', label: 'Before meal', bn: 'খাবারের আগে' },
  { key: 'after', label: 'After meal', bn: 'খাবারের পরে' },
  { key: 'with', label: 'With meal', bn: 'খাবারের সাথে' },
  { key: 'empty', label: 'Empty stomach', bn: 'খালি পেটে' },
];
const STATE: Record<MedicineReminder['state'], { label: string; cls: string }> = {
  running: { label: 'Running', cls: 'bg-emerald-100 text-emerald-800' },
  upcoming: { label: 'Starts later', cls: 'bg-sky-100 text-sky-800' },
  finished: { label: 'Finished', cls: 'bg-slate-100 text-slate-500' },
  paused: { label: 'Paused', cls: 'bg-amber-100 text-amber-800' },
};

const todayDhaka = () => new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);
const nice = (ymd?: string | null) =>
  ymd ? new Date(`${ymd}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
/** "08:00" -> "8:00 AM" */
export const ampm = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

/** "1+0+1" / "1-0-1" / "½+0+½" -> which slots and how many */
const fromRule = (rule?: string | null) => {
  const m = String(rule || '').match(/([\d½.]+)\s*[+\-]\s*([\d½.]+)\s*[+\-]\s*([\d½.]+)/);
  if (!m) return null;
  const parts = [m[1], m[2], m[3]];
  const times = SLOTS.filter((_, i) => parts[i] !== '0').map((s) => s.time);
  if (!times.length) return null;
  const first = parts.find((p) => p !== '0') || '1';
  return { times, dose: first };
};

type Form = {
  medicineId: string | null;
  medicineName: string;
  generic: string;
  doseQty: string;
  doseUnit: string;
  times: string[];
  meal: ReminderMeal | '';
  note: string;
  startDate: string;
  mode: 'days' | 'until' | 'always';
  days: string;
  endDate: string;
  /** pieces per dose and pieces at home, to warn before the medicine runs out */
  qtyPerDose: string;
  stockQty: string;
};

const emptyForm = (): Form => ({
  medicineId: null,
  medicineName: '',
  generic: '',
  doseQty: '1',
  doseUnit: 'tablet',
  times: ['08:00', '21:00'],
  meal: 'after',
  note: '',
  startDate: todayDhaka(),
  mode: 'days',
  days: '7',
  endDate: '',
  qtyPerDose: '1',
  stockQty: '',
});

const formFrom = (r: MedicineReminder): Form => {
  const [qty, ...unit] = String(r.dose || '').split(' ');
  return {
    medicineId: r.medicineId || null,
    medicineName: r.medicineName,
    generic: r.generic || '',
    doseQty: qty || '',
    doseUnit: unit.join(' ') || '',
    times: r.times,
    meal: r.meal || '',
    note: r.note || '',
    startDate: r.startDate,
    mode: r.endDate ? 'until' : 'always',
    days: r.days ? String(r.days) : '7',
    endDate: r.endDate || '',
    qtyPerDose: r.qtyPerDose ? String(r.qtyPerDose) : '',
    stockQty: r.stock ? String(r.stock.left) : '',
  };
};

export const RemindersCard: React.FC<{ customerId: string; name: string; canEdit: boolean }> = ({ customerId, name, canEdit }) => {
  const { data, isLoading } = useGetCustomerRemindersQuery(customerId);
  const [update] = useUpdateCustomerReminderMutation();
  const [remove, removeState] = useDeleteCustomerReminderMutation();
  const [editing, setEditing] = useState<MedicineReminder | 'new' | null>(null);
  const [deleting, setDeleting] = useState<MedicineReminder | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const list = data?.reminders || [];
  const running = list.filter((r) => r.state === 'running');

  // today's timeline: every time with the medicines due then
  const timeline = useMemo(() => {
    const map = new Map<string, MedicineReminder[]>();
    for (const r of running) for (const t of r.times) map.set(t, [...(map.get(t) || []), r]);
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [running]);

  const togglePause = async (r: MedicineReminder) => {
    setMsg(null);
    try {
      const res = await update({ customerId, reminderId: r.id, body: { isActive: !r.isActive } }).unwrap();
      setMsg({ ok: true, text: r.isActive ? `${r.medicineName}: alarm paused.` : res.message });
    } catch (e: any) {
      setMsg({ ok: false, text: e?.data?.message || 'Could not save.' });
    }
  };
  const doDelete = async () => {
    if (!deleting) return;
    try {
      const res = await remove({ customerId, reminderId: deleting.id }).unwrap();
      setMsg({ ok: true, text: res.message });
    } catch (e: any) {
      setMsg({ ok: false, text: e?.data?.message || 'Could not delete.' });
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-100 p-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center">
            <AlarmClock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-black">Medicine reminders · ওষুধ খাওয়ার সময়</div>
            <div className="text-[11px] text-slate-500">
              {isLoading
                ? 'Loading…'
                : !data?.hasApp
                  ? "This customer doesn't use the app yet — make them a member first."
                  : `The app rings an alarm at each time with the medicine details. ${running.length} running.`}
            </div>
          </div>
        </div>
        {canEdit && data?.hasApp && (
          <button
            type="button"
            onClick={() => {
              setMsg(null);
              setEditing('new');
            }}
            className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-sm shadow-violet-600/25 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add medicine time
          </button>
        )}
      </div>

      {data?.hasApp && list.length > 0 && (
        <div className={`mt-3 flex items-center gap-2 text-[11px] font-semibold px-3 py-2 rounded-2xl ${data.phoneSynced ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
          <Smartphone className="h-3.5 w-3.5" />
          {data.phoneSynced
            ? "Alarms are set on the customer's phone."
            : "Waiting for the customer's phone to set the alarms (it happens when they open the app). Until then a notification is sent at each time."}
        </div>
      )}

      {timeline.length > 0 && (
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
          {timeline.map(([t, meds]) => (
            <div key={t} className="rounded-2xl border border-violet-100 bg-violet-50/50 p-2.5">
              <div className="text-xs font-black text-violet-800 flex items-center gap-1">
                <BellRing className="h-3.5 w-3.5" /> {ampm(t)}
              </div>
              {meds.map((m) => (
                <div key={m.id} className="text-[10.5px] text-slate-600 truncate">
                  {m.medicineName} {m.dose ? `· ${m.dose}` : ''}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {list.length > 0 && (
        <div className="mt-3 divide-y divide-slate-100">
          {list.map((r) => (
            <div key={r.id} className={`py-3 flex flex-col md:flex-row md:items-center gap-3 ${r.state === 'finished' || r.state === 'paused' ? 'opacity-70' : ''}`}>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-dark">{r.medicineName}</span>
                  {r.dose && <span className="text-xs text-slate-600">· {r.dose}</span>}
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATE[r.state].cls}`}>{STATE[r.state].label}</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                  <span>{r.times.map(ampm).join(' · ')}</span>
                  {r.mealLabel && (
                    <span>
                      {r.mealLabel} ({r.mealLabelBn})
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3 w-3" />
                    {nice(r.startDate)} → {r.endDate ? `${nice(r.endDate)} (${r.days} days)` : 'no end date'}
                  </span>
                </div>
                {r.stock && r.state !== 'finished' && (
                  <div className={`text-[11px] mt-0.5 font-semibold ${!r.stock.enough && (r.stock.daysLeft ?? 99) <= 3 ? 'text-rose-600' : 'text-slate-500'}`}>
                    {r.stock.left} pcs left at home
                    {r.stock.enough ? ' · enough for the course' : r.stock.runsOutOn ? ` · runs out ${nice(r.stock.runsOutOn)}` : ''}
                  </div>
                )}
                {r.note && <div className="text-[11px] text-slate-500 italic mt-0.5">“{r.note}”</div>}
              </div>
              {canEdit && (
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => togglePause(r)}
                    title={r.isActive ? 'Pause alarm' : 'Turn alarm on again'}
                    aria-label={r.isActive ? 'Pause alarm' : 'Turn alarm on again'}
                    className="h-8 w-8 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center justify-center cursor-pointer"
                  >
                    {r.isActive ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMsg(null);
                      setEditing(r);
                    }}
                    title="Edit"
                    aria-label={`Edit ${r.medicineName}`}
                    className="h-8 w-8 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center justify-center cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(r)}
                    title="Delete"
                    aria-label={`Delete ${r.medicineName}`}
                    className="h-8 w-8 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {data?.hasApp && !isLoading && list.length === 0 && (
        <div className="mt-3 p-4 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
          No reminders yet. Add the medicines {name} takes, with the times of day.
        </div>
      )}

      {msg && (
        <div className={`mt-3 p-2.5 rounded-2xl text-[11px] font-semibold ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{msg.text}</div>
      )}

      {editing && (
        <ReminderModal
          customerId={customerId}
          name={name}
          reminder={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(text) => {
            setMsg({ ok: true, text });
            setEditing(null);
          }}
        />
      )}

      {deleting && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => !removeState.isLoading && setDeleting(null)} />
          <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6 text-center">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <Trash2 className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-black">Delete this reminder?</h3>
            <p className="mt-1.5 text-xs text-slate-500">
              {deleting.medicineName} ({deleting.times.map(ampm).join(', ')}). The alarm on {name}'s phone stops. To stop it for a while, use Pause instead.
            </p>
            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setDeleting(null)} className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                onClick={doDelete}
                disabled={removeState.isLoading}
                className="flex-1 h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {removeState.isLoading ? 'Deleting…' : 'Yes, delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/** add / edit one reminder */
const ReminderModal: React.FC<{
  customerId: string;
  name: string;
  reminder: MedicineReminder | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}> = ({ customerId, name, reminder, onClose, onSaved }) => {
  const [form, setForm] = useState<Form>(() => (reminder ? formFrom(reminder) : emptyForm()));
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [customTime, setCustomTime] = useState('');
  const [error, setError] = useState('');
  const [add, addState] = useAddCustomerReminderMutation();
  const [update, updateState] = useUpdateCustomerReminderMutation();
  const saving = addState.isLoading || updateState.isLoading;
  useEffect(() => {
    const t = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const { data: meds, isFetching } = useGetMedicinesQuery({ search: term, limit: 6 }, { skip: term.length < 2 });
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const pickMedicine = (m: Medicine) => {
    const rule = fromRule(m.dosageRule || m.dosageInstruction);
    const unit = /syrup|suspension/i.test(m.category || '') ? 'tsp' : /drop/i.test(m.category || '') ? 'drop' : /capsule/i.test(m.category || '') ? 'capsule' : 'tablet';
    setForm((f) => ({
      ...f,
      medicineId: m.id,
      medicineName: m.name,
      generic: m.generic || '',
      doseUnit: unit,
      ...(rule ? { times: rule.times, doseQty: rule.dose } : {}),
      note: f.note || m.dosageNote || '',
    }));
    setSearch('');
    setTerm('');
  };

  const toggleTime = (t: string) =>
    setForm((f) => ({ ...f, times: f.times.includes(t) ? f.times.filter((x) => x !== t) : [...f.times, t].sort() }));

  const addCustom = () => {
    if (!/^\d{2}:\d{2}$/.test(customTime)) return;
    if (!form.times.includes(customTime)) set('times', [...form.times, customTime].sort());
    setCustomTime('');
  };

  const save = async () => {
    setError('');
    if (form.medicineName.trim().length < 2) return setError('Choose or write the medicine name.');
    if (!form.times.length) return setError('Choose at least one time.');
    const body: ReminderInput = {
      medicineId: form.medicineId,
      medicineName: form.medicineName.trim(),
      generic: form.generic.trim() || null,
      dose: [form.doseQty.trim(), form.doseUnit.trim()].filter(Boolean).join(' ') || null,
      times: form.times,
      meal: form.meal || null,
      note: form.note.trim() || null,
      qtyPerDose: form.qtyPerDose.trim() ? Number(form.qtyPerDose) : null,
      // only when changed: an untouched number keeps counting down by itself
      ...(form.stockQty !== (reminder?.stock ? String(reminder.stock.left) : '') ? { stockQty: form.stockQty.trim() ? Number(form.stockQty) : null } : {}),
      startDate: form.startDate,
      ...(form.mode === 'days' ? { days: Number(form.days) || 1 } : form.mode === 'until' ? { endDate: form.endDate || null } : { endDate: null }),
    };
    try {
      const res = reminder
        ? await update({ customerId, reminderId: reminder.id, body }).unwrap()
        : await add({ customerId, body }).unwrap();
      onSaved(res.message);
    } catch (e: any) {
      setError(e?.data?.message || 'Could not save.');
    }
  };

  const input = 'w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-1 focus:ring-violet-500 focus:bg-white';
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/50" onClick={() => !saving && onClose()} />
      <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl">
        <div className="sticky top-0 bg-white px-6 pt-5 pb-3 border-b border-slate-100 flex items-start justify-between gap-3 z-10">
          <div>
            <h3 className="text-base font-black">{reminder ? 'Edit medicine time' : 'Add medicine time'}</h3>
            <p className="text-xs text-slate-500">{name}'s app will ring at these times.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="h-8 w-8 rounded-full text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-4 text-xs">
          {/* medicine */}
          <div>
            <label className="font-bold text-slate-700">Medicine</label>
            {form.medicineName ? (
              <div className="mt-1.5 flex items-center justify-between gap-2 p-3 rounded-2xl bg-violet-50 border border-violet-100">
                <div className="min-w-0">
                  <div className="font-bold text-sm text-dark truncate">{form.medicineName}</div>
                  {form.generic && <div className="text-[11px] text-slate-500 truncate">{form.generic}</div>}
                </div>
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, medicineId: null, medicineName: '', generic: '' }))}
                  className="text-[11px] font-bold text-violet-700 hover:underline cursor-pointer shrink-0"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="mt-1.5">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search your stock, e.g. Napa" className={`${input} pl-9`} autoFocus />
                </div>
                {term.length >= 2 && (
                  <div className="mt-1.5 rounded-2xl border border-slate-100 divide-y divide-slate-50 overflow-hidden">
                    {isFetching && <div className="p-2.5 text-slate-400">Searching…</div>}
                    {(meds?.data || []).map((m) => (
                      <button key={m.id} type="button" onClick={() => pickMedicine(m)} className="w-full text-left p-2.5 hover:bg-violet-50 cursor-pointer">
                        <div className="font-bold text-dark">{m.name}</div>
                        <div className="text-[10.5px] text-slate-500">
                          {[m.generic, m.category, m.dosageRule].filter(Boolean).join(' · ')}
                        </div>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        set('medicineName', search.trim());
                        setSearch('');
                      }}
                      className="w-full text-left p-2.5 hover:bg-slate-50 text-violet-700 font-bold cursor-pointer"
                    >
                      Use “{search.trim()}” (not in stock)
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* dose */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-700">How much each time</label>
              <input value={form.doseQty} onChange={(e) => set('doseQty', e.target.value)} placeholder="1" className={`${input} mt-1.5`} />
            </div>
            <div>
              <label className="font-bold text-slate-700">Unit</label>
              <input value={form.doseUnit} onChange={(e) => set('doseUnit', e.target.value)} list="dose-units" placeholder="tablet" className={`${input} mt-1.5`} />
              <datalist id="dose-units">
                {['tablet', 'capsule', 'tsp', 'ml', 'drop', 'puff', 'sachet', 'injection'].map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </div>
          </div>

          {/* stock at home */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-700">Pieces per dose</label>
              <input type="number" min={0} step="0.5" value={form.qtyPerDose} onChange={(e) => set('qtyPerDose', e.target.value)} placeholder="1" className={`${input} mt-1.5`} />
            </div>
            <div>
              <label className="font-bold text-slate-700">Pieces at home now</label>
              <input type="number" min={0} value={form.stockQty} onChange={(e) => set('stockQty', e.target.value)} placeholder="Not counted" className={`${input} mt-1.5`} />
            </div>
            <p className="col-span-2 -mt-1 text-[10.5px] text-slate-500">The app tells the customer a few days before the medicine runs out. New purchases are added by themselves.</p>
          </div>

          {/* times */}
          <div>
            <label className="font-bold text-slate-700">Times of day (কয় বেলা)</label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {SLOTS.map((s) => {
                const on = form.times.includes(s.time);
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => toggleTime(s.time)}
                    aria-pressed={on}
                    className={`p-2.5 rounded-2xl border text-left cursor-pointer transition ${on ? 'border-violet-500 bg-violet-50' : 'border-slate-200 hover:border-slate-300'}`}
                  >
                    <div className={`font-black ${on ? 'text-violet-800' : 'text-slate-700'}`}>
                      {s.label} · {s.bn}
                    </div>
                    <div className="text-[11px] text-slate-500">{ampm(s.time)}</div>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {form.times
                .filter((t) => !SLOTS.some((s) => s.time === t))
                .map((t) => (
                  <span key={t} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-100 text-violet-800 font-bold">
                    {ampm(t)}
                    <button type="button" onClick={() => toggleTime(t)} aria-label={`Remove ${ampm(t)}`} className="cursor-pointer">
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              <input type="time" value={customTime} onChange={(e) => setCustomTime(e.target.value)} className="h-8 px-2 rounded-lg border border-slate-200 text-xs" aria-label="Other time" />
              <button
                type="button"
                onClick={addCustom}
                disabled={!customTime}
                className="h-8 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer disabled:opacity-40"
              >
                + Other time
              </button>
            </div>
          </div>

          {/* meal */}
          <div>
            <label className="font-bold text-slate-700">Food</label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {MEALS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => set('meal', form.meal === m.key ? '' : m.key)}
                  aria-pressed={form.meal === m.key}
                  className={`px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${form.meal === m.key ? 'border-violet-500 bg-violet-50 text-violet-800' : 'border-slate-200 text-slate-600'}`}
                >
                  {m.label} · {m.bn}
                </button>
              ))}
            </div>
          </div>

          {/* how long */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-700">Start</label>
              <input type="date" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} className={`${input} mt-1.5`} />
            </div>
            <div>
              <label className="font-bold text-slate-700">How long</label>
              <select value={form.mode} onChange={(e) => set('mode', e.target.value as Form['mode'])} className={`${input} mt-1.5`}>
                <option value="days">For some days</option>
                <option value="until">Until a date</option>
                <option value="always">Every day, no end</option>
              </select>
            </div>
            {form.mode === 'days' && (
              <div>
                <label className="font-bold text-slate-700">Days</label>
                <input type="number" min={1} max={365} value={form.days} onChange={(e) => set('days', e.target.value)} className={`${input} mt-1.5`} />
              </div>
            )}
            {form.mode === 'until' && (
              <div>
                <label className="font-bold text-slate-700">Last day</label>
                <input type="date" min={form.startDate} value={form.endDate} onChange={(e) => set('endDate', e.target.value)} className={`${input} mt-1.5`} />
              </div>
            )}
          </div>

          <div>
            <label className="font-bold text-slate-700">Note for the customer (optional)</label>
            <input value={form.note} onChange={(e) => set('note', e.target.value)} placeholder="e.g. Drink a full glass of water" maxLength={300} className={`${input} mt-1.5`} />
          </div>

          {error && <div className="p-2.5 rounded-2xl bg-rose-50 text-rose-700 font-semibold">{error}</div>}
        </div>

        <div className="sticky bottom-0 bg-white px-6 py-4 border-t border-slate-100 flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 h-11 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer">
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="flex-[2] h-11 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {reminder ? 'Save changes' : `Save · rings at ${form.times.map(ampm).join(', ') || '—'}`}
          </button>
        </div>
      </div>
    </div>
  );
};
