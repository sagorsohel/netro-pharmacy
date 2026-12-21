import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bike,
  Banknote,
  ChevronRight,
  History,
  Loader2,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useGetOrderHistoryQuery, type OnlineOrder } from '../../store/api/onlineOrderApi';

const tk = (n: number | string | null | undefined) =>
  `৳${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const todayDhaka = () => new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);
const daysAgo = (d: number) => new Date(Date.now() + 6 * 3600 * 1000 - d * 86400000).toISOString().slice(0, 10);
const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

const CASH_BADGE: Record<string, { label: string; cls: string }> = {
  with_rider: { label: 'With rider', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  submitted: { label: 'Pending approval', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  received: { label: 'Collected', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

export const OrderHistoryPanel: React.FC<{ onOpenOrder?: (id: string) => void }> = ({ onOpenOrder }) => {
  const [preset, setPreset] = useState<'today' | '7' | '30' | 'all'>('30');
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(todayDhaka());
  const [status, setStatus] = useState<'completed' | 'cancelled' | 'all'>('completed');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const applyPreset = (p: 'today' | '7' | '30' | 'all') => {
    setPreset(p);
    setPage(1);
    if (p === 'today') {
      setFrom(todayDhaka());
      setTo(todayDhaka());
    } else if (p === '7') {
      setFrom(daysAgo(6));
      setTo(todayDhaka());
    } else if (p === '30') {
      setFrom(daysAgo(29));
      setTo(todayDhaka());
    } else {
      setFrom('');
      setTo('');
    }
  };

  const { data, isLoading, isFetching } = useGetOrderHistoryQuery({
    from: from || undefined,
    to: to || undefined,
    status,
    search: q || undefined,
    page,
    limit: 30,
  });

  const s = data?.summary;
  const rows = data?.data || [];
  const byRider = data?.byRider || [];
  const byCompleted = data?.byCompletedBy || [];
  const pg = data?.pagination;
  const isProfit = Number(s?.profit || 0) >= 0;

  return (
    <div className="space-y-4">
      {/* filters */}
      <div className="bg-white rounded-3xl border border-slate-100 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-black flex items-center gap-1.5 mr-2">
            <History className="h-4 w-4 text-emerald-600" /> Online Order History
          </span>
          {(
            [
              { id: 'today', label: 'Today' },
              { id: '7', label: '7 days' },
              { id: '30', label: '30 days' },
              { id: 'all', label: 'All time' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className={`h-8 px-3 rounded-xl text-xs font-bold cursor-pointer ${
                preset === p.id ? 'bg-emerald-600 text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {p.label}
            </button>
          ))}
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPreset('all');
              setPage(1);
            }}
            className="h-8 px-2.5 rounded-xl border border-slate-200 text-xs bg-slate-50"
            aria-label="From date"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPreset('all');
              setPage(1);
            }}
            className="h-8 px-2.5 rounded-xl border border-slate-200 text-xs bg-slate-50"
            aria-label="To date"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as 'completed' | 'cancelled' | 'all');
              setPage(1);
            }}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold"
            aria-label="Status filter"
          >
            <option value="completed">Delivered</option>
            <option value="cancelled">Cancelled</option>
            <option value="all">All finished</option>
          </select>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Order no, name or phone…"
              className="h-9 w-52 pl-8 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* summary KPI cards */}
      {s && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-3xl border border-slate-100 p-4 flex items-center gap-3">
            <span className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Banknote className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Online Sales</div>
              <div className="text-lg font-black font-mono text-dark truncate">{tk(s.sales)}</div>
              <div className="text-[10.5px] text-slate-500 truncate">
                {s.orders} orders · med {tk(s.medicineSales)}
              </div>
            </div>
          </div>

          <div className={`bg-white rounded-3xl border p-4 flex items-center gap-3 ${isProfit ? 'border-emerald-200' : 'border-rose-200'}`}>
            <span
              className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 ${
                isProfit ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
              }`}
            >
              {isProfit ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{isProfit ? 'Net Profit' : 'Net Loss'}</div>
              <div className={`text-lg font-black font-mono truncate ${isProfit ? 'text-emerald-700' : 'text-rose-600'}`}>
                {isProfit ? '' : '-'}
                {tk(Math.abs(s.profit))}
              </div>
              <div className="text-[10.5px] text-slate-500 truncate">
                cost {tk(s.cost)}
                {s.lossOrders > 0 ? ` · ${s.lossOrders} loss` : ''}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-100 p-4 flex items-center gap-3">
            <span className="h-10 w-10 rounded-2xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
              <Bike className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Delivery Charge</div>
              <div className="text-lg font-black font-mono text-sky-700 truncate">{tk(s.deliveryCharges)}</div>
              <div className="text-[10.5px] text-slate-500 truncate">
                {s.deliveredWithCode} verified by code
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-100 p-4 flex items-center gap-3">
            <span className="h-10 w-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Wallet className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Rider Cash Collected</div>
              <div className="text-lg font-black font-mono text-dark truncate">{tk(s.cashReceived)}</div>
              <div className="text-[10.5px] text-amber-700 font-semibold truncate">
                {tk(s.cashWithRiders)} pending with riders
              </div>
            </div>
          </div>
        </div>
      )}

      {s && s.costUnknownOrders > 0 && (
        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
          <b>Note:</b> {s.costUnknownOrders} older order(s) ({tk(s.salesWithoutCost)}) had no buying cost recorded, so their profit is excluded from the total.
        </div>
      )}

      {/* breakdown by rider & who completed */}
      {(byCompleted.length > 0 || byRider.length > 0) && (
        <div className="grid md:grid-cols-2 gap-3">
          {byCompleted.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-100 p-4 space-y-2">
              <div className="text-xs font-black flex items-center gap-1.5">
                <UserCheck className="h-4 w-4 text-emerald-600" /> Who completed orders
              </div>
              <div className="flex flex-wrap gap-2">
                {byCompleted.map((c) => (
                  <div key={c.id || c.name} className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-100 text-xs">
                    <b>{c.name}</b> <span className="text-slate-500">({c.type === 'rider' ? 'Rider' : c.type === 'admin' ? 'Admin' : 'Staff'})</span>
                    <span className="ml-1.5 font-mono font-bold text-emerald-700">· {c.orders}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {byRider.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-100 p-4 space-y-2">
              <div className="text-xs font-black flex items-center gap-1.5">
                <Bike className="h-4 w-4 text-sky-600" /> Delivered by rider
              </div>
              <div className="flex flex-wrap gap-2">
                {byRider.map((r) => (
                  <div key={r.riderId} className="px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-100 text-xs">
                    <b>{r.riderName}</b>
                    <span className="ml-1.5 font-mono text-sky-700 font-bold">{r.orders}</span>
                    <span className="text-slate-500 font-mono"> · {tk(r.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* history table */}
      <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
        {isLoading ? (
          <div className="h-40 flex items-center justify-center text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">No orders found in this period.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10.5px] uppercase tracking-wide text-slate-400 border-b border-slate-100 bg-slate-50/50">
                  <th className="text-left px-4 py-3 font-bold">Order</th>
                  <th className="text-left px-3 py-3 font-bold">Customer</th>
                  <th className="text-right px-3 py-3 font-bold">Sales</th>
                  <th className="text-right px-3 py-3 font-bold">Delivery</th>
                  <th className="text-right px-3 py-3 font-bold">Cost</th>
                  <th className="text-right px-3 py-3 font-bold">Profit/Loss</th>
                  <th className="text-left px-3 py-3 font-bold">Completed By</th>
                  <th className="text-left px-3 py-3 font-bold">Rider Cash</th>
                  <th className="text-right px-4 py-3 font-bold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {rows.map((o: OnlineOrder) => {
                  const pVal = o.profit === null || o.profit === undefined ? null : Number(o.profit);
                  const cashInfo = o.cashStatus ? CASH_BADGE[o.cashStatus] : null;
                  return (
                    <tr key={o.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-dark">#{o.orderNo}</div>
                        <div className="text-[10.5px] text-slate-400">{fmtDate(o.deliveredAt || o.updatedAt)}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-dark">{o.customerName}</div>
                        <div className="text-[10.5px] text-slate-500">
                          {o.phone} · {o.fulfillment === 'pickup' ? 'Pickup' : 'Delivery'}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-bold">{tk(o.total)}</td>
                      <td className="px-3 py-3 text-right font-mono text-sky-700">{tk(o.deliveryCharge)}</td>
                      <td className="px-3 py-3 text-right font-mono text-slate-500">{o.costTotal === null || o.costTotal === undefined ? '—' : tk(o.costTotal)}</td>
                      <td className="px-3 py-3 text-right font-mono font-black">
                        {pVal === null ? (
                          <span className="text-slate-300">—</span>
                        ) : (
                          <span className={pVal >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
                            {pVal >= 0 ? '+' : '-'}
                            {tk(Math.abs(pVal))}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-dark flex items-center gap-1">
                          {o.completedByName || '—'}
                          {o.deliveredWithOtp && (
                            <span title="Delivered with 6-digit OTP code" className="text-emerald-600">
                              <ShieldCheck className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </div>
                        {o.riderName && o.riderName !== o.completedByName && (
                          <div className="text-[10px] text-slate-400">Rider: {o.riderName}</div>
                        )}
                        {o.invoiceNo && o.invoiceId && (
                          <Link to={`/invoices/${o.invoiceId}`} className="text-[10px] text-emerald-700 hover:underline font-mono">
                            {o.invoiceNo}
                          </Link>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        {cashInfo ? (
                          <span className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-bold ${cashInfo.cls}`}>
                            {cashInfo.label}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {onOpenOrder && (
                          <button
                            type="button"
                            onClick={() => onOpenOrder(o.id)}
                            className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                          >
                            View <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {pg && pg.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>
              Page {pg.page} of {pg.totalPages} · {pg.total} orders {isFetching && <Loader2 className="inline h-3 w-3 animate-spin ml-1" />}
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="h-8 px-3 rounded-lg border border-slate-200 font-bold disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= pg.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="h-8 px-3 rounded-lg border border-slate-200 font-bold disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
