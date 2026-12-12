import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ChevronDown,
  ChevronRight,
  FileText,
  Pill,
  ArrowUpRight,
  BadgePercent,
  CalendarDays,
  Info,
  Loader2,
  Package,
  Receipt,
  TrendingDown,
  TrendingUp,
  Wallet,
  Coins,
  Users,
} from 'lucide-react';
import { useGetProfitLossQuery, type ProfitLossProduct, type ProfitLossRow } from '../../store/api/reportApi';
import { Pagination } from '../../components/common/Pagination';

type Preset = 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'lastMonth' | 'year' | 'all' | 'custom';

const PRESETS: { id: Preset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: 'month', label: 'This month' },
  { id: 'lastMonth', label: 'Last month' },
  { id: 'year', label: 'This year' },
  { id: 'all', label: 'All time' },
  { id: 'custom', label: 'Custom' },
];

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const fromYmd = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

/** local-time [start, end) for a preset */
const rangeFor = (preset: Preset, customFrom: string, customTo: string): { start?: Date; end?: Date } => {
  const today = startOfDay(new Date());
  switch (preset) {
    case 'today':
      return { start: today, end: addDays(today, 1) };
    case 'yesterday':
      return { start: addDays(today, -1), end: today };
    case '7d':
      return { start: addDays(today, -6), end: addDays(today, 1) };
    case '30d':
      return { start: addDays(today, -29), end: addDays(today, 1) };
    case 'month':
      return { start: new Date(today.getFullYear(), today.getMonth(), 1), end: addDays(today, 1) };
    case 'lastMonth':
      return { start: new Date(today.getFullYear(), today.getMonth() - 1, 1), end: new Date(today.getFullYear(), today.getMonth(), 1) };
    case 'year':
      return { start: new Date(today.getFullYear(), 0, 1), end: addDays(today, 1) };
    case 'custom':
      return { start: fromYmd(customFrom), end: addDays(fromYmd(customTo), 1) };
    default:
      return {};
  }
};

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const tk = (v: unknown, digits = 2) =>
  `৳${n(v).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
const signedTk = (v: number) => `${v < 0 ? '−' : ''}${tk(Math.abs(v))}`;
const periodLabel = (key: string, groupBy: 'day' | 'month', short = false) => {
  if (groupBy === 'month') {
    const [y, m] = key.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: short ? 'short' : 'long', year: 'numeric' });
  }
  return fromYmd(key).toLocaleDateString('en-GB', short ? { day: '2-digit', month: 'short' } : { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
};

/** Simple bar chart: green = profit, red = loss, oldest → newest */
const ProfitChart: React.FC<{ rows: ProfitLossRow[]; groupBy: 'day' | 'month' }> = ({ rows, groupBy }) => {
  const data = useMemo(() => [...rows].sort((a, b) => a.date.localeCompare(b.date)).slice(-60), [rows]);
  const [hover, setHover] = useState<number | null>(null);
  if (data.length === 0) return null;

  const W = 900;
  const H = 220;
  const padL = 56;
  const padB = 26;
  const padT = 10;
  const max = Math.max(0, ...data.map((d) => d.profit));
  const min = Math.min(0, ...data.map((d) => d.profit));
  const span = max - min || 1;
  const y = (v: number) => padT + ((max - v) / span) * (H - padT - padB);
  const zeroY = y(0);
  const slot = (W - padL) / data.length;
  const barW = Math.max(3, Math.min(34, slot * 0.62));
  const labelEvery = Math.ceil(data.length / 12);
  const ticks = [max, (max + min) / 2, min].filter((v, i, arr) => arr.indexOf(v) === i);
  const h = hover !== null ? data[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-56" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="#f1f5f9" />
            <text x={padL - 8} y={y(t) + 3} textAnchor="end" fontSize="10" fill="#94a3b8">
              {Math.round(t).toLocaleString('en-IN')}
            </text>
          </g>
        ))}
        <line x1={padL} x2={W} y1={zeroY} y2={zeroY} stroke="#cbd5e1" />
        {data.map((d, i) => {
          const x = padL + i * slot + (slot - barW) / 2;
          const top = Math.min(y(d.profit), zeroY);
          const height = Math.max(1.5, Math.abs(y(d.profit) - zeroY));
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)}>
              <rect x={padL + i * slot} y={padT} width={slot} height={H - padT - padB} fill="transparent" />
              <rect
                x={x}
                y={top}
                width={barW}
                height={height}
                rx={Math.min(4, barW / 3)}
                fill={d.profit >= 0 ? '#008A3D' : '#e11d48'}
                opacity={hover === null || hover === i ? 1 : 0.45}
              />
              {i % labelEvery === 0 && (
                <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#94a3b8">
                  {periodLabel(d.date, groupBy, true)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {h && (
        <div className="absolute top-1 right-1 rounded-xl bg-dark text-white text-[11px] px-3 py-2 shadow-lg pointer-events-none">
          <div className="font-bold">{periodLabel(h.date, groupBy)}</div>
          <div>
            Sales {tk(h.revenue)} · Cost {tk(h.cost)}
          </div>
          {h.expenses > 0 && <div>Expenses {tk(h.expenses)}</div>}
          <div className={h.profit >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
            {h.profit >= 0 ? 'Profit' : 'Loss'} {tk(Math.abs(h.profit))}
          </div>
        </div>
      )}
    </div>
  );
};

const ProductList: React.FC<{ title: string; items: ProfitLossProduct[]; empty: string; tone: 'good' | 'bad' }> = ({ title, items, empty, tone }) => (
  <div className="bg-white rounded-3xl border border-slate-100 p-5">
    <h3 className="text-sm font-black flex items-center gap-2 mb-3">
      {tone === 'good' ? <TrendingUp className="h-4 w-4 text-primary" /> : <TrendingDown className="h-4 w-4 text-rose-600" />}
      {title}
    </h3>
    {items.length === 0 ? (
      <p className="text-xs text-slate-500">{empty}</p>
    ) : (
      <div className="space-y-2">
        {items.map((p) => (
          <div key={`${p.medicineId}-${p.name}`} className="flex items-center gap-3 text-xs">
            <div className="flex-1 min-w-0">
              {p.medicineId ? (
                <Link to={`/inventory/${p.medicineId}`} className="font-semibold truncate block hover:text-primary hover:underline">
                  {p.name}
                </Link>
              ) : (
                <span className="font-semibold truncate block">{p.name}</span>
              )}
              <span className="text-[10.5px] text-slate-400">
                {p.pieces.toLocaleString()} sold · sales {tk(p.revenue, 0)}
              </span>
            </div>
            <span className={`font-mono font-bold ${p.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{signedTk(p.profit)}</span>
          </div>
        ))}
      </div>
    )}
  </div>
);

