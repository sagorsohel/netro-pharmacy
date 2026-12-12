import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  ArrowUpRight,
  ArrowDownRight,
  BadgePercent,
  Boxes,
  CalendarClock,
  Coins,
  CreditCard,
  Loader2,
  PackagePlus,
  PiggyBank,
  PieChart,
  Pill,
  PlusCircle,
  Receipt,
  ShoppingCart,
  Smartphone,
  Store,
  TrendingUp,
  Trophy,
  Truck,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import { useAppSelector } from '../../store/hooks';
import { useGetOverviewQuery, type PharmacyOverview } from '../../store/api/reportApi';
import { canAccess } from '../../lib/permissions';

// ---------- helpers ----------
const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const tk = (v: unknown, digits = 0) => `৳${n(v).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
const signedTk = (v: number) => `${v < 0 ? '−' : ''}${tk(Math.abs(v))}`;
const short = (v: number) => {
  const a = Math.abs(v);
  const s = a >= 100000 ? `${(a / 100000).toFixed(1)}L` : a >= 1000 ? `${(a / 1000).toFixed(a >= 10000 ? 0 : 1)}k` : `${Math.round(a)}`;
  return `${v < 0 ? '−' : ''}${s}`;
};
const monthShort = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short' });
};
const dayLabel = (key: string) => new Date(`${key}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
const timeAgo = (iso: string) => {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
};
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

const PALETTE = ['#10b981', '#38bdf8', '#f59e0b', '#a78bfa', '#fb7185', '#2dd4bf', '#94a3b8', '#facc15'];

// ---------- building blocks ----------
const Card: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = '', children }) => (
  <div className={`rounded-3xl border border-slate-100/80 bg-white/90 shadow-[0_2px_16px_rgba(15,23,42,0.04)] ${className}`}>{children}</div>
);

const Title: React.FC<{ icon: React.ElementType; title: string; hint?: string; to?: string; link?: string; tone?: string }> = ({
  icon: Icon,
  title,
  hint,
  to,
  link,
  tone = 'bg-emerald-50 text-emerald-600',
}) => (
  <div className="flex items-start justify-between gap-2 mb-3">
    <div className="flex items-center gap-2.5">
      <span className={`h-8 w-8 rounded-xl flex items-center justify-center ${tone}`}>
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <h3 className="text-[13px] font-black text-slate-800 leading-tight">{title}</h3>
        {hint && <p className="text-[10.5px] text-slate-400">{hint}</p>}
      </div>
    </div>
    {to && (
      <Link to={to} className="text-[11px] font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1 shrink-0 mt-1">
        {link || 'View all'} <ArrowRight className="h-3 w-3" />
      </Link>
    )}
  </div>
);

