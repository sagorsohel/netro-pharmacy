import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  BadgePercent,
  Boxes,
  CalendarClock,
  Coins,
  Loader2,
  PackagePlus,
  Pill,
  PlusCircle,
  Receipt,
  ShoppingCart,
  Trophy,
  Truck,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import { useAppSelector } from '../../store/hooks';
import { useGetOverviewQuery, type PharmacyOverview } from '../../store/api/reportApi';

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const tk = (v: unknown, digits = 0) => `৳${n(v).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
const signedTk = (v: number) => `${v < 0 ? '−' : ''}${tk(Math.abs(v))}`;
const monthShort = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short' });
};
const timeAgo = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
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

const Card: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = '', children }) => (
  <div className={`bg-white rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] ${className}`}>{children}</div>
);

const SectionTitle: React.FC<{ icon: React.ElementType; title: string; to?: string; link?: string }> = ({ icon: Icon, title, to, link }) => (
  <div className="flex items-center justify-between mb-3">
    <h3 className="text-sm font-black flex items-center gap-2">
      <Icon className="h-4 w-4 text-primary" /> {title}
    </h3>
    {to && (
      <Link to={to} className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-1">
        {link || 'View all'} <ArrowRight className="h-3 w-3" />
      </Link>
    )}
  </div>
);

/** 12-month sales vs net profit */
const TrendChart: React.FC<{ data: PharmacyOverview['trend'] }> = ({ data }) => {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 210;
  const padL = 48;
  const padB = 24;
  const padT = 8;
  const max = Math.max(1, ...data.map((d) => Math.max(d.revenue, d.profit)));
  const min = Math.min(0, ...data.map((d) => d.profit));
  const span = max - min || 1;
  const y = (v: number) => padT + ((max - v) / span) * (H - padT - padB);
  const zero = y(0);
  const slot = (W - padL) / data.length;
  const bw = Math.min(18, slot * 0.32);
  const h = hover !== null ? data[hover] : null;
  // hide the negative label when it would sit on top of the 0 line label
  const ticks = [max, max / 2, 0, ...(min < 0 && y(min) - y(0) > 14 ? [min] : [])];

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-52" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke={t === 0 ? '#cbd5e1' : '#f1f5f9'} />
            <text x={padL - 8} y={y(t) + 3} textAnchor="end" fontSize="10" fill="#94a3b8">
              {Math.abs(t) >= 1000 ? `${Math.round(t / 1000)}k` : Math.round(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = padL + i * slot + slot / 2;
          const salesTop = y(d.revenue);
          const pTop = Math.min(y(d.profit), zero);
          const pH = Math.max(1.5, Math.abs(y(d.profit) - zero));
          const dim = hover !== null && hover !== i;
          return (
            <g key={d.month} onMouseEnter={() => setHover(i)}>
              <rect x={padL + i * slot} y={padT} width={slot} height={H - padT - padB} fill="transparent" />
              <rect x={x - bw - 1} y={salesTop} width={bw} height={Math.max(1.5, zero - salesTop)} rx={4} fill="#c7e9d5" opacity={dim ? 0.5 : 1} />
              <rect x={x + 1} y={pTop} width={bw} height={pH} rx={4} fill={d.profit >= 0 ? '#008A3D' : '#e11d48'} opacity={dim ? 0.5 : 1} />
              <text x={x} y={H - 7} textAnchor="middle" fontSize="10" fill="#94a3b8">
                {monthShort(d.month)}
              </text>
            </g>
          );
        })}
      </svg>
      {h && (
        <div className="absolute top-0 right-0 rounded-xl bg-dark text-white text-[11px] px-3 py-2 shadow-lg pointer-events-none space-y-0.5">
          <div className="font-bold">
            {new Date(`${h.month}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
          </div>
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