export const ProfitLossPage: React.FC = () => {
  const [preset, setPreset] = useState<Preset>('month');
  const [customFrom, setCustomFrom] = useState(ymd(addDays(new Date(), -6)));
  const [customTo, setCustomTo] = useState(ymd(new Date()));
  const [groupBy, setGroupBy] = useState<'day' | 'month'>('day');
  const [show, setShow] = useState<'all' | 'profit' | 'loss'>('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [prodPage, setProdPage] = useState(1);
  const [prodLimit, setProdLimit] = useState(10);
  const [prodSearch, setProdSearch] = useState('');

  // long ranges read better month by month
  useEffect(() => {
    setGroupBy(preset === 'year' || preset === 'all' ? 'month' : 'day');
  }, [preset]);
  useEffect(() => setPage(1), [preset, customFrom, customTo, groupBy, show, limit]);
  useEffect(() => setProdPage(1), [preset, customFrom, customTo, prodSearch, prodLimit]);

  const { start, end } = rangeFor(preset, customFrom, customTo);
  const { data, isLoading, isFetching, isError } = useGetProfitLossQuery({
    from: start?.toISOString(),
    to: end?.toISOString(),
    groupBy,
    tzOffset: new Date().getTimezoneOffset(),
  });
  const report = data?.data;
  const s = report?.summary;

  const rows = useMemo(() => {
    const all = report?.history || [];
    if (show === 'profit') return all.filter((r) => r.profit > 0);
    if (show === 'loss') return all.filter((r) => r.profit < 0);
    return all;
  }, [report, show]);
  const pageRows = rows.slice((page - 1) * limit, page * limit);
  const totalPages = Math.max(1, Math.ceil(rows.length / limit));
  const periodWord = groupBy === 'month' ? 'months' : 'days';
  const products = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    const all = report?.products || [];
    return q ? all.filter((p) => `${p.name} ${p.generic || ''}`.toLowerCase().includes(q)) : all;
  }, [report, prodSearch]);
  const prodRows = products.slice((prodPage - 1) * prodLimit, prodPage * prodLimit);
  const isProfit = n(s?.profit) >= 0;

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-16 text-dark">
      {/* Header */}
      <div className="flex items-center gap-3">
        <span className="h-10 w-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <TrendingUp className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-xl font-black tracking-tight">Profit & Loss</h1>
          <p className="text-xs text-slate-500">লাভ-ক্ষতি — sales − buying cost of medicines sold − expenses. Click a day to see every medicine sold.</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-3xl border border-slate-100 p-4 flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
        <div className="flex flex-wrap gap-1.5 items-center">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                preset === p.id ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-200 hover:border-primary/50'
              }`}
            >
              {p.label}
            </button>
          ))}
          {preset === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customFrom}
                max={customTo}
                onChange={(e) => e.target.value && setCustomFrom(e.target.value)}
                className="h-9 px-2.5 rounded-xl border border-slate-200 text-xs"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customTo}
                min={customFrom}
                max={ymd(new Date())}
                onChange={(e) => e.target.value && setCustomTo(e.target.value)}
                className="h-9 px-2.5 rounded-xl border border-slate-200 text-xs"
              />
            </div>
          )}
        </div>
        <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold self-start">
          {(['day', 'month'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupBy(g)}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${groupBy === g ? 'bg-white text-primary shadow-xs' : 'text-slate-500'}`}
            >
              {g === 'day' ? 'Daily' : 'Monthly'}
            </button>
          ))}
        </div>
      </div>

      {isError ? (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">Could not load the report.</div>
      ) : isLoading || !s ? (
        <div className="h-64 flex items-center justify-center text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : (
        <div className={`space-y-5 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
          {/* Big numbers */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_2fr] gap-3">
            <div className={`rounded-3xl p-5 border ${isProfit ? 'bg-emerald-50 border-emerald-100' : 'bg-rose-50 border-rose-100'}`}>
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                {isProfit ? <ArrowUpRight className="h-4 w-4 text-emerald-600" /> : <ArrowDownRight className="h-4 w-4 text-rose-600" />}
                {isProfit ? 'Net profit (নিট লাভ)' : 'Net loss (নিট ক্ষতি)'}
              </div>
              <div className={`text-3xl font-black font-mono mt-1 ${isProfit ? 'text-emerald-700' : 'text-rose-600'}`}>{tk(Math.abs(n(s.profit)))}</div>
              <div className="text-xs text-slate-600 mt-1">
                Margin <b>{n(s.margin).toFixed(1)}%</b> · {s.profitPeriods} profit {periodWord} · {s.lossPeriods} loss {periodWord}
              </div>
              <div className="mt-3 pt-3 border-t border-black/5 text-[11px] text-slate-600 font-mono space-y-0.5">
                <div className="flex justify-between"><span className="font-sans">Sales</span><span>{tk(s.revenue)}</span></div>
                {n(s.appRevenue) > 0 && (
                  <div className="flex justify-between text-slate-400 pl-2">
                    <span className="font-sans">counter {tk(s.counterRevenue)} · app {tk(s.appRevenue)}</span>
                    <span>{n(s.deliveryIncome) > 0 ? `incl. delivery ${tk(s.deliveryIncome)}` : ''}</span>
                  </div>
                )}
                <div className="flex justify-between"><span className="font-sans">− Medicine cost</span><span>{tk(s.cost)}</span></div>
                <div className="flex justify-between"><span className="font-sans">− Expenses</span><span>{tk(s.expenses)}</span></div>
                <div className="flex justify-between font-bold text-dark border-t border-black/5 pt-0.5"><span className="font-sans">= Net</span><span>{signedTk(s.profit)}</span></div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white rounded-3xl border border-slate-100 p-4">
                <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <Wallet className="h-4 w-4 text-primary" /> Sales (বিক্রি)
                </div>
                <div className="text-xl font-black font-mono mt-1">{tk(s.revenue)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {s.invoices} invoices · {s.piecesSold.toLocaleString()} items sold
                </div>
                {n(s.appRevenue) > 0 && (
                  <div className="text-[11px] text-violet-700 font-semibold mt-0.5">
                    App orders {tk(s.appRevenue)} ({s.appInvoices})
                  </div>
                )}
              </div>
              <div className="bg-white rounded-3xl border border-slate-100 p-4">
                <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <Package className="h-4 w-4 text-amber-600" /> Medicine cost (কেনা দাম)
                </div>
                <div className="text-xl font-black font-mono mt-1">{tk(s.cost)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                  <BadgePercent className="h-3.5 w-3.5" /> Discount given {tk(s.discount)}
                </div>
              </div>
              <div className="bg-white rounded-3xl border border-slate-100 p-4">
                <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <Coins className="h-4 w-4 text-emerald-600" /> Gross profit
                </div>
                <div className={`text-xl font-black font-mono mt-1 ${s.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{signedTk(s.grossProfit)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">sales − medicine cost</div>
              </div>
              <Link to="/expenses" className="bg-white rounded-3xl border border-slate-100 p-4 hover:border-rose-200 transition group">
                <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <Receipt className="h-4 w-4 text-rose-500" /> Expenses (খরচ)
                </div>
                <div className="text-xl font-black font-mono mt-1 text-rose-600">{tk(s.expenses)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5 truncate group-hover:text-primary">
                  {s.expenseCount
                    ? `${s.expenseCount} entries · ${s.expenseByCategory.slice(0, 2).map((c) => c.category).join(', ')}`
                    : 'None — add rent, salary, bills →'}
                </div>
              </Link>
            </div>
          </div>

          {(s.unknownCostLines || 0) > 0 && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-100 text-rose-700 text-[11px] flex gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {s.unknownCostLines} sold item(s) have no buying price at all (no purchase recorded and price ৳0), so their profit is counted too high. Add the
              buying price in Medicine Stock → Edit.
            </div>
          )}

          {s.estimatedLines > 0 && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-100 text-amber-800 text-[11px] flex gap-2">
              <Info className="h-4 w-4 shrink-0" />
              {s.estimatedLines} of {s.totalLines} sold items are from older sales that did not save their buying cost, so today's buying price
              was used for them. New sales save their exact cost.
            </div>
          )}

          {/* Chart */}
          <div className="bg-white rounded-3xl border border-slate-100 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-black flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-primary" /> {groupBy === 'day' ? 'Daily' : 'Monthly'} profit & loss
              </h3>
              <div className="flex gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-primary" /> Profit
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" /> Loss
                </span>
              </div>
            </div>
            {report!.history.length ? (
              <ProfitChart rows={report!.history} groupBy={groupBy} />
            ) : (
              <p className="text-xs text-slate-500 py-10 text-center">No sales in this period.</p>
            )}
            {(s.bestPeriod || s.worstPeriod) && report!.history.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-slate-600">
                {s.bestPeriod && (
                  <span>
                    Best: <b>{periodLabel(s.bestPeriod.date, groupBy)}</b> ({signedTk(s.bestPeriod.profit)})
                  </span>
                )}
                {s.worstPeriod && (
                  <span>
                    Worst: <b>{periodLabel(s.worstPeriod.date, groupBy)}</b> ({signedTk(s.worstPeriod.profit)})
                  </span>
                )}
              </div>
            )}
          </div>

          {/* History table */}
          <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 pb-3">
              <h3 className="text-sm font-black flex items-center gap-2">
                <Receipt className="h-4 w-4 text-primary" /> History
              </h3>
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold">
                {(
                  [
                    ['all', 'All'],
                    ['profit', 'Profit only'],
                    ['loss', 'Loss only'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setShow(id)}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer ${show === id ? 'bg-white text-primary shadow-xs' : 'text-slate-500'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[760px]">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="w-8" />
                    <th className="text-left font-semibold px-3 py-2.5">{groupBy === 'day' ? 'Date' : 'Month'}</th>
                    <th className="text-right font-semibold px-3 py-2.5">Invoices</th>
                    <th className="text-right font-semibold px-3 py-2.5">Sales</th>
                    <th className="text-right font-semibold px-3 py-2.5">Cost</th>
                    <th className="text-right font-semibold px-3 py-2.5">Gross profit</th>
                    <th className="text-right font-semibold px-3 py-2.5">Expenses</th>
                    <th className="text-right font-semibold px-3 py-2.5">Net profit</th>
                    <th className="text-center font-semibold px-4 py-2.5">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-500">
                        {show === 'loss' ? 'No loss in this period 🎉' : show === 'profit' ? 'No profitable period here.' : 'No sales in this period.'}
                      </td>
                    </tr>
                  ) : (
                    pageRows.map((r) => {
                      const isOpen = !!open[r.date];
                      return (
                        <React.Fragment key={r.date}>
                          <tr
                            className="border-t border-slate-100 hover:bg-slate-50/60 cursor-pointer"
                            onClick={() => setOpen((o) => ({ ...o, [r.date]: !o[r.date] }))}
                          >
                            <td className="pl-4 text-slate-400">{isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</td>
                            <td className="px-3 py-2.5 font-semibold">{periodLabel(r.date, groupBy)}</td>
                            <td className="px-3 py-2.5 text-right font-mono">{r.invoices}</td>
                            <td className="px-3 py-2.5 text-right font-mono">
                              {tk(r.revenue)}
                              {r.discount > 0 && <div className="text-[10px] text-slate-400">disc {tk(r.discount)}</div>}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono">{tk(r.cost)}</td>
                            <td className={`px-3 py-2.5 text-right font-mono ${r.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{signedTk(r.grossProfit)}</td>
                            <td className="px-3 py-2.5 text-right font-mono text-rose-600">{r.expenses ? tk(r.expenses) : <span className="text-slate-300">—</span>}</td>
                            <td className={`px-3 py-2.5 text-right font-mono font-bold ${r.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                              {signedTk(r.profit)}
                              <div className="text-[10px] font-normal text-slate-400">{r.margin.toFixed(1)}%</div>
                            </td>
                            <td className="px-4 py-2.5 text-center">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                                  r.profit > 0
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : r.profit < 0
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : 'bg-slate-50 text-slate-500 border-slate-200'
                                }`}
                              >
                                {r.profit > 0 ? 'PROFIT' : r.profit < 0 ? 'LOSS' : 'EVEN'}
                              </span>
                            </td>
                          </tr>
                          {isOpen && (
                            <tr className="bg-slate-50/70">
                              <td />
                              <td colSpan={8} className="px-3 pb-4 pt-1 space-y-3">
                                {r.sellers.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] px-1">
                                    <span className="text-slate-500 font-semibold">Sold by:</span>
                                    {r.sellers.map((sl) => (
                                      <span key={`${sl.sellerId}-${sl.name}`} className="px-2 py-0.5 rounded-full bg-white border border-slate-200">
                                        <b>{sl.name}</b> {tk(sl.revenue, 0)} · {sl.invoices} inv
                                      </span>
                                    ))}
                                  </div>
                                )}
                                {r.items.length > 0 ? (
                                  <table className="w-full text-[11.5px] bg-white rounded-xl border border-slate-100 overflow-hidden">
                                    <thead className="text-slate-400">
                                      <tr>
                                        <th className="text-left font-semibold px-3 py-2">Medicine sold</th>
                                        <th className="text-right font-semibold px-3 py-2">Qty</th>
                                        <th className="text-right font-semibold px-3 py-2">Buy price</th>
                                        <th className="text-right font-semibold px-3 py-2">Sell price</th>
                                        <th className="text-right font-semibold px-3 py-2">Sales</th>
                                        <th className="text-right font-semibold px-3 py-2">Cost</th>
                                        <th className="text-right font-semibold px-3 py-2">Profit</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {r.items.map((it) => (
                                        <tr key={`${it.medicineId}-${it.name}`} className="border-t border-slate-100">
                                          <td className="px-3 py-2">
                                            {it.medicineId ? (
                                              <Link to={`/inventory/${it.medicineId}`} onClick={(e) => e.stopPropagation()} className="font-semibold hover:text-primary hover:underline">
                                                {it.name}
                                              </Link>
                                            ) : (
                                              <span className="font-semibold">{it.name}</span>
                                            )}
                                            {it.generic && <span className="text-slate-400"> · {it.generic}</span>}
                                            {it.estimated && <span className="ml-1 text-[9.5px] text-amber-600" title="Old sale — today's buying price used">est.</span>}
                                          </td>
                                          <td className="px-3 py-2 text-right font-mono">
                                            {it.pieces.toLocaleString()} <span className="text-slate-400">{it.unit}</span>
                                          </td>
                                          <td className="px-3 py-2 text-right font-mono">{tk(it.buyPrice)}</td>
                                          <td className="px-3 py-2 text-right font-mono">{tk(it.sellPrice)}</td>
                                          <td className="px-3 py-2 text-right font-mono">{tk(it.revenue)}</td>
                                          <td className="px-3 py-2 text-right font-mono">{tk(it.cost)}</td>
                                          <td className={`px-3 py-2 text-right font-mono font-bold ${it.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{signedTk(it.profit)}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                ) : (
                                  <p className="text-[11px] text-slate-500 px-1">No medicine sold.</p>
                                )}
                                {r.expenseList.length > 0 && (
                                  <div className="bg-white rounded-xl border border-rose-100">
                                    <div className="px-3 py-2 text-[11px] font-bold text-rose-600 border-b border-rose-50">Expenses {tk(r.expenses)}</div>
                                    {r.expenseList.map((e) => (
                                      <div key={e.id} className="px-3 py-2 flex items-center gap-2 text-[11.5px] border-t border-slate-50 first:border-t-0">
                                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold">{e.category}</span>
                                        <span className="flex-1 min-w-0 truncate">{e.title}</span>
                                        {e.documents.map((d, i) => (
                                          <a key={i} href={d.url} target="_blank" rel="noreferrer" onClick={(ev) => ev.stopPropagation()} title={d.name} className="text-primary">
                                            <FileText className="h-3.5 w-3.5" />
                                          </a>
                                        ))}
                                        {groupBy === 'month' && <span className="text-slate-400 text-[10px]">{periodLabel(e.date, 'day', true)}</span>}
                                        <span className="font-mono font-semibold text-rose-600">{tk(e.amount)}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={rows.length}
              itemsPerPage={limit}
              noun={periodWord}
              onPageChange={setPage}
              onLimitChange={setLimit}
              limits={[10, 20, 50]}
            />
          </div>

          {/* Sales by seller */}
          {report!.sellers.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
              <h3 className="text-sm font-black flex items-center gap-2 px-5 pt-4 pb-3">
                <Users className="h-4 w-4 text-primary" /> Sales by seller
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs min-w-[620px]">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="text-left font-semibold px-5 py-2.5">Seller</th>
                      <th className="text-right font-semibold px-3 py-2.5">Invoices</th>
                      <th className="text-right font-semibold px-3 py-2.5">Sales</th>
                      <th className="text-right font-semibold px-3 py-2.5">Medicine cost</th>
                      <th className="text-right font-semibold px-3 py-2.5">Gross profit</th>
                      <th className="text-right font-semibold px-5 py-2.5">Share of sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report!.sellers.map((sl) => (
                      <tr key={`${sl.sellerId}-${sl.name}`} className="border-t border-slate-100">
                        <td className="px-5 py-2.5 font-semibold">
                          {sl.name}
                          {!sl.sellerId && <span className="text-[10px] font-normal text-slate-400"> (older sales)</span>}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">{sl.invoices}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{tk(sl.revenue)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{tk(sl.cost)}</td>
                        <td className={`px-3 py-2.5 text-right font-mono font-bold ${sl.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{signedTk(sl.profit)}</td>
                        <td className="px-5 py-2.5">
                          <div className="flex items-center gap-2 justify-end">
                            <div className="w-24 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div className="h-full bg-primary rounded-full" style={{ width: `${s.revenue > 0 ? (sl.revenue / s.revenue) * 100 : 0}%` }} />
                            </div>
                            <span className="font-mono text-[11px] w-10 text-right">{s.revenue > 0 ? ((sl.revenue / s.revenue) * 100).toFixed(0) : 0}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Medicine-wise */}
          <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 pb-3">
              <h3 className="text-sm font-black flex items-center gap-2">
                <Pill className="h-4 w-4 text-primary" /> Medicine-wise ({products.length})
              </h3>
              <input
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                placeholder="Search medicine…"
                className="h-9 w-56 px-3 rounded-xl border border-slate-200 text-xs focus:border-primary focus:outline-hidden"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[760px]">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="text-left font-semibold px-5 py-2.5">Medicine</th>
                    <th className="text-right font-semibold px-3 py-2.5">Qty sold</th>
                    <th className="text-right font-semibold px-3 py-2.5">Avg buy price</th>
                    <th className="text-right font-semibold px-3 py-2.5">Avg sell price</th>
                    <th className="text-right font-semibold px-3 py-2.5">Sales</th>
                    <th className="text-right font-semibold px-3 py-2.5">Cost</th>
                    <th className="text-right font-semibold px-5 py-2.5">Profit</th>
                  </tr>
                </thead>
                <tbody>
                  {prodRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        No medicine sold in this period.
                      </td>
                    </tr>
                  ) : (
                    prodRows.map((p) => (
                      <tr key={`${p.medicineId}-${p.name}`} className="border-t border-slate-100 hover:bg-slate-50/60">
                        <td className="px-5 py-2.5">
                          {p.medicineId ? (
                            <Link to={`/inventory/${p.medicineId}`} className="font-semibold hover:text-primary hover:underline">
                              {p.name}
                            </Link>
                          ) : (
                            <span className="font-semibold">{p.name}</span>
                          )}
                          {p.generic && <div className="text-[10.5px] text-slate-400">{p.generic}</div>}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {p.pieces.toLocaleString()} <span className="text-slate-400">{p.unit}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">{tk(p.buyPrice)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{tk(p.sellPrice)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{tk(p.revenue)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{tk(p.cost)}</td>
                        <td className={`px-5 py-2.5 text-right font-mono font-bold ${p.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {signedTk(p.profit)}
                          <div className="text-[10px] font-normal text-slate-400">{p.revenue > 0 ? ((p.profit / p.revenue) * 100).toFixed(1) : '0.0'}%</div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              currentPage={prodPage}
              totalPages={Math.max(1, Math.ceil(products.length / prodLimit))}
              totalItems={products.length}
              itemsPerPage={prodLimit}
              noun="medicines"
              onPageChange={setProdPage}
              onLimitChange={setProdLimit}
              limits={[10, 20, 50]}
            />
          </div>

          {/* Products */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <ProductList title="Most profitable medicines" items={report!.topProducts.filter((p) => p.profit > 0)} empty="No profit yet in this period." tone="good" />
            <ProductList
              title="Sold at a loss"
              items={report!.lossProducts}
              empty="Nothing was sold below its buying price. 👍"
              tone="bad"
            />
          </div>
          {report!.lossProducts.length > 0 && (
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
              Medicines sold at a loss usually have a selling price or discount limit lower than the buying price — check them in Medicine Stock.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default ProfitLossPage;