/** Donut chart with legend */
const Donut: React.FC<{ data: { label: string; value: number; color: string }[]; center: React.ReactNode; empty?: string }> = ({ data, center, empty }) => {
  const total = data.reduce((a, d) => a + Math.max(0, d.value), 0);
  const [hover, setHover] = useState<number | null>(null);
  if (total <= 0) return <p className="text-xs text-slate-400 py-10 text-center">{empty || 'No data yet.'}</p>;
  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0">
        <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90">
          <circle cx="70" cy="70" r={R} fill="none" stroke="#f1f5f9" strokeWidth="18" />
          {data.map((d, i) => {
            const len = (Math.max(0, d.value) / total) * C;
            const el = (
              <circle
                key={d.label}
                cx="70"
                cy="70"
                r={R}
                fill="none"
                stroke={d.color}
                strokeWidth={hover === i ? 22 : 18}
                strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`}
                strokeDashoffset={-offset}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                style={{ transition: 'stroke-width .15s' }}
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-6">
          {hover !== null ? (
            <>
              <span className="text-[10px] text-slate-400 leading-tight">{data[hover].label}</span>
              <span className="text-sm font-black font-mono">{tk(data[hover].value)}</span>
              <span className="text-[10px] text-slate-400">{((data[hover].value / total) * 100).toFixed(0)}%</span>
            </>
          ) : (
            center
          )}
        </div>
      </div>
      <div className="flex-1 min-w-0 space-y-1.5">
        {data.map((d, i) => (
          <div
            key={d.label}
            className={`flex items-center gap-2 text-[11.5px] rounded-lg px-1.5 py-0.5 ${hover === i ? 'bg-slate-50' : ''}`}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: d.color }} />
            <span className="flex-1 min-w-0 truncate text-slate-600">{d.label}</span>
            <span className="font-mono font-semibold text-slate-800">{short(d.value)}</span>
            <span className="text-[10px] text-slate-400 w-8 text-right">{((Math.max(0, d.value) / total) * 100).toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
};

/** Horizontal bars */
const HBars: React.FC<{ rows: { label: string; value: number; sub?: string; color?: string }[]; empty: string }> = ({ rows, empty }) => {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-xs text-slate-400 py-8 text-center">{empty}</p>;
  return (
    <div className="space-y-2.5">
      {rows.map((r, i) => (
        <div key={r.label}>
          <div className="flex justify-between gap-2 text-[11.5px]">
            <span className="font-semibold text-slate-700 truncate">{r.label}</span>
            <span className="font-mono font-bold text-slate-800 shrink-0">{tk(r.value)}</span>
          </div>
          {r.sub && <div className="text-[10px] text-slate-400">{r.sub}</div>}
          <div className="h-2 rounded-full bg-slate-100 mt-1 overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: r.color || PALETTE[i % PALETTE.length] }} />
          </div>
        </div>
      ))}
    </div>
  );
};

/** Smooth area chart: daily sales + gross profit (last 30 days) */
const AreaChart: React.FC<{ data: PharmacyOverview['daily'] }> = ({ data }) => {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 200;
  const padL = 40;
  const padR = 8;
  const padT = 10;
  const padB = 22;
  const max = Math.max(1, ...data.map((d) => Math.max(d.revenue, d.grossProfit)));
  const min = Math.min(0, ...data.map((d) => d.grossProfit));
  const span = max - min || 1;
  const x = (i: number) => padL + (i * (W - padL - padR)) / Math.max(1, data.length - 1);
  const y = (v: number) => padT + ((max - v) / span) * (H - padT - padB);
  const path = (key: 'revenue' | 'grossProfit') =>
    data
      .map((d, i) => {
        if (i === 0) return `M ${x(i)} ${y(d[key])}`;
        const cx = (x(i - 1) + x(i)) / 2;
        return `C ${cx} ${y(data[i - 1][key])}, ${cx} ${y(d[key])}, ${x(i)} ${y(d[key])}`;
      })
      .join(' ');
  const total = data.reduce((a, d) => a + d.revenue, 0);
  if (total <= 0) return <p className="text-xs text-slate-400 py-16 text-center">No sales in the last 30 days.</p>;
  const salesLine = path('revenue');
  const profitLine = path('grossProfit');
  const base = y(Math.max(0, min));
  const h = hover !== null ? data[hover] : null;
  const slotW = (W - padL - padR) / data.length;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-52" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="salesFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="profitFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[max, max / 2, 0].map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="#f1f5f9" />
            <text x={padL - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill="#94a3b8">
              {short(t)}
            </text>
          </g>
        ))}
        <path d={`${salesLine} L ${x(data.length - 1)} ${base} L ${x(0)} ${base} Z`} fill="url(#salesFill)" />
        <path d={`${profitLine} L ${x(data.length - 1)} ${base} L ${x(0)} ${base} Z`} fill="url(#profitFill)" />
        <path d={salesLine} fill="none" stroke="#10b981" strokeWidth="2.5" />
        <path d={profitLine} fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="5 4" />
        {data.map((d, i) =>
          i % 5 === 0 || i === data.length - 1 ? (
            <text key={d.date} x={x(i)} y={H - 6} textAnchor="middle" fontSize="10" fill="#94a3b8">
              {dayLabel(d.date)}
            </text>
          ) : null
        )}
        {h && hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={padT} y2={H - padB} stroke="#cbd5e1" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(h.revenue)} r="4.5" fill="#10b981" stroke="white" strokeWidth="2" />
            <circle cx={x(hover)} cy={y(h.grossProfit)} r="4" fill="#38bdf8" stroke="white" strokeWidth="2" />
          </g>
        )}
        {data.map((d, i) => (
          <rect key={`h-${d.date}`} x={x(i) - slotW / 2} y={padT} width={slotW} height={H - padT - padB} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
      </svg>
      {h && (
        <div className="absolute top-0 right-0 rounded-xl bg-slate-800 text-white text-[11px] px-3 py-2 shadow-lg pointer-events-none">
          <div className="font-bold">{new Date(`${h.date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' })}</div>
          <div>
            Sales {tk(h.revenue)} · {h.invoices} invoices
          </div>
          <div className="text-sky-300">Gross profit {signedTk(h.grossProfit)}</div>
        </div>
      )}
    </div>
  );
};

/** 12-month bars: sales vs net profit */
const MonthBars: React.FC<{ data: PharmacyOverview['trend'] }> = ({ data }) => {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 190;
  const padL = 40;
  const padB = 22;
  const padT = 8;
  const max = Math.max(1, ...data.map((d) => Math.max(d.revenue, d.profit)));
  const min = Math.min(0, ...data.map((d) => d.profit));
  const span = max - min || 1;
  const y = (v: number) => padT + ((max - v) / span) * (H - padT - padB);
  const zero = y(0);
  const slot = (W - padL) / data.length;
  const bw = Math.min(16, slot * 0.3);
  const h = hover !== null ? data[hover] : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-48" onMouseLeave={() => setHover(null)}>
        {[max, max / 2, 0].map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke={t === 0 ? '#e2e8f0' : '#f1f5f9'} />
            <text x={padL - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill="#94a3b8">
              {short(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = padL + i * slot + slot / 2;
          const dim = hover !== null && hover !== i;
          return (
            <g key={d.month} onMouseEnter={() => setHover(i)}>
              <rect x={padL + i * slot} y={padT} width={slot} height={H - padT - padB} fill={hover === i ? '#f8fafc' : 'transparent'} rx={8} />
              <rect x={cx - bw - 1} y={y(d.revenue)} width={bw} height={Math.max(1.5, zero - y(d.revenue))} rx={5} fill="#a7f3d0" opacity={dim ? 0.5 : 1} />
              <rect
                x={cx + 1}
                y={Math.min(y(d.profit), zero)}
                width={bw}
                height={Math.max(1.5, Math.abs(y(d.profit) - zero))}
                rx={5}
                fill={d.profit >= 0 ? '#10b981' : '#fb7185'}
                opacity={dim ? 0.5 : 1}
              />
              <text x={cx} y={H - 6} textAnchor="middle" fontSize="10" fill="#94a3b8">
                {monthShort(d.month)}
              </text>
            </g>
          );
        })}
      </svg>
      {h && (
        <div className="absolute top-0 right-0 rounded-xl bg-slate-800 text-white text-[11px] px-3 py-2 shadow-lg pointer-events-none space-y-0.5">
          <div className="font-bold">{new Date(`${h.month}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</div>
          <div>
            Sales {tk(h.revenue)} · {h.invoices} invoices
          </div>
          <div>
            Cost {tk(h.cost)} · Expenses {tk(h.expenses)}
          </div>
          <div className={h.profit >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
            Net {h.profit >= 0 ? 'profit' : 'loss'} {tk(Math.abs(h.profit))}
          </div>
        </div>
      )}
    </div>
  );
};

// ---------- page ----------
export const DashboardPage: React.FC = () => {
  const { user, pharmacy } = useAppSelector((state) => state.auth);
  const { data, isLoading, isError, refetch } = useGetOverviewQuery();
  const o = data?.data;

  const topSellerMax = useMemo(() => Math.max(1, ...(o?.sellers || []).map((s) => s.revenue)), [o]);
  const last30 = useMemo(
    () => (o?.daily || []).reduce((a, d) => ({ sales: a.sales + d.revenue, profit: a.profit + d.grossProfit }), { sales: 0, profit: 0 }),
    [o]
  );
  const dateText = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'long' });

  return (
    <div className="max-w-7xl mx-auto pb-16 text-slate-800 font-sans">
      {/* soft page backdrop */}
      <div className="rounded-[2rem] bg-gradient-to-b from-emerald-50/70 via-sky-50/40 to-transparent p-3 sm:p-4 space-y-4">
        {/* Compact header (replaces the big banner) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl bg-white/80 border border-white px-4 py-3 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-10 w-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-black shrink-0">
              {(user?.name || 'U').slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-black truncate">
                {greeting()}, {user?.name?.split(' ')[0] || 'there'} 👋
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {pharmacy?.name || 'Pharmacy'} · {dateText}
                {o && (
                  <>
                    {' · '}
                    <span className="font-semibold text-emerald-700">today {tk(o.today.sales)}</span> from {o.today.invoices} invoices
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {canAccess(user, 'pos') && (
            <Link
              to="/pos"
              className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-sm shadow-emerald-600/20"
            >
              <ShoppingCart className="h-3.5 w-3.5" /> New sale
            </Link>
            )}
            {canAccess(user, 'stock_in') && (
            <Link
              to="/inventory/stock-in"
              className="h-9 px-3.5 rounded-xl bg-white border border-slate-200 hover:border-emerald-300 text-slate-700 font-bold text-xs inline-flex items-center gap-1.5"
            >
              <PlusCircle className="h-3.5 w-3.5" /> Add medicine
            </Link>
            )}
            {canAccess(user, 'expenses') && (
            <Link
              to="/expenses"
              className="h-9 px-3.5 rounded-xl bg-white border border-slate-200 hover:border-emerald-300 text-slate-700 font-bold text-xs inline-flex items-center gap-1.5"
            >
              <Wallet className="h-3.5 w-3.5" /> Add expense
            </Link>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="h-72 flex items-center justify-center text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : isError || !o ? (
          <Card className="p-6 text-center">
            <AlertTriangle className="h-6 w-6 text-rose-500 mx-auto" />
            <p className="text-sm font-semibold mt-2">Could not load the dashboard.</p>
            <button type="button" onClick={() => refetch()} className="mt-3 text-xs font-bold text-emerald-700 hover:underline cursor-pointer">
              Try again
            </button>
          </Card>
        ) : (
          <>
            {/* Today: counter vs customer-app sales */}
            {o.channels && (o.channels.app.invoices > 0 || pharmacy?.isMainBranch) && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Link to="/invoices" className="group">
                  <div className="h-full rounded-3xl border border-emerald-100 bg-white p-4 flex items-center gap-3 transition group-hover:shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
                    <span className="h-10 w-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <Store className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Counter sales today</div>
                      <div className="text-lg font-black text-slate-900">{tk(o.today.counterSales ?? o.today.sales)}</div>
                      <div className="text-[11px] text-slate-500">{o.today.counterInvoices ?? o.today.invoices} invoices · all time {tk(o.channels.counter.sales)}</div>
                    </div>
                  </div>
                </Link>
                <Link to={pharmacy?.isMainBranch ? '/online-orders' : '/invoices'} className="group">
                  <div className="h-full rounded-3xl border border-violet-100 bg-white p-4 flex items-center gap-3 transition group-hover:shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
                    <span className="h-10 w-10 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                      <Smartphone className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">App orders delivered today</div>
                      <div className="text-lg font-black text-violet-700">{tk(o.today.appSales ?? 0)}</div>
                      <div className="text-[11px] text-slate-500">{o.today.appInvoices ?? 0} orders · all time {tk(o.channels.app.sales)}</div>
                    </div>
                  </div>
                </Link>
                <div className="rounded-3xl border border-slate-100 bg-white p-4 flex items-center gap-3">
                  <span className="h-10 w-10 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                    <Truck className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Delivery charges earned</div>
                    <div className="text-lg font-black text-slate-900">{tk(o.channels.app.deliveryIncome)}</div>
                    <div className="text-[11px] text-slate-500">
                      App share of sales {o.totals.sales > 0 ? ((o.channels.app.sales / o.totals.sales) * 100).toFixed(1) : '0'}%
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* KPI cards — soft pastel */}
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-1">All-time totals</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {[
                  {
                    to: '/invoices',
                    icon: Receipt,
                    label: 'Total sales',
                    value: tk(o.totals.sales),
                    sub: `${o.totals.invoices.toLocaleString()} invoices · ${o.totals.piecesSold.toLocaleString()} items`,
                    bg: 'from-emerald-50 to-white',
                    ring: 'border-emerald-100',
                    chip: 'bg-emerald-100 text-emerald-700',
                    valueTone: 'text-slate-900',
                  },
                  {
                    to: '/purchases',
                    icon: Truck,
                    label: 'Total purchases',
                    value: tk(o.totals.purchases),
                    sub: `paid ${tk(o.totals.paidToSuppliers)} · due ${tk(o.totals.supplierDue)}`,
                    bg: 'from-amber-50 to-white',
                    ring: 'border-amber-100',
                    chip: 'bg-amber-100 text-amber-700',
                    valueTone: 'text-slate-900',
                  },
                  {
                    to: '/profit-loss',
                    icon: o.totals.netProfit >= 0 ? ArrowUpRight : ArrowDownRight,
                    label: o.totals.netProfit >= 0 ? 'Net profit (নিট লাভ)' : 'Net loss (নিট ক্ষতি)',
                    value: tk(Math.abs(o.totals.netProfit)),
                    sub: `margin ${o.totals.margin.toFixed(1)}% · gross ${signedTk(o.totals.grossProfit)}`,
                    bg: o.totals.netProfit >= 0 ? 'from-sky-50 to-white' : 'from-rose-50 to-white',
                    ring: o.totals.netProfit >= 0 ? 'border-sky-100' : 'border-rose-100',
                    chip: o.totals.netProfit >= 0 ? 'bg-sky-100 text-sky-700' : 'bg-rose-100 text-rose-600',
                    valueTone: o.totals.netProfit >= 0 ? 'text-sky-700' : 'text-rose-600',
                  },
                  {
                    to: '/expenses',
                    icon: Wallet,
                    label: 'Total expenses',
                    value: tk(o.totals.expenses),
                    sub: `${o.totals.expenseCount} entries · rent, salary, bills`,
                    bg: 'from-rose-50 to-white',
                    ring: 'border-rose-100',
                    chip: 'bg-rose-100 text-rose-600',
                    valueTone: 'text-rose-600',
                  },
                ].map((k) => (
                  <Link key={k.label} to={k.to} className="group">
                    <div className={`h-full rounded-3xl border ${k.ring} bg-gradient-to-br ${k.bg} p-4 transition group-hover:shadow-[0_6px_24px_rgba(15,23,42,0.06)]`}>
                      <div className="flex items-center justify-between">
                        <span className={`h-9 w-9 rounded-2xl flex items-center justify-center ${k.chip}`}>
                          <k.icon className="h-4.5 w-4.5" />
                        </span>
                        <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-slate-500" />
                      </div>
                      <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mt-3">{k.label}</div>
                      <div className={`text-2xl font-black font-mono ${k.valueTone}`}>{k.value}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate">{k.sub}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Money view — where the money is now */}
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-1">Money view</div>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                {[
                  { op: '', icon: Banknote, label: 'Collected', hint: 'from customers', value: tk(o.totals.cashIn), chip: 'bg-emerald-100 text-emerald-700', bg: 'from-emerald-50', tone: 'text-emerald-800' },
                  { op: '−', icon: Truck, label: 'Paid to suppliers', hint: 'for medicine', value: tk(o.totals.paidToSuppliers), chip: 'bg-amber-100 text-amber-700', bg: 'from-amber-50', tone: 'text-amber-800' },
                  { op: '−', icon: Wallet, label: 'Expenses', hint: 'rent, salary, bills', value: tk(o.totals.expenses), chip: 'bg-rose-100 text-rose-600', bg: 'from-rose-50', tone: 'text-rose-700' },
                  {
                    op: '=',
                    icon: PiggyBank,
                    label: 'Cash in hand',
                    hint: 'collected − paid out',
                    value: signedTk(o.totals.cashBalance),
                    chip: o.totals.cashBalance >= 0 ? 'bg-sky-100 text-sky-700' : 'bg-rose-100 text-rose-600',
                    bg: o.totals.cashBalance >= 0 ? 'from-sky-50' : 'from-rose-50',
                    tone: o.totals.cashBalance >= 0 ? 'text-sky-800' : 'text-rose-700',
                    strong: true,
                  },
                  { op: '+', icon: Boxes, label: 'Stock on shelf', hint: `sells for ${tk(o.stock.valueAtSale)}`, value: tk(o.stock.valueAtCost), chip: 'bg-violet-100 text-violet-700', bg: 'from-violet-50', tone: 'text-violet-800' },
                  { op: '+', icon: Users, label: 'Customer due', hint: `${o.counts.customers} customers`, value: tk(o.totals.customerDue), chip: 'bg-slate-200 text-slate-600', bg: 'from-slate-50', tone: 'text-slate-800' },
                ].map((m) => (
                  <div
                    key={m.label}
                    className={`relative rounded-3xl border bg-gradient-to-br ${m.bg} to-white p-4 ${
                      m.strong ? 'border-sky-200 ring-2 ring-sky-100' : 'border-slate-100'
                    } shadow-[0_2px_12px_rgba(15,23,42,0.03)]`}
                  >
                    {m.op && (
                      <span className="absolute top-3 right-3 h-6 w-6 rounded-full bg-white border border-slate-200 text-slate-500 text-sm font-black flex items-center justify-center">
                        {m.op}
                      </span>
                    )}
                    <span className={`h-9 w-9 rounded-2xl flex items-center justify-center ${m.chip}`}>
                      <m.icon className="h-4.5 w-4.5" />
                    </span>
                    <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mt-3">{m.label}</div>
                    <div className={`text-xl font-black font-mono ${m.tone}`}>{m.value}</div>
                    <div className="text-[10.5px] text-slate-400 mt-0.5 truncate">{m.hint}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Small soft tiles */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
              {[
                {
                  icon: Coins,
                  label: 'Medicine cost sold',
                  value: tk(o.totals.cost),
                  sub: `gross profit ${signedTk(o.totals.grossProfit)}`,
                  tone: 'text-slate-800',
                  chip: 'bg-emerald-50 text-emerald-600',
                  to: '/profit-loss',
                },
                {
                  icon: BadgePercent,
                  label: 'Discount given',
                  value: tk(o.totals.discount),
                  sub: `of ${tk(o.totals.salesBeforeDiscount)} billed`,
                  tone: 'text-slate-800',
                  chip: 'bg-violet-50 text-violet-600',
                  to: '/invoices',
                },
                {
                  icon: Pill,
                  label: 'Medicines',
                  value: o.stock.medicines.toLocaleString(),
                  sub: `${o.stock.lowStock} low · ${o.stock.outOfStock} out`,
                  tone: o.stock.lowStock + o.stock.outOfStock > 0 ? 'text-amber-600' : 'text-slate-800',
                  chip: 'bg-amber-50 text-amber-600',
                  to: '/inventory',
                },
                {
                  icon: CalendarClock,
                  label: 'Expiry alerts',
                  value: `${o.stock.expiringSoon + o.stock.expired}`,
                  sub: `${o.stock.expiringSoon} in 90 days · ${o.stock.expired} expired`,
                  tone: o.stock.expired > 0 ? 'text-rose-600' : 'text-slate-800',
                  chip: 'bg-rose-50 text-rose-500',
                  to: '/inventory?expiry=alert',
                },
              ].map((t) => (
                <Link key={t.label} to={t.to}>
                  <Card className="p-3.5 h-full hover:border-emerald-200 transition">
                    <div className="flex items-center gap-2">
                      <span className={`h-7 w-7 rounded-lg flex items-center justify-center ${t.chip}`}>
                        <t.icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 leading-tight">{t.label}</span>
                    </div>
                    <div className={`text-lg font-black font-mono mt-1.5 ${t.tone}`}>{t.value}</div>
                    <div className="text-[10.5px] text-slate-500 truncate">{t.sub}</div>
                  </Card>
                </Link>
              ))}
            </div>

            {/* Row: 30-day trend + where money went */}
            <div className="grid grid-cols-1 xl:grid-cols-[1.7fr_1fr] gap-4">
              <Card className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <Title icon={TrendingUp} title="Last 30 days" hint={`${tk(last30.sales)} sales · ${signedTk(last30.profit)} gross profit`} />
                  <div className="flex gap-3 text-[11px] text-slate-500 mt-1">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1 w-4 rounded bg-emerald-500" /> Sales
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1 w-4 rounded bg-sky-400" /> Gross profit
                    </span>
                  </div>
                </div>
                <AreaChart data={o.daily} />
              </Card>
              <Card className="p-5">
                <Title icon={PieChart} title="Where the sales money went" hint="all time" tone="bg-sky-50 text-sky-600" />
                <Donut
                  data={[
                    { label: 'Medicine cost', value: o.totals.cost, color: '#f59e0b' },
                    { label: 'Expenses', value: o.totals.expenses, color: '#fb7185' },
                    {
                      label: o.totals.netProfit >= 0 ? 'Net profit' : 'Net loss',
                      value: Math.abs(o.totals.netProfit),
                      color: o.totals.netProfit >= 0 ? '#10b981' : '#e11d48',
                    },
                  ]}
                  center={
                    <>
                      <span className="text-[10px] text-slate-400">Sales</span>
                      <span className="text-sm font-black font-mono">{short(o.totals.sales)}</span>
                    </>
                  }
                  empty="No sales yet."
                />
              </Card>
            </div>

            {/* Row: 12 months + top sellers */}
            <div className="grid grid-cols-1 xl:grid-cols-[1.7fr_1fr] gap-4">
              <Card className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <Title icon={CalendarClock} title="Last 12 months" hint="sales vs net profit" tone="bg-violet-50 text-violet-600" />
                  <div className="flex gap-3 text-[11px] text-slate-500 mt-1">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-200" /> Sales
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Profit
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-rose-400" /> Loss
                    </span>
                  </div>
                </div>
                <MonthBars data={o.trend} />
              </Card>
              <Card className="p-5">
                <Title icon={Trophy} title="Top sellers" hint="all time" to="/invoices" link="Sales" tone="bg-amber-50 text-amber-600" />
                {o.sellers.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center">No sales yet.</p>
                ) : (
                  <div className="space-y-3">
                    {o.sellers.slice(0, 5).map((s, i) => (
                      <div key={`${s.sellerId}-${s.name}`} className="flex items-center gap-2.5">
                        <span
                          className={`h-7 w-7 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
                            i === 0 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {i + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between gap-2 text-xs">
                            <span className="font-semibold truncate">
                              {s.name}
                              {!s.sellerId && <span className="font-normal text-slate-400"> (older)</span>}
                            </span>
                            <span className="font-mono font-bold">{tk(s.revenue)}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 mt-1 overflow-hidden">
                            <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-400" style={{ width: `${(s.revenue / topSellerMax) * 100}%` }} />
                          </div>
                          <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                            <span>{s.invoices} invoices</span>
                            <span>profit {signedTk(s.profit)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            {/* Row: three breakdown charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card className="p-5">
                <Title
                  icon={Boxes}
                  title="Stock value by category"
                  hint={`${tk(o.stock.valueAtCost)} at buying price`}
                  to="/inventory"
                  link="Stock"
                  tone="bg-sky-50 text-sky-600"
                />
                <Donut
                  data={o.stockByCategory.slice(0, 6).map((c, i) => ({ label: `${c.category} (${c.medicines})`, value: c.value, color: PALETTE[i % PALETTE.length] }))}
                  center={
                    <>
                      <span className="text-[10px] text-slate-400">Stock</span>
                      <span className="text-sm font-black font-mono">{short(o.stock.valueAtCost)}</span>
                    </>
                  }
                  empty="No stock yet."
                />
              </Card>
              <Card className="p-5">
                <Title icon={CreditCard} title="How customers pay" hint="sales by payment method" tone="bg-emerald-50 text-emerald-600" />
                <HBars
                  rows={o.paymentMethods.map((p, i) => ({
                    label: p.method,
                    value: p.total,
                    sub: `${p.invoices} invoices`,
                    color: p.method === 'Not recorded' ? '#cbd5e1' : PALETTE[i % PALETTE.length],
                  }))}
                  empty="No sales yet."
                />
              </Card>
              <Card className="p-5">
                <Title icon={Wallet} title="Expenses by category" hint="all time" to="/expenses" tone="bg-rose-50 text-rose-500" />
                <HBars
                  rows={o.expenseByCategory
                    .slice(0, 6)
                    .map((e, i) => ({ label: e.category, value: e.total, color: ['#fb7185', '#f59e0b', '#a78bfa', '#38bdf8', '#2dd4bf', '#94a3b8'][i % 6] }))}
                  empty="No expenses yet."
                />
              </Card>
            </div>

            {/* Row: recent activity + best medicines */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
              <Card className="p-5">
                <Title icon={Receipt} title="Recent sales" to="/invoices" />
                {o.recentSales.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center">No sales yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {o.recentSales.map((s) => (
                      <Link key={s.id} to={`/invoices/${s.id}`} className="flex items-center gap-3 py-2.5 group">
                        <span className="h-8 w-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                          <ShoppingCart className="h-3.5 w-3.5" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold truncate group-hover:text-emerald-700">{s.customerName}</div>
                          <div className="text-[10.5px] text-slate-400 truncate">
                            <UserRound className="h-3 w-3 inline -mt-0.5" /> {s.sellerName || '—'} · {timeAgo(s.createdAt)}
                          </div>
                        </div>
                        <span className="text-xs font-mono font-bold">{tk(s.grandTotal)}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-5">
                <Title icon={PackagePlus} title="Recent purchases" to="/purchases" tone="bg-amber-50 text-amber-600" />
                {o.recentPurchases.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center">No purchases yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {o.recentPurchases.map((p) => (
                      <div key={p.id} className="flex items-center gap-3 py-2.5">
                        <span className="h-8 w-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                          <Truck className="h-3.5 w-3.5" />
                        </span>
                        <div className="flex-1 min-w-0">
                          {p.medicineId ? (
                            <Link to={`/inventory/${p.medicineId}`} className="text-xs font-semibold truncate block hover:text-emerald-700">
                              {p.medicineName}
                            </Link>
                          ) : (
                            <div className="text-xs font-semibold truncate">{p.medicineName}</div>
                          )}
                          <div className="text-[10.5px] text-slate-400 truncate">
                            {p.supplierName || 'Supplier'} · by {p.createdByName || '—'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-mono font-bold">{tk(p.totalAmount)}</div>
                          {p.dueAmount > 0 && <div className="text-[10px] font-mono text-rose-500">due {tk(p.dueAmount)}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-5">
                <Title icon={Pill} title="Best-selling medicines" to="/profit-loss" link="Details" tone="bg-violet-50 text-violet-600" />
                <HBars
                  rows={o.topMedicines.map((m, i) => ({
                    label: m.name,
                    value: m.revenue,
                    sub: `${m.pieces.toLocaleString()} sold · profit ${signedTk(m.profit)}`,
                    color: PALETTE[i % PALETTE.length],
                  }))}
                  empty="No sales yet."
                />
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;
