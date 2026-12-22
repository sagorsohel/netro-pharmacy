import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  Fingerprint,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Settings2,
  Smartphone,
  Trash2,
  Wifi,
  X,
  XCircle,
} from 'lucide-react';
import { useAppSelector } from '../../store/hooks';
import {
  useCreateAttendanceRecordMutation,
  useDecideAttendanceDeviceMutation,
  useGetAttendanceDailyQuery,
  useGetAttendanceDevicesQuery,
  useGetAttendanceMonthlyQuery,
  useGetAttendanceRecordsQuery,
  useGetAttendanceSettingsQuery,
  useRemoveAttendanceWifiMutation,
  useUpdateAttendanceRecordMutation,
  useUpdateAttendanceSettingsMutation,
  type AttendanceRecord,
  type DayStatus,
  type ListStatus,
  type StaffLite,
} from '../../store/api/attendanceApi';

// ---- helpers (all dates/times in Dhaka) --------------------------------------

const DHAKA = 'Asia/Dhaka';
const todayDhaka = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
const thisMonth = () => todayDhaka().slice(0, 7);
const timeOf = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: DHAKA }) : '—');
const hhmmOf = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: DHAKA }) : '');
const pretty = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const mins = (n?: number | null) => {
  const v = Number(n) || 0;
  if (v < 60) return `${v}m`;
  return `${Math.floor(v / 60)}h ${v % 60 ? `${v % 60}m` : ''}`.trim();
};
const dayLabel = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' });
const errText = (e: any, fallback: string) => e?.data?.message || fallback;
const firstOfMonth = () => `${thisMonth()}-01`;

const STATUS: Record<ListStatus, { label: string; cls: string }> = {
  present: { label: 'Present', cls: 'bg-emerald-50 text-emerald-700' },
  late: { label: 'Late', cls: 'bg-amber-50 text-amber-700' },
  absent: { label: 'Absent', cls: 'bg-rose-50 text-rose-700' },
  leave: { label: 'Leave', cls: 'bg-sky-50 text-sky-700' },
  off_day: { label: 'Off day', cls: 'bg-slate-100 text-slate-600' },
  not_yet: { label: 'Not in yet', cls: 'bg-slate-100 text-slate-600' },
  not_tracked: { label: '—', cls: 'bg-slate-50 text-slate-400' },
  upcoming: { label: '—', cls: 'bg-slate-50 text-slate-400' },
};
const FLAGS: Record<string, string> = {
  weak_wifi: 'Router id hidden (GPS checked)',
  low_accuracy: 'Rough GPS',
  shared_device: "Another staff's phone",
  off_day_work: 'Worked on off day',
  edited: 'Edited by manager',
  unverified: 'Not verified',
};
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const Chip: React.FC<{ s: ListStatus }> = ({ s }) => <span className={`px-2 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap ${STATUS[s]?.cls}`}>{STATUS[s]?.label || s}</span>;

const Flags: React.FC<{ r?: AttendanceRecord | null }> = ({ r }) =>
  r?.flags?.length ? (
    <div className="flex flex-wrap gap-1 mt-1">
      {r.flags.map((f) => (
        <span key={f} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[10px] font-bold" title={f}>
          <AlertTriangle className="h-3 w-3" /> {FLAGS[f] || f}
        </span>
      ))}
    </div>
  ) : null;

/** where/what the phone was when checking in */
const proofText = (r?: AttendanceRecord | null) => {
  const p = r?.checkInProof;
  if (!p) return '';
  return [p.ssid && `Wi-Fi ${p.ssid}`, p.distanceM !== null && p.distanceM !== undefined && `${p.distanceM} m away`, p.deviceName].filter(Boolean).join(' · ');
};

type Tab = 'today' | 'month' | 'records' | 'settings';

/**
 * Staff attendance: who came, who was late, monthly totals, corrections, and (owner/manager) the rules.
 * Staff check in / out themselves from the Netro app on the pharmacy Wi-Fi; Wi-Fi and location are saved from the app.
 */
