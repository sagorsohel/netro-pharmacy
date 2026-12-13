import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  CalendarDays,
  CheckCircle2,
  Clock,
  HandCoins,
  Loader2,
  Lock,
  Pencil,
  Printer,
  Receipt,
  RotateCcw,
  Smartphone,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import {
  useGetStaffSalesQuery,
  useSaveStaffHandoverMutation,
  type HandoverStatus,
  type StaffSalesRow,
} from '../../store/api/reportApi';

const tk = (n: number | null | undefined) => `৳${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const todayDhaka = () => new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);
const addDays = (ymd: string, n: number) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const dayName = (ymd: string, today: string) => {
  if (ymd === today) return 'Today';
  if (ymd === addDays(today, -1)) return 'Yesterday';
  return new Date(`${ymd}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
};
const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

const STATUS: Record<HandoverStatus, { label: string; bn: string; cls: string; icon: React.ElementType }> = {
  received: { label: 'Given to owner', bn: 'জমা দিয়েছে', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  partial: { label: 'Partly given', bn: 'কিছু বাকি', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: AlertCircle },
  pending: { label: 'Not given yet', bn: 'জমা দেয়নি', cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: Clock },
  nothing: { label: 'No cash', bn: 'নগদ নেই', cls: 'bg-slate-50 text-slate-500 border-slate-200', icon: Wallet },
};

const RANGES = [
  { k: 'today', label: 'Today', get: (t: string) => [t, t] },
  { k: 'yesterday', label: 'Yesterday', get: (t: string) => [addDays(t, -1), addDays(t, -1)] },
  { k: '7', label: 'Last 7 days', get: (t: string) => [addDays(t, -6), t] },
  { k: 'month', label: 'This month', get: (t: string) => [`${t.slice(0, 8)}01`, t] },
  { k: '30', label: 'Last 30 days', get: (t: string) => [addDays(t, -29), t] },
] as const;

/**
 * Staff Sales History: each staff member's sales per day and whether they gave the cash to the owner.
 * Owner / admin record the handover; everyone else only looks (staff see only their own days).
 */
export const StaffSalesPage: React.FC = () => {
  const today = todayDhaka();
  const [range, setRange] = useState<string>('7');
  const [from, setFrom] = useState(addDays(today, -6));
  const [to, setTo] = useState(today);
  const [sellerId, setSellerId] = useState('all');
  const [status, setStatus] = useState('all');
  const { data, isLoading, isFetching, isError, error } = useGetStaffSalesQuery({ from, to, sellerId, status });
  const [editing, setEditing] = useState<StaffSalesRow | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [save, saveState] = useSaveStaffHandoverMutation();

  const pickRange = (k: string) => {
    const r = RANGES.find((x) => x.k === k);
    setRange(k);
    if (r) {
      const [f, t] = r.get(today);
      setFrom(f);
      setTo(t);
    }
  };

  // rows grouped by day for the table
  const days = useMemo(() => {
    const map = new Map<string, StaffSalesRow[]>();
    for (const r of data?.rows || []) map.set(r.date, [...(map.get(r.date) || []), r]);
    return [...map.entries()];
  }, [data]);

  const quickReceive = async (r: StaffSalesRow) => {
    setMsg(null);
    try {
      const res = await save({ sellerId: r.sellerId, date: r.date, amount: r.cashToHandOver, expectedAmount: r.cashToHandOver }).unwrap();
      setMsg({ ok: true, text: res.message });
    } catch (e: any) {
      setMsg({ ok: false, text: e?.data?.message || 'Could not save.' });
    }
  };

  const t = data?.totals;
  const canUpdate = Boolean(data?.canUpdate);

  return (
    <div className="max-w-7xl mx-auto space-y-4 pb-16 text-dark print:pb-0">
      {/* header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shadow-emerald-600/30">
            <HandCoins className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight">Staff Sales History</h1>
            <p className="text-xs text-slate-500">
              {data?.seesAll === false
                ? 'Your daily sales and the cash you gave to the owner'
                : 'Daily sales of each staff member and whether they gave the cash to the owner (জমা)'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          {!canUpdate && data && (
            <span className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl bg-slate-100 text-slate-500 text-[11px] font-bold">
              <Lock className="h-3.5 w-3.5" /> Only the owner or admin can update
            </span>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-emerald-700 cursor-pointer"
          >
            <Printer className="h-4 w-4" /> Print
          </button>
        </div>
      </div>

      {/* filters */}
      <div className="bg-white rounded-3xl border border-slate-100 p-3 flex flex-col xl:flex-row xl:items-center gap-3 print:hidden">
        <div className="flex gap-1 overflow-x-auto no-scrollbar">
          {RANGES.map((r) => (
            <button
              key={r.k}
              type="button"
              onClick={() => pickRange(r.k)}
              className={`shrink-0 px-3 h-9 rounded-xl text-xs font-bold cursor-pointer transition ${
                range === r.k ? 'bg-emerald-600 text-white' : 'text-slate-500 hover:bg-slate-50 hover:text-dark'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
          <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
            <CalendarDays className="h-3.5 w-3.5" />
            <input
              type="date"
              value={from}
              max={to}
              onChange={(e) => {
                setFrom(e.target.value);
                setRange('custom');
              }}
              className="h-9 px-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-dark"
              aria-label="From date"
            />
            to
            <input
              type="date"
              value={to}
              min={from}
              max={today}
              onChange={(e) => {
                setTo(e.target.value);
                setRange('custom');
              }}
              className="h-9 px-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-dark"
              aria-label="To date"
            />
          </label>
          {data?.seesAll !== false && (
            <select
              value={sellerId}
              onChange={(e) => setSellerId(e.target.value)}
              className="h-9 px-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold"
              aria-label="Staff"
            >
              <option value="all">All staff</option>
              {(data?.staff || []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.role}){s.isActive ? '' : ' · inactive'}
                </option>
              ))}
              <option value="none">Seller not recorded</option>
            </select>
          )}
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-9 px-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold"
            aria-label="Handover status"
          >
            <option value="all">Any status</option>
            <option value="pending">Not given / partly given</option>
            <option value="received">Given to owner</option>
            <option value="nothing">No cash</option>
          </select>
        </div>
      </div>

      <div className="hidden print:block text-xs">
        Staff Sales History · {from} → {to}
      </div>

      {isError ? (
        <div className="p-4 rounded-3xl bg-rose-50 border border-rose-100 text-rose-700 text-sm font-semibold">
          {(error as any)?.data?.message || 'Could not load the report.'}
        </div>
      ) : isLoading || !data || !t ? (
        <div className="h-48 flex items-center justify-center text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : (
        <>
          {/* summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total sales', value: tk(t.sales), sub: `${t.invoices} invoices · due ${tk(t.due)}`, icon: Receipt, tone: 'text-dark', bg: 'bg-slate-100 text-slate-600' },
              { label: 'Cash staff should give', value: tk(t.cashToHandOver), sub: `cash sales + ${tk(t.dueCollected)} due collected`, icon: Banknote, tone: 'text-dark', bg: 'bg-sky-100 text-sky-700' },
              { label: 'Given to owner', value: tk(t.received), sub: 'recorded by the owner', icon: CheckCircle2, tone: 'text-emerald-700', bg: 'bg-emerald-100 text-emerald-700' },
              { label: 'Still with staff', value: tk(t.short), sub: `${t.pendingDays} day(s) not fully given`, icon: AlertCircle, tone: t.short > 0 ? 'text-rose-600' : 'text-dark', bg: 'bg-rose-100 text-rose-600' },
            ].map((c) => (
              <div key={c.label} className="bg-white rounded-3xl border border-slate-100 p-4 flex items-center gap-3">
                <span className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 ${c.bg}`}>
                  <c.icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">{c.label}</div>
                  <div className={`text-lg font-black font-mono ${c.tone}`}>{c.value}</div>
                  <div className="text-[11px] text-slate-500 truncate">{c.sub}</div>
                </div>
              </div>
            ))}
          </div>

          {/* per staff */}
          {data.staffTotals.length > 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {data.staffTotals.map((s) => (
                <button
                  key={s.sellerId}
                  type="button"
                  onClick={() => setSellerId(sellerId === s.sellerId ? 'all' : s.sellerId)}
                  className={`text-left bg-white rounded-3xl border p-3.5 transition cursor-pointer print:break-inside-avoid ${
                    sellerId === s.sellerId ? 'border-emerald-400 ring-2 ring-emerald-100' : 'border-slate-100 hover:border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="h-8 w-8 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center text-xs font-black">
                      {s.sellerName.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-black truncate">{s.sellerName}</div>
                      <div className="text-[10.5px] text-slate-400 capitalize">
                        {s.sellerRole || 'staff'} · {s.days} day(s) · {s.invoices} invoices
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-1 text-[11px]">
                    <span className="text-slate-500">Sales</span>
                    <span className="text-right font-mono font-bold">{tk(s.sales)}</span>
                    <span className="text-slate-500">Cash to give</span>
                    <span className="text-right font-mono font-bold">{tk(s.cashToHandOver)}</span>
                    <span className="text-slate-500">Still with staff</span>
                    <span className={`text-right font-mono font-black ${s.short > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                      {s.short > 0 ? tk(s.short) : 'All given ✓'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {msg && (
            <div className={`p-3 rounded-2xl text-xs font-semibold ${msg.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-100' : 'bg-rose-50 text-rose-700 border border-rose-100'}`}>
              {msg.text}
            </div>
          )}

          {/* day by day */}
          <div className={`bg-white rounded-3xl border border-slate-100 overflow-hidden ${isFetching ? 'opacity-70' : ''}`}>
            {days.length === 0 ? (
              <div className="p-12 text-center">
                <UserRound className="h-8 w-8 text-slate-300 mx-auto" />
                <div className="text-sm font-bold mt-2">No sales in these days</div>
                <div className="text-xs text-slate-500 mt-1">Try another date range or staff.</div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50/80 text-[10.5px] uppercase tracking-wide text-slate-400">
                      <th className="text-left py-2.5 px-4 font-bold">Staff</th>
                      <th className="text-right py-2.5 px-3 font-bold">Sales</th>
                      <th className="text-left py-2.5 px-3 font-bold">How paid</th>
                      <th className="text-right py-2.5 px-3 font-bold">Due given</th>
                      <th className="text-right py-2.5 px-3 font-bold">Due collected</th>
                      <th className="text-right py-2.5 px-3 font-bold">Cash to give</th>
                      <th className="text-left py-2.5 px-3 font-bold">Owner received</th>
                      {canUpdate && <th className="py-2.5 px-4 print:hidden" />}
                    </tr>
                  </thead>
                  {days.map(([date, rows]) => {
                    const dayTotal = rows.reduce((a, r) => a + r.sales, 0);
                    const dayShort = rows.reduce((a, r) => a + r.short, 0);
                    return (
                      <tbody key={date} className="print:break-inside-avoid">
                        <tr className="border-t border-slate-100 bg-emerald-50/40">
                          <td colSpan={canUpdate ? 8 : 7} className="py-2 px-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-black text-emerald-800">
                                {dayName(date, data.today)} <span className="font-mono text-[10.5px] text-slate-400 ml-1">{date}</span>
                              </span>
                              <span className="text-[11px] text-slate-500">
                                Sales <b className="font-mono text-dark">{tk(dayTotal)}</b>
                                {dayShort > 0 && (
                                  <>
                                    {' '}· still with staff <b className="font-mono text-rose-600">{tk(dayShort)}</b>
                                  </>
                                )}
                              </span>
                            </div>
                          </td>
                        </tr>
                        {rows.map((r) => {
                          const st = STATUS[r.status];
                          return (
                            <tr key={`${r.date}-${r.sellerId}`} className="border-t border-slate-50 align-top">
                              <td className="py-3 px-4">
                                <div className="font-bold text-dark">{r.sellerName}</div>
                                <div className="text-[10.5px] text-slate-400 capitalize">
                                  {r.sellerRole || 'staff'} · {r.invoices} invoice{r.invoices === 1 ? '' : 's'}
                                  {r.appOrders > 0 && (
                                    <span className="ml-1 inline-flex items-center gap-0.5 text-violet-600 normal-case">
                                      <Smartphone className="h-2.5 w-2.5" />
                                      {r.appOrders} app
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-bold">{tk(r.sales)}</td>
                              <td className="py-3 px-3">
                                {r.methods.length === 0 ? (
                                  <span className="text-slate-400">—</span>
                                ) : (
                                  <div className="space-y-0.5">
                                    {r.methods.map((m) => (
                                      <div key={m.method} className="flex justify-between gap-3 text-[11px]">
                                        <span className="text-slate-500">{m.method}</span>
                                        <span className="font-mono">{tk(m.amount)}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-3 text-right font-mono text-amber-700">{r.due > 0 ? tk(r.due) : '—'}</td>
                              <td className="py-3 px-3 text-right font-mono">{r.dueCollected > 0 ? tk(r.dueCollected) : '—'}</td>
                              <td className="py-3 px-3 text-right font-mono font-black text-dark">{tk(r.cashToHandOver)}</td>
                              <td className="py-3 px-3">
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-bold ${st.cls}`}>
                                  <st.icon className="h-3 w-3" />
                                  {st.label}
                                  <span className="font-normal opacity-80">· {st.bn}</span>
                                </span>
                                {r.received !== null && (
                                  <div className="mt-1 text-[10.5px] text-slate-500">
                                    <b className="font-mono text-dark">{tk(r.received)}</b>
                                    {r.status === 'partial' && <span className="text-rose-600 font-bold"> · {tk(r.short)} short</span>}
                                    {r.extra > 0 && <span className="text-sky-700 font-bold"> · {tk(r.extra)} more</span>}
                                    {r.handover?.receivedByName && (
                                      <>
                                        {' '}by {r.handover.receivedByName}, {when(r.handover.updatedAt || r.handover.receivedAt)}
                                      </>
                                    )}
                                  </div>
                                )}
                                {r.handover?.note && <div className="text-[10.5px] italic text-slate-500">“{r.handover.note}”</div>}
                              </td>
                              {canUpdate && (
                                <td className="py-3 px-4 text-right whitespace-nowrap print:hidden">
                                  {r.status === 'pending' && r.cashToHandOver > 0 ? (
                                    <div className="flex justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => quickReceive(r)}
                                        disabled={saveState.isLoading}
                                        className="h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                      >
                                        Received {tk(r.cashToHandOver)}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditing(r)}
                                        title="Other amount / note"
                                        aria-label={`Other amount for ${r.sellerName}`}
                                        className="h-8 w-8 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center justify-center cursor-pointer"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setEditing(r)}
                                      className="h-8 px-3 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                                    >
                                      <Pencil className="h-3 w-3" /> {r.received === null ? 'Record' : 'Change'}
                                    </button>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    );
                  })}
                </table>
              </div>
            )}
          </div>
          <p className="text-[11px] text-slate-400 print:hidden">
            Cash to give = cash sales (and cash on delivery for app orders) + cash due collected that day. bKash, card and bank payments are shown but not counted as
            cash in hand. Days follow Bangladesh time.
          </p>
        </>
      )}

      {editing && <HandoverModal row={editing} onClose={() => setEditing(null)} onSaved={(text) => { setMsg({ ok: true, text }); setEditing(null); }} />}
    </div>
  );
};

/** owner / admin: record what was received (any amount), add a note, or mark as not given */
const HandoverModal: React.FC<{ row: StaffSalesRow; onClose: () => void; onSaved: (msg: string) => void }> = ({ row, onClose, onSaved }) => {
  const [amount, setAmount] = useState(String(row.received ?? row.cashToHandOver));
  const [note, setNote] = useState(row.handover?.note || '');
  const [error, setError] = useState('');
  const [save, { isLoading }] = useSaveStaffHandoverMutation();
  const n = Number(amount);
  const diff = Number.isFinite(n) ? n - row.cashToHandOver : 0;

  const submit = async (received = true) => {
    setError('');
    if (received && (!Number.isFinite(n) || n < 0)) return setError('Write the amount received.');
    try {
      const res = await save(
        received
          ? { sellerId: row.sellerId, date: row.date, amount: n, expectedAmount: row.cashToHandOver, note: note.trim() }
          : { sellerId: row.sellerId, date: row.date, received: false }
      ).unwrap();
      onSaved(res.message);
    } catch (e: any) {
      setError(e?.data?.message || 'Could not save.');
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/50" onClick={() => !isLoading && onClose()} />
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 h-8 w-8 rounded-full text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer">
          <X className="h-4 w-4" />
        </button>
        <h3 className="text-base font-black">Cash received from {row.sellerName}</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          {row.date} · sales {tk(row.sales)} · cash to give <b className="text-dark">{tk(row.cashToHandOver)}</b>
        </p>

        <label className="block mt-4 text-xs font-bold text-slate-700">Amount received (৳)</label>
        <div className="mt-1.5 flex gap-2">
          <input
            type="number"
            min={0}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
            className="flex-1 h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-base font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
          />
          <button
            type="button"
            onClick={() => setAmount(String(row.cashToHandOver))}
            className="h-11 px-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold cursor-pointer"
          >
            Full
          </button>
        </div>
        {Number.isFinite(n) && Math.abs(diff) > 0.009 && (
          <div className={`mt-1.5 text-[11px] font-bold ${diff < 0 ? 'text-rose-600' : 'text-sky-700'}`}>
            {diff < 0 ? `${tk(-diff)} short — will show as "Partly given"` : `${tk(diff)} more than the cash sales`}
          </div>
        )}

        <label className="block mt-3 text-xs font-bold text-slate-700">Note (optional)</label>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={300}
          placeholder="e.g. 200 taka will give tomorrow"
          className="mt-1.5 w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
        />

        {error && <div className="mt-3 p-2.5 rounded-2xl bg-rose-50 text-rose-700 text-xs font-semibold">{error}</div>}

        <div className="mt-5 flex gap-2">
          {row.received !== null && (
            <button
              type="button"
              onClick={() => submit(false)}
              disabled={isLoading}
              title="Mark as not given yet"
              className="h-11 px-3 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Not given
            </button>
          )}
          <button type="button" onClick={onClose} className="flex-1 h-11 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => submit(true)}
            disabled={isLoading}
            className="flex-1 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />} Save
          </button>
        </div>
      </div>
    </div>
  );
};