export const DashboardPage: React.FC = () => {
  const { user, pharmacy } = useAppSelector((state) => state.auth);
  const { data, isLoading, isError, refetch } = useGetOverviewQuery();
  const o = data?.data;

  const topSellerMax = useMemo(() => Math.max(1, ...(o?.sellers || []).map((s) => s.revenue)), [o]);
  const topMedMax = useMemo(() => Math.max(1, ...(o?.topMedicines || []).map((m) => m.revenue)), [o]);

  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-16 text-dark font-sans">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#008A3D] via-[#00753a] to-[#0b3b2a] text-white p-6 sm:p-7">
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/10" />
        <div className="absolute right-24 -bottom-24 h-56 w-56 rounded-full bg-white/5" />
        <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div>
            <div className="text-[11px] font-semibold text-emerald-100/90">{today}</div>
            <h1 className="text-2xl font-black tracking-tight mt-1">
              {greeting()}, {user?.name?.split(' ')[0] || 'there'} 👋
            </h1>
            <p className="text-sm text-emerald-50/90 mt-1">{pharmacy?.name || 'Netro Pharmacy'} — overview of everything since you started.</p>
            {o && (
              <div className="mt-3 inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-white/12 px-3.5 py-2 text-[11.5px] backdrop-blur-sm">
                <span className="font-semibold">Today:</span>
                <span>{tk(o.today.sales)} sales</span>
                <span className="opacity-50">•</span>
                <span>{o.today.invoices} invoices</span>
                <span className="opacity-50">•</span>
                <span>{signedTk(o.today.grossProfit)} gross profit</span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/pos" className="h-10 px-4 rounded-xl bg-white text-[#00753a] font-black text-xs inline-flex items-center gap-2 shadow-lg hover:bg-emerald-50">
              <ShoppingCart className="h-4 w-4" /> New sale
            </Link>
            <Link to="/inventory/stock-in" className="h-10 px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 font-bold text-xs inline-flex items-center gap-2">
              <PlusCircle className="h-4 w-4" /> Add medicine
            </Link>
            <Link to="/expenses" className="h-10 px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 font-bold text-xs inline-flex items-center gap-2">
              <Wallet className="h-4 w-4" /> Add expense
            </Link>
          </div>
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
          <button type="button" onClick={() => refetch()} className="mt-3 text-xs font-bold text-primary hover:underline cursor-pointer">
            Try again
          </button>
        </Card>
      ) : (
        <>
          {/* All-time headline numbers */}
          <div>
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-1">All-time totals</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              <Link to="/invoices" className="group">
                <Card className="p-5 h-full group-hover:border-primary/30 transition">
                  <div className="flex items-start justify-between">
                    <span className="h-10 w-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                      <Receipt className="h-5 w-5" />
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-primary" />
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mt-3">Total sales</div>
                  <div className="text-2xl font-black font-mono mt-0.5">{tk(o.totals.sales)}</div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {o.totals.invoices.toLocaleString()} invoices · {o.totals.piecesSold.toLocaleString()} items sold
                  </div>
                </Card>
              </Link>

              <Link to="/purchases" className="group">
                <Card className="p-5 h-full group-hover:border-amber-300/60 transition">
                  <div className="flex items-start justify-between">
                    <span className="h-10 w-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                      <Truck className="h-5 w-5" />
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-amber-600" />
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mt-3">Total purchases</div>
                  <div className="text-2xl font-black font-mono mt-0.5">{tk(o.totals.purchases)}</div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Paid {tk(o.totals.paidToSuppliers)} ·{' '}
                    <span className={o.totals.supplierDue > 0 ? 'text-rose-600 font-semibold' : ''}>Due {tk(o.totals.supplierDue)}</span>
                  </div>
                </Card>
              </Link>

              <Link to="/profit-loss" className="group">
                <Card className={`p-5 h-full transition ${o.totals.netProfit >= 0 ? 'bg-emerald-50/60 border-emerald-100' : 'bg-rose-50/60 border-rose-100'}`}>
                  <div className="flex items-start justify-between">
                    <span
                      className={`h-10 w-10 rounded-2xl flex items-center justify-center ${
                        o.totals.netProfit >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-600'
                      }`}
                    >
                      {o.totals.netProfit >= 0 ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownRight className="h-5 w-5" />}
                    </span>
                    <span className="text-[10.5px] font-bold text-slate-500">margin {o.totals.margin.toFixed(1)}%</span>
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mt-3">
                    {o.totals.netProfit >= 0 ? 'Net profit (নিট লাভ)' : 'Net loss (নিট ক্ষতি)'}
                  </div>
                  <div className={`text-2xl font-black font-mono mt-0.5 ${o.totals.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {tk(Math.abs(o.totals.netProfit))}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Gross {signedTk(o.totals.grossProfit)} − expenses {tk(o.totals.expenses)}
                  </div>
                </Card>
              </Link>

              <Link to="/expenses" className="group">
                <Card className="p-5 h-full group-hover:border-rose-200 transition">
                  <div className="flex items-start justify-between">
                    <span className="h-10 w-10 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center">
                      <Wallet className="h-5 w-5" />
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-rose-500" />
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mt-3">Total expenses</div>
                  <div className="text-2xl font-black font-mono mt-0.5 text-rose-600">{tk(o.totals.expenses)}</div>
                  <div className="text-[11px] text-slate-500 mt-1">{o.totals.expenseCount} entries · rent, salary, bills…</div>
                </Card>
              </Link>
            </div>
          </div>

          {/* Why profit ≠ sales − purchases: money view */}
          <Card className="p-4">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <span className="font-black text-slate-600">Money view</span>
              <span>
                Collected <b className="font-mono">{tk(o.totals.cashIn)}</b>
              </span>
              <span className="text-slate-300">−</span>
              <span>
                Paid to suppliers <b className="font-mono">{tk(o.totals.paidToSuppliers)}</b>
              </span>
              <span className="text-slate-300">−</span>
              <span>
                Expenses <b className="font-mono">{tk(o.totals.expenses)}</b>
              </span>
              <span className="text-slate-300">=</span>
              <span>
                Cash <b className={`font-mono ${o.totals.cashBalance >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{signedTk(o.totals.cashBalance)}</b>
              </span>
              <span className="text-slate-300">+</span>
              <span>
                Stock on shelf <b className="font-mono">{tk(o.stock.valueAtCost)}</b>
              </span>
              <span className="text-slate-300">+</span>
              <span>
                Customer due <b className="font-mono">{tk(o.totals.customerDue)}</b>
              </span>
            </div>
            <p className="text-[10.5px] text-slate-500 mt-2">
              Profit counts only the medicines you have sold (sale price − their buying price). Medicine you bought but have not sold yet is not a loss —
              it is still on the shelf as stock.
            </p>
            {o.totals.unknownCostLines > 0 && (
              <p className="text-[10.5px] text-amber-700 mt-1 flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5" /> {o.totals.unknownCostLines} sold item(s) have no buying price, so profit is too high — set their buying
                price in Medicine Stock → Edit.
              </p>
            )}
          </Card>

          {/* Secondary tiles */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {[
              { icon: Coins, label: 'Medicine cost sold', value: tk(o.totals.cost), sub: `gross profit ${signedTk(o.totals.grossProfit)}`, tone: 'text-slate-700', to: '/profit-loss' },
              { icon: BadgePercent, label: 'Discount given', value: tk(o.totals.discount), sub: `of ${tk(o.totals.salesBeforeDiscount)} billed`, tone: 'text-slate-700', to: '/invoices' },
              { icon: Boxes, label: 'Stock value', value: tk(o.stock.valueAtCost), sub: `sells for ${tk(o.stock.valueAtSale)}`, tone: 'text-slate-700', to: '/inventory' },
              {
                icon: Pill,
                label: 'Medicines',
                value: o.stock.medicines.toLocaleString(),
                sub: `${o.stock.lowStock} low · ${o.stock.outOfStock} out of stock`,
                tone: o.stock.lowStock + o.stock.outOfStock > 0 ? 'text-amber-600' : 'text-slate-700',
                to: '/inventory',
              },
              {
                icon: CalendarClock,
                label: 'Expiry alerts',
                value: `${o.stock.expiringSoon + o.stock.expired}`,
                sub: `${o.stock.expiringSoon} in 90 days · ${o.stock.expired} expired`,
                tone: o.stock.expired > 0 ? 'text-rose-600' : o.stock.expiringSoon > 0 ? 'text-amber-600' : 'text-slate-700',
                to: '/inventory',
              },
              {
                icon: Users,
                label: 'Customer due',
                value: tk(o.totals.customerDue),
                sub: `${o.counts.customers} customers · ${o.counts.staff} staff`,
                tone: o.totals.customerDue > 0 ? 'text-rose-600' : 'text-slate-700',
                to: '/customers',
              },
            ].map((t) => (
              <Link key={t.label} to={t.to}>
                <Card className="p-4 h-full hover:border-primary/30 transition">
                  <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400 flex items-center gap-1.5">
                    <t.icon className="h-3.5 w-3.5" /> {t.label}
                  </div>
                  <div className={`text-lg font-black font-mono mt-1 ${t.tone}`}>{t.value}</div>
                  <div className="text-[10.5px] text-slate-500 mt-0.5 truncate">{t.sub}</div>
                </Card>
              </Link>
            ))}
          </div>

          {/* Trend + sellers */}
          <div className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-5">
            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <h3 className="text-sm font-black">Last 12 months</h3>
                <div className="flex gap-3 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#c7e9d5]" /> Sales
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-primary" /> Net profit
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" /> Loss
                  </span>
                </div>
              </div>
              <TrendChart data={o.trend} />
            </Card>

            <Card className="p-5">
              <SectionTitle icon={Trophy} title="Top sellers (all time)" to="/invoices" link="Sales" />
              {o.sellers.length === 0 ? (
                <p className="text-xs text-slate-500">No sales yet.</p>
              ) : (
                <div className="space-y-3">
                  {o.sellers.slice(0, 6).map((s, i) => (
                    <div key={`${s.sellerId}-${s.name}`} className="flex items-center gap-2.5">
                      <span
                        className={`h-7 w-7 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
                          i === 0 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {i + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between gap-2 text-xs">
                          <span className="font-semibold truncate">
                            {s.name}
                            {!s.sellerId && <span className="font-normal text-slate-400"> (older sales)</span>}
                          </span>
                          <span className="font-mono font-bold">{tk(s.revenue)}</span>
                        </div>
                        <div className="flex justify-between text-[10.5px] text-slate-400">
                          <span>{s.invoices} invoices</span>
                          <span>profit {signedTk(s.profit)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 mt-1 overflow-hidden">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${(s.revenue / topSellerMax) * 100}%` }} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Recent activity + best medicines */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            <Card className="p-5">
              <SectionTitle icon={Receipt} title="Recent sales" to="/invoices" />
              {o.recentSales.length === 0 ? (
                <p className="text-xs text-slate-500">No sales yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {o.recentSales.map((s) => (
                    <Link key={s.id} to={`/invoices/${s.id}`} className="flex items-center gap-3 py-2.5 group">
                      <span className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <ShoppingCart className="h-3.5 w-3.5" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold truncate group-hover:text-primary">{s.customerName}</div>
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
              <SectionTitle icon={PackagePlus} title="Recent purchases" to="/purchases" />
              {o.recentPurchases.length === 0 ? (
                <p className="text-xs text-slate-500">No purchases yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {o.recentPurchases.map((p) => (
                    <div key={p.id} className="flex items-center gap-3 py-2.5">
                      <span className="h-8 w-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                        <Truck className="h-3.5 w-3.5" />
                      </span>
                      <div className="flex-1 min-w-0">
                        {p.medicineId ? (
                          <Link to={`/inventory/${p.medicineId}`} className="text-xs font-semibold truncate block hover:text-primary">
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
                        {p.dueAmount > 0 && <div className="text-[10px] font-mono text-rose-600">due {tk(p.dueAmount)}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-5">
              <SectionTitle icon={Pill} title="Best-selling medicines" to="/profit-loss" link="Details" />
              {o.topMedicines.length === 0 ? (
                <p className="text-xs text-slate-500">No sales yet.</p>
              ) : (
                <div className="space-y-3">
                  {o.topMedicines.map((m) => (
                    <div key={`${m.medicineId}-${m.name}`}>
                      <div className="flex justify-between gap-2 text-xs">
                        {m.medicineId ? (
                          <Link to={`/inventory/${m.medicineId}`} className="font-semibold truncate hover:text-primary">
                            {m.name}
                          </Link>
                        ) : (
                          <span className="font-semibold truncate">{m.name}</span>
                        )}
                        <span className="font-mono font-bold">{tk(m.revenue)}</span>
                      </div>
                      <div className="flex justify-between text-[10.5px] text-slate-400">
                        <span>{m.pieces.toLocaleString()} sold</span>
                        <span className={m.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}>profit {signedTk(m.profit)}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 mt-1 overflow-hidden">
                        <div className="h-full rounded-full bg-amber-400" style={{ width: `${(m.revenue / topMedMax) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {(o.stock.lowStock > 0 || o.stock.outOfStock > 0 || o.stock.expired > 0) && (
            <Link
              to="/inventory"
              className="flex items-center gap-2 rounded-2xl bg-amber-50 border border-amber-100 px-4 py-3 text-xs text-amber-800 hover:bg-amber-100/70"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {o.stock.outOfStock > 0 && `${o.stock.outOfStock} out of stock · `}
                {o.stock.lowStock > 0 && `${o.stock.lowStock} running low · `}
                {o.stock.expired > 0 && `${o.stock.expired} expired with stock left · `}
                open Medicine Stock to restock
              </span>
              <ArrowRight className="h-3.5 w-3.5 ml-auto" />
            </Link>
          )}
        </>
      )}
    </div>
  );
};

export default DashboardPage;