export const AttendancePage: React.FC = () => {
  const user = useAppSelector((s) => s.auth.user);
  const isManager = user?.role === 'owner' || user?.role === 'manager';
  const [tab, setTab] = useState<Tab>('today');
  const { data: setup } = useGetAttendanceSettingsQuery();

  const tabs: { id: Tab; label: string; icon: React.ElementType; show: boolean }[] = [
    { id: 'today', label: 'Today', icon: Clock, show: true },
    { id: 'month', label: 'Monthly report', icon: CalendarDays, show: true },
    { id: 'records', label: 'Day by day', icon: Fingerprint, show: true },
    { id: 'settings', label: 'Settings', icon: Settings2, show: isManager },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-4 pb-16 text-dark">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shadow-emerald-600/30">
            <Fingerprint className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight">Staff Attendance</h1>
            <p className="text-xs text-slate-500">
              Staff check in from the Netro app on the pharmacy Wi-Fi ·{' '}
              {setup?.settings
                ? `In ${pretty(setup.settings.checkInStart)}–${pretty(setup.settings.checkInEnd)}, Out ${pretty(setup.settings.checkOutStart)}–${pretty(setup.settings.checkOutEnd)}`
                : '…'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1 bg-white border border-slate-200 rounded-2xl p-1">
          {tabs
            .filter((t) => t.show)
            .map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-xl text-xs font-bold cursor-pointer ${tab === t.id ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
              >
                <t.icon className="h-4 w-4" /> {t.label}
                {t.id === 'settings' && setup?.pendingDevices ? <span className="ml-1 h-5 min-w-5 px-1 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center">{setup.pendingDevices}</span> : null}
              </button>
            ))}
        </div>
      </div>

      {setup && !setup.settings.enabled && (
        <div className="p-3 rounded-2xl bg-amber-50 text-amber-800 text-xs font-semibold flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            App attendance is off. The owner/manager saves the pharmacy Wi-Fi and location from the Netro app (inside the pharmacy: Home → স্টাফ হাজিরা), then switches it on
            {isManager ? ' here in Settings or in the app' : ''}.
          </span>
        </div>
      )}

      {tab === 'today' && <TodayTab isManager={isManager} staff={setup?.staff || []} />}
      {tab === 'month' && <MonthTab />}
      {tab === 'records' && <RecordsTab isManager={isManager} staff={setup?.staff || []} />}
      {tab === 'settings' && isManager && <SettingsTab />}
    </div>
  );
};

// ---- Today --------------------------------------------------------------------

