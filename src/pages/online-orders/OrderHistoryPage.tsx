import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Bike,
  ChevronLeft,
  ChevronRight,
  History,
  KeyRound,
  Loader2,
  Package,
  Receipt,
  Search,
  TrendingDown,
  TrendingUp,
  Truck,
  Wallet,
} from 'lucide-react';
import { useGetOrderHistoryQuery, useGetRidersQuery } from '../../store/api/onlineOrderApi';

const tk = (n: number | string | null | undefined) =>
  `৳${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const when = (d?: string | null) => (d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const RANGES = [
  { id: 'today', label: 'Today' },
  { id: '7', label: '7 days' },
  { id: '30', label: '30 days' },
  { id: 'month', label: 'This month' },
  { id: 'custom', label: 'Custom' },
] as const;
type RangeId = (typeof RANGES)[number]['id'];
const rangeDates = (id: RangeId): { from: string; to: string } => {
  const now = new Date();
  if (id === 'today') return { from: ymd(now), to: ymd(now) };
  if (id === 'month') return { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to: ymd(now) };
  const days = Number(id) || 30;
  return { from: ymd(new Date(now.getTime() - (days - 1) * 86400000)), to: ymd(now) };
};

/** delivered / cancelled online orders: money, buying cost, profit, delivery charges, who finished each one */
export const OrderHistoryPage: React.FC = () => {
  const [range, setRange] = useState<RangeId>('30');
  const [dates, setDates] = useState(rangeDates('30'));
  const [status, setStatus] = useState<'completed' | 'cancelled' | 'all'>('completed');
  const [riderId, setRiderId] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [dates, status, riderId, q]);

  const { data: riders = [] } = useGetRidersQuery();
  const { data, isLoading, isFetching } = useGetOrderHistoryQuery({
    from: dates.from || undefined,
    to: dates.to || undefined,
    status,
    riderId: riderId || undefined,
    search: q || undefined,
    page,
  });
  const s = data?.summary;
  const rows = data?.data || [];
  const pg = data?.pagination;

  const pickRange = (id: RangeId) => {
    setRange(id);
    if (id !== 'custom') setDates(rangeDates(id));
  };

  const cards = s
    ? [
        { label: 'Online sales', value: tk(s.sales), sub: `${s.orders} delivered order(s)`, icon: Receipt, tone: 'text-emerald-700' },
        { label: 'Medicines sold', value: tk(s.medicineSales), sub: `buying cost ${tk(s.cost)}`, icon: Package, tone: 'text-slate-700' },
        {
          label: s.profit < 0 ? 'Loss' : 'Profit',
          value: tk(s.profit),
          sub: s.lossOrders ? `${s.lossOrders} order(s) at a loss (${tk(s.loss)})` : 'on medicines, without delivery',
          icon: s.profit < 0 ? TrendingDown : TrendingUp,
          tone: s.profit < 0 ? 'text-rose-600' : 'text-emerald-700',
        },
        { label: 'Delivery charges', value: tk(s.deliveryCharges), sub: 'collected from customers', icon: Truck, tone: 'text-sky-700' },
        { label: 'Cash with riders', value: tk(s.cashWithRiders), sub: `received ${tk(s.cashReceived)}`, icon: Wallet, tone: 'text-amber-700' },
        { label: 'Delivered with code', value: String(s.deliveredWithCode), sub: `of ${s.orders} order(s)`, icon: KeyRound, tone: 'text-violet-700' },
        { label: 'Cancelled', value: String(s.cancelled.orders), sub: tk(s.cancelled.amount), icon: Ban, tone: 'text-slate-500' },
      ]
    : [];

  return (
    <div className="max-w-7xl mx-auto space-y-4 pb-16 text-dark">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shadow-emerald-600/30">
            <History className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight flex items-center gap-2">
              Online Order History {isFetching && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
            </h1>
            <p className="text-xs text-slate-500">Sales, buying cost, profit and delivery charges from app orders · who delivered each one</p>
          </div>
        </div>
      </div>

      {/* filters */}
      <div className="bg-white rounded-3xl border border-slate-100 p-3 flex flex-col xl:flex-row xl:items-center gap-3">
        <div className="flex gap-1 overflow-x-auto no-scrollbar">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => pickRange(r.id)}
              className={`shrink-0 px-3 h-9 rounded-xl text-xs font-bold cursor-pointer ${range === r.id ? 'bg-emerald-600 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              {r.label}
            </button>
          ))}
        </div>
        {range === 'custom' && (
          <div className="flex items-center gap-1.5 text-xs">
            <input type="date" value={dates.from} onChange={(e) => setDates((d) => ({ ...d, from: e.target.value }))} className="h-9 px-2 rounded-xl bg-slate-50 border border-slate-200" />
            <span className="text-slate-400">to</span>
            <input type="date" value={dates.to} onChange={(e) => setDates((d) => ({ ...d, to: e.target.value }))} className="h-9 px-2 rounded-xl bg-slate-50 border border-slate-200" />
          </div>
        )}
        <div className="flex flex-wrap gap-2 xl:ml-auto">
          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="h-9 px-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <option value="completed">Delivered</option>
            <option value="cancelled">Cancelled</option>
            <option value="all">Both</option>
          </select>
          <select value={riderId} onChange={(e) => setRiderId(e.target.value)} className="h-9 px-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <option value="">All riders</option>
            {riders.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Order no, name or phone…"
              className="h-9 w-56 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* cards */}
      {isLoading ? (
        <div className="h-28 flex items-center justify-center text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
            {cards.map((c) => (
              <div key={c.label} className="bg-white rounded-3xl border border-slate-100 p-4">
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wide text-slate-400">
                  <c.icon className={`h-3.5 w-3.5 ${c.tone}`} /> {c.label}
                </div>
                <div className={`text-lg font-black font-mono mt-1 ${c.tone}`}>{c.value}</div>
                <div className="text-[10.5px] text-slate-500">{c.sub}</div>
              </div>
            ))}
          </div>
          {s && s.costUnknownOrders > 0 && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-100 text-[11px] text-amber-800">
              {s.costUnknownOrders} order(s) ({tk(s.salesWithoutCost)} of medicines) were delivered before buying prices were kept, so their profit is not counted.
            </div>
          )}

          {/* per rider + who finished */}
          {(data?.byRider.length || data?.byCompletedBy.length) ? (
            <div className="grid md:grid-cols-2 gap-3">
              <div className="bg-white rounded-3xl border border-slate-100 p-4 text-xs">
                <div className="font-black text-sm mb-2 flex items-center gap-1.5">
                  <Bike className="h-4 w-4 text-sky-600" /> By rider
                </div>
                {data?.byRider.length ? (
                  <div className="space-y-1.5">
                    {data.byRider.map((r) => (
                      <div key={r.riderId} className="flex justify-between">
                        <span className="font-semibold">{r.riderName}</span>
                        <span className="font-mono text-slate-600">
                          {r.orders} · {tk(r.amount)} <span className="text-slate-400">(delivery {tk(r.deliveryCharges)})</span>
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-slate-400">No rider deliveries in this time.</div>
                )}
              </div>
              <div className="bg-white rounded-3xl border border-slate-100 p-4 text-xs">
                <div className="font-black text-sm mb-2">Completed by</div>
                {data?.byCompletedBy.length ? (
                  <div className="space-y-1.5">
                    {data.byCompletedBy.map((c, i) => (
                      <div key={`${c.id}-${i}`} className="flex justify-between">
                        <span className="font-semibold">
                          {c.name || '—'} <span className="font-normal text-slate-400">· {c.type === 'rider' ? 'rider' : 'staff'}</span>
                        </span>
                        <span className="font-mono text-slate-600">{c.orders} order(s)</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-slate-400">Nothing yet.</div>
                )}
              </div>
            </div>
          ) : null}

          {/* table */}
          <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
            {rows.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">No orders in this time.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-[10.5px] uppercase tracking-wide text-slate-400 border-b border-slate-100">
                      <th className="text-left px-4 py-2 font-bold">Order</th>
                      <th className="text-left px-3 py-2 font-bold">Customer</th>
                      <th className="text-right px-3 py-2 font-bold">Medicines</th>
                      <th className="text-right px-3 py-2 font-bold">Delivery</th>
                      <th className="text-right px-3 py-2 font-bold">Total</th>
                      <th className="text-right px-3 py-2 font-bold">Buying cost</th>
                      <th className="text-right px-3 py-2 font-bold">Profit</th>
                      <th className="text-left px-3 py-2 font-bold">Priced / confirmed</th>
                      <th className="text-left px-3 py-2 font-bold">Completed by</th>
                      <th className="text-left px-4 py-2 font-bold">Cash</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((o) => {
                      const profit = o.profit == null ? null : Number(o.profit);
                      return (
                        <tr key={o.id} className="border-b border-slate-50 align-top">
                          <td className="px-4 py-2.5">
                            <Link to={`/online-orders?order=${o.id}`} className="font-mono font-bold text-emerald-700 hover:underline">
                              #{o.orderNo}
                            </Link>
                            <div className="text-[10.5px] text-slate-400">{when(o.deliveredAt || o.updatedAt)}</div>
                            {o.status === 'cancelled' && <div className="text-[10.5px] font-bold text-rose-600">Cancelled</div>}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold">{o.customerName}</div>
                            <div className="text-[10.5px] text-slate-400">
                              {o.phone} · {o.fulfillment === 'pickup' ? 'pickup' : 'delivery'}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono">{tk(o.subtotal)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-sky-700">{Number(o.deliveryCharge) > 0 ? tk(o.deliveryCharge) : '—'}</td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold">{tk(o.total)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-600">{o.costTotal == null ? '—' : tk(o.costTotal)}</td>
                          <td className={`px-3 py-2.5 text-right font-mono font-bold ${profit == null ? 'text-slate-400' : profit < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                            {profit == null ? '—' : tk(profit)}
                          </td>
                          <td className="px-3 py-2.5 text-[10.5px] text-slate-600">
                            {o.pricedByName && <div>Priced: {o.pricedByName}</div>}
                            {o.confirmedByName && <div>Confirmed: {o.confirmedByName}</div>}
                            {!o.pricedByName && !o.confirmedByName && '—'}
                          </td>
                          <td className="px-3 py-2.5 text-[10.5px]">
                            {o.completedBy?.name ? (
                              <>
                                <div className="font-semibold">
                                  {o.completedBy.name} <span className="font-normal text-slate-400">· {o.completedBy.type === 'rider' ? 'rider' : 'staff'}</span>
                                </div>
                                {o.fulfillment === 'delivery' && (
                                  <div className={o.completedBy.withOtp ? 'text-emerald-700' : 'text-amber-700'}>{o.completedBy.withOtp ? 'with code' : 'no code'}</div>
                                )}
                              </>
                            ) : o.riderName ? (
                              <div className="text-slate-500">Rider: {o.riderName}</div>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-[10.5px]">
                            {o.cashStatus === 'with_rider' && <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-bold">With rider</span>}
                            {o.cashStatus === 'submitted' && <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 font-bold">Handed over</span>}
                            {o.cashStatus === 'received' && <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">Received</span>}
                            {!o.cashStatus && <span className="text-slate-400">{o.status === 'completed' ? 'At counter' : '—'}</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {pg && pg.totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-xs">
                <span className="text-slate-500">
                  Page {pg.page} of {pg.totalPages} · {pg.total} order(s)
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="h-8 w-8 rounded-xl border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={page >= pg.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="h-8 w-8 rounded-xl border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