const TodayTab: React.FC<{ isManager: boolean; staff: StaffLite[] }> = ({ isManager, staff }) => {
  const [date, setDate] = useState(todayDhaka());
  const { data, isLoading, isFetching, refetch } = useGetAttendanceDailyQuery(date, { pollingInterval: date === todayDhaka() ? 60000 : 0 });
  const [edit, setEdit] = useState<EditTarget | null>(null);
  const t = data?.totals;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <input type="date" value={date} max={todayDhaka()} onChange={(e) => setDate(e.target.value || todayDhaka())} className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold" />
        <button type="button" onClick={() => refetch()} className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-emerald-700 cursor-pointer">
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} /> Refresh
        </button>
        {data?.offDay && <span className="text-xs font-bold text-slate-500">Weekly off day</span>}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Present" value={`${t?.present ?? 0}/${t?.staff ?? 0}`} tone="text-emerald-700" />
        <Stat label="Late" value={String(t?.late ?? 0)} tone="text-amber-700" />
        <Stat label="Absent" value={String(t?.absent ?? 0)} tone="text-rose-700" />
        <Stat label="Not in yet" value={String(t?.notYet ?? 0)} tone="text-slate-600" />
        <Stat label="Needs a look" value={String(t?.flagged ?? 0)} tone="text-amber-700" />
      </div>
      <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
        {isLoading ? (
          <Spinner />
        ) : !data?.staff.length ? (
          <div className="p-10 text-center text-xs text-slate-500">No staff to show.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10.5px] uppercase tracking-wide text-slate-400 border-b border-slate-100">
                  <th className="text-left px-5 py-2 font-bold">Staff</th>
                  <th className="text-left px-3 py-2 font-bold">Status</th>
                  <th className="text-left px-3 py-2 font-bold">Check-in</th>
                  <th className="text-left px-3 py-2 font-bold">Check-out</th>
                  <th className="text-left px-3 py-2 font-bold">Proof</th>
                  {isManager && <th className="text-right px-5 py-2 font-bold">Fix</th>}
                </tr>
              </thead>
              <tbody>
                {data.staff.map((x) => {
                  const r = x.record;
                  return (
                    <tr key={x.user.id} className="border-b border-slate-50 align-top">
                      <td className="px-5 py-3">
                        <div className="font-bold">{x.user.name}</div>
                        <div className="text-[10.5px] text-slate-400 capitalize">{x.user.role}</div>
                      </td>
                      <td className="px-3 py-3">
                        <Chip s={x.status} />
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-mono font-bold">{timeOf(r?.checkInAt)}</div>
                        {r?.lateMinutes ? <div className="text-[10.5px] text-amber-700 font-bold">{mins(r.lateMinutes)} late</div> : null}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-mono font-bold">{r?.checkOutStatus === 'missing' ? 'Missing' : timeOf(r?.checkOutAt)}</div>
                        {r?.earlyMinutes ? <div className="text-[10.5px] text-amber-700 font-bold">{mins(r.earlyMinutes)} early</div> : null}
                        {r?.note ? <div className="text-[10.5px] text-slate-500 max-w-[220px]">“{r.note}”</div> : null}
                      </td>
                      <td className="px-3 py-3 text-[10.5px] text-slate-500">
                        {proofText(r)}
                        <Flags r={r} />
                        {r?.editedReason ? <div className="text-[10.5px] text-sky-700 mt-1">Edited by {r.editedByName}: {r.editedReason}</div> : null}
                      </td>
                      {isManager && (
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setEdit(r ? { kind: 'edit', record: r } : { kind: 'new', userId: x.user.id, name: x.user.name, date })}
                            className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-600 hover:text-emerald-700 cursor-pointer"
                          >
                            {r ? <Pencil className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />} {r ? 'Edit' : 'Add'}
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {edit && <EditModal target={edit} staff={staff} onClose={() => setEdit(null)} />}
    </>
  );
};

// ---- Month --------------------------------------------------------------------

const MonthTab: React.FC = () => {
  const [month, setMonth] = useState(thisMonth());
  const { data, isLoading, isFetching } = useGetAttendanceMonthlyQuery(month);

  const csv = () => {
    if (!data) return;
    const head = ['Staff', 'Role', 'Working days', 'Present', 'Late days', 'Late minutes', 'Early leave', 'Early minutes', 'Absent', 'Leave', 'Missing check-out', 'Worked hours'];
    const rows = data.staff.map((x) => [
      x.user.name,
      x.user.role,
      data.workingDays,
      x.summary.present,
      x.summary.late,
      x.summary.lateMinutes,
      x.summary.earlyLeave,
      x.summary.earlyMinutes,
      x.summary.absent,
      x.summary.leave,
      x.summary.missingCheckOut,
      (x.summary.workedMinutes / 60).toFixed(1),
    ]);
    download(`attendance-${month}.csv`, [head, ...rows]);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <input type="month" value={month} max={thisMonth()} onChange={(e) => setMonth(e.target.value || thisMonth())} className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold" />
        <button type="button" onClick={csv} disabled={!data} className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-emerald-700 cursor-pointer disabled:opacity-50">
          <Download className="h-4 w-4" /> Download CSV
        </button>
        {isFetching && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
        {data && <span className="text-xs text-slate-500">{data.workingDays} working day(s) counted so far</span>}
      </div>
      <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
        {isLoading ? (
          <Spinner />
        ) : !data?.staff.length ? (
          <div className="p-10 text-center text-xs text-slate-500">No staff to show.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10.5px] uppercase tracking-wide text-slate-400 border-b border-slate-100">
                  <th className="text-left px-5 py-2 font-bold">Staff</th>
                  <th className="text-right px-3 py-2 font-bold">Present</th>
                  <th className="text-right px-3 py-2 font-bold">Late</th>
                  <th className="text-right px-3 py-2 font-bold">Early leave</th>
                  <th className="text-right px-3 py-2 font-bold">Absent</th>
                  <th className="text-right px-3 py-2 font-bold">Leave</th>
                  <th className="text-right px-3 py-2 font-bold">No check-out</th>
                  <th className="text-right px-5 py-2 font-bold">Worked</th>
                </tr>
              </thead>
              <tbody>
                {data.staff.map((x) => (
                  <tr key={x.user.id} className="border-b border-slate-50">
                    <td className="px-5 py-3 font-bold">{x.user.name}</td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-emerald-700">
                      {x.summary.present}/{data.workingDays}
                    </td>
                    <td className="px-3 py-3 text-right font-mono">
                      {x.summary.late} <span className="text-slate-400">({mins(x.summary.lateMinutes)})</span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono">
                      {x.summary.earlyLeave} <span className="text-slate-400">({mins(x.summary.earlyMinutes)})</span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-rose-700 font-bold">{x.summary.absent}</td>
                    <td className="px-3 py-3 text-right font-mono">{x.summary.leave}</td>
                    <td className="px-3 py-3 text-right font-mono">{x.summary.missingCheckOut}</td>
                    <td className="px-5 py-3 text-right font-mono">{(x.summary.workedMinutes / 60).toFixed(1)}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
};

// ---- Records ------------------------------------------------------------------

const RecordsTab: React.FC<{ isManager: boolean; staff: StaffLite[] }> = ({ isManager, staff }) => {
  const [from, setFrom] = useState(firstOfMonth());
  const [to, setTo] = useState(todayDhaka());
  const [userId, setUserId] = useState('');
  const { data, isLoading, isFetching, error } = useGetAttendanceRecordsQuery({ from, to, userId: userId || undefined });
  const [edit, setEdit] = useState<EditTarget | null>(null);
  const rows = data?.records || [];

  const csv = () =>
    download(`attendance-${from}-to-${to}.csv`, [
      ['Date', 'Staff', 'Status', 'Check-in', 'Late min', 'Check-out', 'Early min', 'Worked min', 'Note', 'Flags', 'Wi-Fi', 'Distance m', 'Edited by', 'Edit reason'],
      ...rows.map((r) => [
        r.workDate,
        r.userName || r.userId,
        r.dayStatus,
        hhmmOf(r.checkInAt),
        r.lateMinutes,
        r.checkOutStatus === 'missing' ? 'missing' : hhmmOf(r.checkOutAt),
        r.earlyMinutes,
        r.workedMinutes ?? '',
        r.note || '',
        (r.flags || []).join(' '),
        r.checkInProof?.ssid || '',
        r.checkInProof?.distanceM ?? '',
        r.editedByName || '',
        r.editedReason || '',
      ]),
    ]);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value || firstOfMonth())} className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold" />
        <span className="text-xs text-slate-400">to</span>
        <input type="date" value={to} min={from} max={todayDhaka()} onChange={(e) => setTo(e.target.value || todayDhaka())} className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold" />
        <select value={userId} onChange={(e) => setUserId(e.target.value)} className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold">
          <option value="">All staff</option>
          {staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <button type="button" onClick={csv} disabled={!rows.length} className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-emerald-700 cursor-pointer disabled:opacity-50">
          <Download className="h-4 w-4" /> CSV
        </button>
        {isManager && (
          <button type="button" onClick={() => setEdit({ kind: 'new', userId: userId || staff[0]?.id || '', name: '', date: todayDhaka() })} className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
            <Plus className="h-4 w-4" /> Add leave / entry
          </button>
        )}
        {isFetching && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
      </div>
      {error && <div className="p-3 rounded-2xl bg-rose-50 text-rose-700 text-xs font-semibold">{errText(error, 'Could not load attendance.')}</div>}
      <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
        {isLoading ? (
          <Spinner />
        ) : !rows.length ? (
          <div className="p-10 text-center text-xs text-slate-500">No attendance in these days.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10.5px] uppercase tracking-wide text-slate-400 border-b border-slate-100">
                  <th className="text-left px-5 py-2 font-bold">Day</th>
                  <th className="text-left px-3 py-2 font-bold">Staff</th>
                  <th className="text-left px-3 py-2 font-bold">Status</th>
                  <th className="text-left px-3 py-2 font-bold">In</th>
                  <th className="text-left px-3 py-2 font-bold">Out</th>
                  <th className="text-left px-3 py-2 font-bold">Notes</th>
                  {isManager && <th className="text-right px-5 py-2 font-bold">Fix</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-slate-50 align-top">
                    <td className="px-5 py-3 font-bold whitespace-nowrap">{dayLabel(r.workDate)}</td>
                    <td className="px-3 py-3">{r.userName}</td>
                    <td className="px-3 py-3">
                      <Chip s={r.dayStatus} />
                    </td>
                    <td className="px-3 py-3 font-mono">
                      {timeOf(r.checkInAt)}
                      {r.lateMinutes ? <span className="text-amber-700 font-bold"> +{mins(r.lateMinutes)}</span> : null}
                    </td>
                    <td className="px-3 py-3 font-mono">
                      {r.checkOutStatus === 'missing' ? <span className="text-rose-700 font-bold">Missing</span> : timeOf(r.checkOutAt)}
                      {r.earlyMinutes ? <span className="text-amber-700 font-bold"> −{mins(r.earlyMinutes)}</span> : null}
                    </td>
                    <td className="px-3 py-3 text-[10.5px] text-slate-500 max-w-[280px]">
                      {r.note ? <div>“{r.note}”</div> : null}
                      <Flags r={r} />
                      {r.editedReason ? <div className="text-sky-700 mt-1">Edited by {r.editedByName}: {r.editedReason}</div> : null}
                    </td>
                    {isManager && (
                      <td className="px-5 py-3 text-right">
                        <button type="button" onClick={() => setEdit({ kind: 'edit', record: r })} className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-600 hover:text-emerald-700 cursor-pointer">
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {edit && <EditModal target={edit} staff={staff} onClose={() => setEdit(null)} />}
    </>
  );
};

// ---- Edit / add modal -------------------------------------------------------------

type EditTarget = { kind: 'edit'; record: AttendanceRecord } | { kind: 'new'; userId: string; name: string; date: string };

const EditModal: React.FC<{ target: EditTarget; staff: StaffLite[]; onClose: () => void }> = ({ target, staff, onClose }) => {
  const rec = target.kind === 'edit' ? target.record : null;
  const [userId, setUserId] = useState(target.kind === 'new' ? target.userId : rec!.userId);
  const [date, setDate] = useState(target.kind === 'new' ? target.date : rec!.workDate);
  const [status, setStatus] = useState<DayStatus>(rec?.dayStatus || 'leave');
  const [inT, setInT] = useState(hhmmOf(rec?.checkInAt));
  const [outT, setOutT] = useState(hhmmOf(rec?.checkOutAt));
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [update, u] = useUpdateAttendanceRecordMutation();
  const [create, c] = useCreateAttendanceRecordMutation();
  const worked = status === 'present' || status === 'late';

  const submit = async () => {
    setErr(null);
    if (reason.trim().length < 3) return setErr('Write why you are changing this.');
    try {
      if (rec) {
        await update({ id: rec.id, dayStatus: status, reason: reason.trim(), ...(worked ? { checkInTime: inT || null, checkOutTime: outT || null } : {}) }).unwrap();
      } else {
        await create({ userId, workDate: date, dayStatus: status, reason: reason.trim(), ...(worked ? { checkInTime: inT, ...(outT ? { checkOutTime: outT } : {}) } : {}) }).unwrap();
      }
      onClose();
    } catch (e) {
      setErr(errText(e, 'Could not save.'));
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-3xl w-full max-w-md p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black">{rec ? `Fix ${rec.userName} · ${dayLabel(rec.workDate)}` : 'Add leave / attendance'}</h2>
          <button type="button" onClick={onClose} className="h-8 w-8 rounded-xl hover:bg-slate-100 flex items-center justify-center cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
        {!rec && (
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] font-bold text-slate-500">
              Staff
              <select value={userId} onChange={(e) => setUserId(e.target.value)} className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-dark">
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[11px] font-bold text-slate-500">
              Date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-dark" />
            </label>
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          {(['present', 'late', 'absent', 'leave', 'off_day'] as DayStatus[]).map((s) => (
            <button key={s} type="button" onClick={() => setStatus(s)} className={`px-3 h-8 rounded-lg text-[11px] font-bold cursor-pointer ${status === s ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
              {STATUS[s].label}
            </button>
          ))}
        </div>
        {worked && (
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] font-bold text-slate-500">
              Check-in (Dhaka)
              <input type="time" value={inT} onChange={(e) => setInT(e.target.value)} className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-dark" />
            </label>
            <label className="text-[11px] font-bold text-slate-500">
              Check-out
              <input type="time" value={outT} onChange={(e) => setOutT(e.target.value)} className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-dark" />
            </label>
            <p className="col-span-2 text-[10.5px] text-slate-500">Late / early is worked out again from these times. “Present” or “Late” follows the time.</p>
          </div>
        )}
        <label className="block text-[11px] font-bold text-slate-500">
          Reason (staff and reports will show it)
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Router was off, came at 9:05" className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-dark" maxLength={300} />
        </label>
        {err && <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold">{err}</div>}
        <button type="button" onClick={submit} disabled={u.isLoading || c.isLoading} className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer disabled:opacity-60">
          {u.isLoading || c.isLoading ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
};

// ---- Settings (owner / manager) ----------------------------------------------------

const SettingsTab: React.FC = () => {
  const { data, isLoading } = useGetAttendanceSettingsQuery();
  const { data: devices = [] } = useGetAttendanceDevicesQuery();
  const [save, saving] = useUpdateAttendanceSettingsMutation();
  const [removeWifi] = useRemoveAttendanceWifiMutation();
  const [decide] = useDecideAttendanceDeviceMutation();
  const [form, setForm] = useState<any>(null);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (data?.settings) setForm({ ...data.settings });
  }, [data]);

  const pending = useMemo(() => devices.filter((d) => d.status === 'pending'), [devices]);
  if (isLoading || !form || !data) return <Spinner />;

  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const submit = async (patch?: any) => {
    setFlash(null);
    try {
      const body = patch || {
        checkInStart: form.checkInStart,
        checkInEnd: form.checkInEnd,
        checkInOpensBefore: Number(form.checkInOpensBefore) || 0,
        checkOutStart: form.checkOutStart,
        checkOutEnd: form.checkOutEnd,
        requireWifi: form.requireWifi,
        requireLocation: form.requireLocation,
        radiusM: Number(form.radiusM) || 100,
        weeklyOffDays: form.weeklyOffDays,
        exemptUserIds: form.exemptUserIds,
      };
      await save(body).unwrap();
      setFlash({ ok: true, text: patch?.enabled === true ? 'Attendance is on. Absences count from today.' : patch?.enabled === false ? 'Attendance is off.' : 'Settings saved.' });
    } catch (e) {
      setFlash({ ok: false, text: errText(e, 'Could not save.') });
    }
  };
  const toggleDay = (i: number) => set('weeklyOffDays', form.weeklyOffDays.includes(i) ? form.weeklyOffDays.filter((x: number) => x !== i) : [...form.weeklyOffDays, i]);
  const toggleExempt = (id: string) => set('exemptUserIds', form.exemptUserIds.includes(id) ? form.exemptUserIds.filter((x: string) => x !== id) : [...form.exemptUserIds, id]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {flash && <div className={`lg:col-span-2 p-3 rounded-2xl text-xs font-semibold ${flash.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{flash.text}</div>}

      <Box title="App attendance" icon={Fingerprint}>
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs text-slate-600">{data.settings.enabled ? `On since ${data.settings.startDate}` : 'Off'}</div>
          <button
            type="button"
            onClick={() => submit({ enabled: !data.settings.enabled })}
            disabled={saving.isLoading}
            className={`px-4 h-10 rounded-xl text-xs font-bold cursor-pointer ${data.settings.enabled ? 'bg-rose-50 text-rose-700' : 'bg-emerald-600 text-white'}`}
          >
            {data.settings.enabled ? 'Switch off' : 'Switch on'}
          </button>
        </div>
        <ul className="mt-3 space-y-1.5 text-xs">
          <li className="flex items-center gap-2">
            {data.networks.length ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-slate-300" />} Pharmacy Wi-Fi saved ({data.networks.length})
          </li>
          <li className="flex items-center gap-2">
            {data.location ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-slate-300" />} Pharmacy location {data.location?.source === 'pharmacy' ? '(from the delivery address)' : ''}
          </li>
        </ul>
      </Box>

      <Box title="Duty time (Dhaka)" icon={Clock}>
        <div className="grid grid-cols-2 gap-2">
          {[
            ['checkInStart', 'In from'],
            ['checkInEnd', 'In until (later = late)'],
            ['checkOutStart', 'Out from (before = early)'],
            ['checkOutEnd', 'Out until'],
          ].map(([k, label]) => (
            <label key={k} className="text-[11px] font-bold text-slate-500">
              {label}
              <input type="time" value={form[k]} onChange={(e) => set(k, e.target.value)} className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-dark" />
            </label>
          ))}
          <label className="text-[11px] font-bold text-slate-500">
            Check-in opens (minutes before)
            <input type="number" min={0} max={240} value={form.checkInOpensBefore} onChange={(e) => set('checkInOpensBefore', e.target.value)} className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-dark" />
          </label>
          <label className="text-[11px] font-bold text-slate-500">
            Must be within (metres)
            <input type="number" min={20} max={1000} value={form.radiusM} onChange={(e) => set('radiusM', e.target.value)} className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-dark" />
          </label>
        </div>
        <div className="mt-3 text-[11px] font-bold text-slate-500">Weekly off days</div>
        <div className="flex flex-wrap gap-1.5 mt-1">
          {WEEK.map((d, i) => (
            <button key={d} type="button" onClick={() => toggleDay(i)} className={`px-3 h-8 rounded-lg text-[11px] font-bold cursor-pointer ${form.weeklyOffDays.includes(i) ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
              {d}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold text-slate-600">
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={form.requireWifi} onChange={(e) => set('requireWifi', e.target.checked)} /> Must be on pharmacy Wi-Fi
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={form.requireLocation} onChange={(e) => set('requireLocation', e.target.checked)} /> Must be at the pharmacy (GPS)
          </label>
        </div>
        <p className="mt-2 text-[10.5px] text-slate-500">Both on is the safe choice: a Wi-Fi name alone can be copied with a phone hotspot.</p>
        <button type="button" onClick={() => submit()} disabled={saving.isLoading} className="mt-3 w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60">
          {saving.isLoading ? 'Saving…' : 'Save settings'}
        </button>
      </Box>

      <Box title="Pharmacy Wi-Fi" icon={Wifi}>
        <p className="text-[11px] text-slate-500 mb-2">To add one, open the Netro app inside the pharmacy, connect to the Wi-Fi and press “এই Wi-Fi সেভ করুন”. A browser cannot read Wi-Fi. No password is needed.</p>
        {data.networks.length === 0 ? (
          <div className="text-xs text-slate-500">None saved yet.</div>
        ) : (
          data.networks.map((w) => (
            <div key={w.id} className="flex items-center gap-2 py-2 border-b border-slate-50 text-xs">
              <Wifi className="h-4 w-4 text-emerald-600" />
              <div className="flex-1">
                <div className="font-bold">{w.ssid}</div>
                <div className="text-[10.5px] text-slate-400 font-mono">
                  {w.bssid} · {w.addedByName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => window.confirm(`Remove "${w.ssid}"? Staff can't check in from this router after that.`) && removeWifi(w.id)}
                className="h-8 w-8 rounded-lg hover:bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"
                title="Remove"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-600">
          <MapPin className="h-4 w-4 text-sky-600" />
          {data.location ? `Location ${data.location.lat.toFixed(5)}, ${data.location.lng.toFixed(5)}` : 'Location not set (set it from the app inside the pharmacy)'}
        </div>
      </Box>

      <Box title="Phones" icon={Smartphone}>
        <p className="text-[11px] text-slate-500 mb-2">A staff member's first phone is approved by itself. A new phone waits here, so nobody checks in for someone else.</p>
        {devices.length === 0 ? (
          <div className="text-xs text-slate-500">No phones yet.</div>
        ) : (
          [...pending, ...devices.filter((d) => d.status !== 'pending')].map((d) => (
            <div key={d.id} className="flex items-center gap-2 py-2 border-b border-slate-50 text-xs">
              <div className="flex-1">
                <div className="font-bold">{d.userName}</div>
                <div className="text-[10.5px] text-slate-400">
                  {d.deviceName || d.deviceId} · {d.status}
                </div>
              </div>
              {d.status !== 'approved' && (
                <button type="button" onClick={() => decide({ id: d.id, status: 'approved' })} className="px-2.5 h-8 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer">
                  Approve
                </button>
              )}
              {d.status !== 'blocked' && (
                <button type="button" onClick={() => decide({ id: d.id, status: 'blocked' })} className="px-2.5 h-8 rounded-lg bg-rose-50 text-rose-700 text-[11px] font-bold cursor-pointer">
                  Block
                </button>
              )}
            </div>
          ))
        )}
      </Box>

      <Box title="Who does not need to check in" icon={CheckCircle2}>
        <p className="text-[11px] text-slate-500 mb-2">Owners never need to. Tick anyone else who should not be counted absent.</p>
        <div className="flex flex-wrap gap-2">
          {data.staff
            .filter((s) => s.role !== 'owner')
            .map((s) => (
              <label key={s.id} className={`inline-flex items-center gap-2 px-3 h-9 rounded-xl border text-xs font-bold cursor-pointer ${form.exemptUserIds.includes(s.id) ? 'border-sky-300 bg-sky-50 text-sky-800' : 'border-slate-200 text-slate-600'}`}>
                <input type="checkbox" checked={form.exemptUserIds.includes(s.id)} onChange={() => toggleExempt(s.id)} /> {s.name}
              </label>
            ))}
        </div>
        <button type="button" onClick={() => submit()} disabled={saving.isLoading} className="mt-3 w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60">
          Save
        </button>
      </Box>
    </div>
  );
};

// ---- small pieces ------------------------------------------------------------------

const Box: React.FC<{ title: string; icon: React.ElementType; children: React.ReactNode }> = ({ title, icon: Icon, children }) => (
  <div className="bg-white rounded-3xl border border-slate-100 p-5">
    <div className="flex items-center gap-2 mb-3">
      <Icon className="h-4 w-4 text-emerald-600" />
      <h2 className="text-sm font-black">{title}</h2>
    </div>
    {children}
  </div>
);

const Stat: React.FC<{ label: string; value: string; tone: string }> = ({ label, value, tone }) => (
  <div className="bg-white rounded-3xl border border-slate-100 p-4">
    <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">{label}</div>
    <div className={`text-xl font-black font-mono ${tone}`}>{value}</div>
  </div>
);

const Spinner = () => (
  <div className="h-32 flex items-center justify-center text-slate-400">
    <Loader2 className="h-6 w-6 animate-spin" />
  </div>
);

function download(name: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default AttendancePage;
