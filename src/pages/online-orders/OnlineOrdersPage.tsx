import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  Bike,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileImage,
  History,
  Loader2,
  MapPin,
  Package,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Tag,
  UserCheck,
  Eye,
  PhoneCall,
  X,
  XCircle,
} from 'lucide-react';
import { useAppSelector } from '../../store/hooks';
import {
  useAssignOrderRiderMutation,
  useGetCashHandoversQuery,
  useGetOnlineOrdersQuery,
  useGetOnlineOrderQuery,
  useGetOnlineOrderSummaryQuery,
  useGetRidersQuery,
  useUpdateOnlineOrderStatusMutation,
  useGetOnlineOrderSettingsQuery,
  useUpdateOnlineOrderSettingsMutation,
  useGetConfirmHistoryQuery,
  type OnlineOrder,
  type OnlineOrderStatus,
} from '../../store/api/onlineOrderApi';
import { BillView, RequestReview, RequestSource, timeLeft } from './RequestReview';
import { DeliverySettingsModal } from './DeliverySettingsModal';
import { OrderHistoryPanel } from './OrderHistoryPanel';
import { RidersPanel } from './RidersPanel';
import { CashHandoversPanel } from './CashHandoversPanel';

const tk = (n: number | string) => `৳${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const timeAgo = (d: string) => {
  const m = Math.floor((Date.now() - new Date(d).getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
};
const when = (d: string) => new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export const STATUS: Record<OnlineOrderStatus, { label: string; chip: string; dot: string; icon: React.ElementType }> = {
  pending: { label: 'New order', chip: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500', icon: Clock },
  priced: { label: 'Price sent', chip: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500', icon: Tag },
  confirmed: { label: 'Confirmed', chip: 'bg-sky-50 text-sky-700 border-sky-200', dot: 'bg-sky-500', icon: ClipboardCheck },
  packed: { label: 'Packed', chip: 'bg-violet-50 text-violet-700 border-violet-200', dot: 'bg-violet-500', icon: Package },
  out_for_delivery: { label: 'Out for delivery', chip: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500', icon: Bike },
  ready_for_pickup: { label: 'Ready for pickup', chip: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500', icon: Store },
  completed: { label: 'Delivered', chip: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500', icon: CheckCircle2 },
  cancelled: { label: 'Cancelled', chip: 'bg-slate-100 text-slate-500 border-slate-200', dot: 'bg-slate-400', icon: XCircle },
};

const ACTION_LABEL: Partial<Record<OnlineOrderStatus, string>> = {
  confirmed: 'Confirm order',
  packed: 'Mark packed',
  out_for_delivery: 'Send out for delivery',
  ready_for_pickup: 'Ready for pickup',
  completed: 'Mark delivered',
};

const TABS: { id: string; label: string }[] = [
  { id: 'pending', label: 'রিভিউ বাকি' },
  { id: 'priced', label: 'দাম পাঠানো' },
  { id: 'active', label: 'All open' },
  { id: 'confirmed', label: 'কনফার্ম' },
  { id: 'packed', label: 'Packed' },
  { id: 'out_for_delivery', label: 'On the way' },
  { id: 'ready_for_pickup', label: 'Pickup' },
  { id: 'completed', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'all', label: 'All' },
];

const StatusChip: React.FC<{ status: OnlineOrderStatus }> = ({ status }) => {
  const s = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10.5px] font-bold ${s.chip}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
};

export const OnlineOrdersPage: React.FC = () => {
  const { user, pharmacy } = useAppSelector((s) => s.auth);
  const canSettings = user?.role === 'owner' || user?.role === 'manager';
  const [view, setView] = useState<'orders' | 'history' | 'riders' | 'cash'>('orders');
  const [tab, setTab] = useState('pending');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const { data, isLoading, isFetching, refetch } = useGetOnlineOrdersQuery({ status: tab, search: q || undefined }, { pollingInterval: 20000 });
  const { data: cashData } = useGetCashHandoversQuery({ status: 'pending' }, { skip: !canSettings, pollingInterval: 30000 });
  const pendingHandovers = cashData?.pendingCount || 0;
  const orders = data?.data || [];
  const counts = data?.counts || {};
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    if (!selectedId && orders.length) setSelectedId(orders[0].id);
    if (selectedId && orders.length && !orders.some((o) => o.id === selectedId)) setSelectedId(orders[0].id);
  }, [orders, selectedId]);
  const [showSettings, setShowSettings] = useState(false);
  // opened from the new-order alert: /online-orders?order=<id>
  const [params, setParams] = useSearchParams();
  const wanted = params.get('order');
  useEffect(() => {
    if (!wanted) return;
    setView('orders');
    setTab('all');
    setSearch('');
    setSelectedId(wanted);
    params.delete('order');
    setParams(params, { replace: true });
  }, [wanted]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="max-w-7xl mx-auto space-y-4 pb-16 text-dark">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shadow-emerald-600/30">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight">Online Orders</h1>
            <p className="text-xs text-slate-500">Orders from the {pharmacy?.name || 'pharmacy'} customer app · the customer gets a notification at every step</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-emerald-700 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} /> Refresh
          </button>
          {canSettings && (
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                showSettings ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white border-slate-200 text-slate-600 hover:text-emerald-700'
              }`}
            >
              <Settings2 className="h-4 w-4" /> Order settings
            </button>
          )}
        </div>
      </div>

      {/* Section switcher */}
      <div className="flex flex-wrap gap-1.5 bg-white rounded-2xl border border-slate-100 p-1.5 w-fit">
        {(
          [
            { id: 'orders', label: 'Orders', icon: ShoppingBag, show: true },
            { id: 'history', label: 'History & Profit', icon: History, show: true },
            { id: 'riders', label: 'Riders', icon: Bike, show: canSettings },
            { id: 'cash', label: 'Cash Handovers', icon: Banknote, show: canSettings, badge: pendingHandovers },
          ] as const
        )
          .filter((v) => v.show)
          .map((v) => {
            const active = view === v.id;
            const Icon = v.icon;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setView(v.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-bold transition cursor-pointer ${
                  active ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {v.label}
                {'badge' in v && v.badge ? (
                  <span className={`min-w-5 h-5 px-1.5 rounded-full text-[10px] flex items-center justify-center ${active ? 'bg-white/25 text-white' : 'bg-rose-500 text-white'}`}>
                    {v.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
      </div>

      {!pharmacy?.isMainBranch && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          Online orders go to the main branch. This pharmacy is not the main branch, so new orders will not arrive here.
        </div>
      )}

      {showSettings && canSettings && <SettingsCard />}
      {showSettings && canSettings && <ConfirmedByCard />}

      {view === 'history' ? (
        <OrderHistoryPanel
          onOpenOrder={(id) => {
            setView('orders');
            setTab('all');
            setSelectedId(id);
          }}
        />
      ) : view === 'riders' && canSettings ? (
        <RidersPanel />
      ) : view === 'cash' && canSettings ? (
        <CashHandoversPanel />
      ) : (
        <>
          <TodayStrip />

          {/* Tabs + search */}
          <div className="bg-white rounded-3xl border border-slate-100 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex gap-1 overflow-x-auto no-scrollbar">
              {TABS.map((t) => {
                const n = counts[t.id] || 0;
                const on = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTab(t.id);
                      setSelectedId(null);
                    }}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3 h-9 rounded-xl text-xs font-bold transition cursor-pointer ${
                      on ? 'bg-emerald-600 text-white' : 'text-slate-500 hover:bg-slate-50 hover:text-dark'
                    }`}
                  >
                    {t.label}
                    {n > 0 && (
                      <span
                        className={`min-w-5 h-5 px-1.5 rounded-full text-[10px] flex items-center justify-center ${
                          on ? 'bg-white/20 text-white' : t.id === 'pending' ? 'bg-rose-500 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {n}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="relative lg:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Order no, name or phone…"
                className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,380px)_1fr] gap-4 items-start">
            {/* List */}
            <div className="space-y-2.5">
              {isLoading ? (
                <div className="h-40 flex items-center justify-center text-slate-400">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : orders.length === 0 ? (
                <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-10 text-center">
                  <ShoppingBag className="h-8 w-8 text-slate-300 mx-auto" />
                  <div className="text-sm font-bold mt-2">No orders here</div>
                  <div className="text-xs text-slate-500 mt-1">{tab === 'pending' ? 'New orders from the app will show here.' : 'Try another tab.'}</div>
                </div>
              ) : (
                orders.map((o) => <OrderCard key={o.id} order={o} active={o.id === selectedId} onClick={() => setSelectedId(o.id)} />)
              )}
            </div>

            {/* Detail */}
            <div className="lg:sticky lg:top-0">
              {selectedId ? (
                <OrderDetail id={selectedId} />
              ) : (
                <div className="bg-white rounded-3xl border border-slate-100 p-10 text-center text-xs text-slate-400">Choose an order to see it.</div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

/** today's numbers: delivered, money, cash still with the delivery person */
const TodayStrip: React.FC = () => {
  const { data: s } = useGetOnlineOrderSummaryQuery(undefined, { pollingInterval: 30000 });
  if (!s?.today) return null;
  const items = [
    { label: 'Delivered today', value: String(s.today.delivered), sub: `${tk(s.today.amount)} in sales`, tone: 'text-emerald-700', icon: CheckCircle2 },
    { label: 'Delivery charges today', value: tk(s.today.deliveryCharges), sub: 'included in the sales', tone: 'text-sky-700', icon: Bike },
    { label: 'Cash on the way', value: tk(s.onTheWay?.cashToCollect || 0), sub: `${s.onTheWay?.orders || 0} order(s) out for delivery`, tone: 'text-amber-700', icon: Bike },
    { label: 'Waiting for pickup', value: tk(s.readyForPickup?.cashToCollect || 0), sub: `${s.readyForPickup?.orders || 0} order(s) at the counter`, tone: 'text-violet-700', icon: Store },
  ];
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {items.map((it) => (
        <div key={it.label} className="bg-white rounded-3xl border border-slate-100 p-3.5 flex items-center gap-3">
          <span className="h-9 w-9 rounded-2xl bg-slate-50 flex items-center justify-center shrink-0">
            <it.icon className={`h-4 w-4 ${it.tone}`} />
          </span>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400 truncate">{it.label}</div>
            <div className={`text-base font-black font-mono ${it.tone}`}>{it.value}</div>
            <div className="text-[10.5px] text-slate-500 truncate">{it.sub}</div>
          </div>
        </div>
      ))}
    </div>
  );
};

const OrderCard: React.FC<{ order: OnlineOrder; active: boolean; onClick: () => void }> = ({ order: o, active, onClick }) => {
  const items = Array.isArray(o.items) ? o.items : [];
  const isRequest = o.orderType === 'request';
  const open = o.status === 'pending' || o.status === 'priced';
  const left = isRequest && open ? timeLeft(o.expiresAt) : null;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left bg-white rounded-3xl border p-4 transition cursor-pointer ${
        active ? 'border-emerald-400 ring-2 ring-emerald-100' : 'border-slate-100 hover:border-slate-200'
      } ${o.status === 'pending' ? 'shadow-[0_0_0_1px_rgba(244,63,94,0.15)]' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono text-[11px] text-slate-400">#{o.orderNo}</div>
          <div className="font-bold text-sm truncate">{o.customerName}</div>
        </div>
        <StatusChip status={o.status} />
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
        <span className="flex items-center gap-2">
          {isRequest ? (
            <span>
              {o.prescriptionCount ? `${o.prescriptionCount} photo${o.prescriptionCount === 1 ? '' : 's'}` : ''}
              {o.prescriptionCount && o.requestedCount ? ' · ' : ''}
              {o.requestedCount ? `${o.requestedCount} asked` : ''}
            </span>
          ) : (
            <span>{items.length} item{items.length === 1 ? '' : 's'}</span>
          )}
          <span className="inline-flex items-center gap-1">
            {o.fulfillment === 'pickup' ? <Store className="h-3 w-3" /> : <Bike className="h-3 w-3" />}
            {o.fulfillment === 'pickup' ? 'Pickup' : 'Delivery'}
          </span>
          {(o.prescriptionUrl || (isRequest && (o.prescriptionCount || 0) > 0)) && (
            <span className="inline-flex items-center gap-1 text-violet-600">
              <FileImage className="h-3 w-3" /> Rx
            </span>
          )}
        </span>
        {isRequest && o.status === 'pending' ? (
          <span className="text-[11px] font-bold text-rose-600">দাম বাকি</span>
        ) : (
          <span className="font-mono font-black text-dark text-sm">{tk(o.total)}</span>
        )}
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-slate-400">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {timeAgo(o.createdAt)}
          {open && o.reviewing && (
            <span className="inline-flex items-center gap-1 px-1.5 rounded-md bg-amber-50 text-amber-800 font-bold">
              <Eye className="h-3 w-3" /> {o.reviewing.name} দেখছেন
            </span>
          )}
          {left && (
            <span className={`inline-flex items-center gap-1 font-bold ${/min|time/.test(left) ? 'text-rose-600' : 'text-slate-500'}`}>
              <Clock className="h-3 w-3" /> {left}
            </span>
          )}
          {isRequest && (o.callAttempts || 0) > 0 && (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <PhoneCall className="h-3 w-3" /> {o.callAttempts}
            </span>
          )}
        </span>
        <ChevronRight className="h-3.5 w-3.5" />
      </div>
    </button>
  );
};

const OrderDetail: React.FC<{ id: string }> = ({ id }) => {
  const { data: o, isLoading, isFetching } = useGetOnlineOrderQuery(id, { pollingInterval: 20000 });
  const [update, { isLoading: saving }] = useUpdateOnlineOrderStatusMutation();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    setMsg(null);
    setCancelOpen(false);
    setReason('');
  }, [id]);

  const isRequest = o?.orderType === 'request';
  const reviewing = isRequest && (o?.status === 'pending' || o?.status === 'priced');
  // a prescription order is priced and agreed through the review panel; only later steps use these buttons
  const next = useMemo(() => (reviewing ? [] : (o?.nextStatuses || []).filter((s) => s !== 'cancelled' && s !== 'pending' && s !== 'priced')), [o, reviewing]);
  const canCancel = (o?.nextStatuses || []).includes('cancelled');

  const go = async (status: OnlineOrderStatus, why?: string) => {
    setMsg(null);
    try {
      const res = await update({ id, status, reason: why }).unwrap();
      setMsg({ ok: true, text: res.message });
      setCancelOpen(false);
      setReason('');
    } catch (e: any) {
      setMsg({ ok: false, text: e?.data?.message || 'Could not update the order.' });
    }
  };

  if (isLoading || !o) {
    return (
      <div className="bg-white rounded-3xl border border-slate-100 h-64 flex items-center justify-center text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  const items = Array.isArray(o.items) ? o.items : [];
  const steps: OnlineOrderStatus[] = [
    'pending',
    ...(isRequest ? (['priced'] as OnlineOrderStatus[]) : []),
    'confirmed', 'packed', o.fulfillment === 'pickup' ? 'ready_for_pickup' : 'out_for_delivery', 'completed'];
  const reached = new Set((o.timeline || []).map((t) => t.status));
  const isImage = o.prescriptionUrl && !/\.pdf($|\?)/i.test(o.prescriptionUrl);

  return (
    <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
      {/* head */}
      <div className="p-5 border-b border-slate-100 bg-gradient-to-r from-emerald-50/60 via-white to-white">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="font-mono text-xs text-slate-400 flex items-center gap-2">
              #{o.orderNo} {isFetching && <Loader2 className="h-3 w-3 animate-spin" />}
            </div>
            <div className="text-lg font-black">{o.customerName}</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 mt-0.5">
              <a href={`tel:${o.phone}`} className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline">
                <Phone className="h-3 w-3" /> {o.phone}
              </a>
              {o.member?.memberCode && <span className="font-mono">Member {o.member.memberCode}</span>}
              <span>Ordered {when(o.createdAt)}</span>
            </div>
          </div>
          <StatusChip status={o.status} />
        </div>

        {/* progress */}
        {o.status !== 'cancelled' && (
          <div className="mt-4 flex items-center">
            {steps.map((s, i) => {
              const done = reached.has(s) || o.status === s;
              const Icon = STATUS[s].icon;
              return (
                <React.Fragment key={s}>
                  <div className="flex flex-col items-center gap-1 w-16 shrink-0">
                    <span className={`h-8 w-8 rounded-full flex items-center justify-center ${done ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-400'}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className={`text-[9.5px] font-bold text-center leading-tight ${done ? 'text-emerald-700' : 'text-slate-400'}`}>
                      {STATUS[s].label}
                    </span>
                  </div>
                  {i < steps.length - 1 && <div className={`flex-1 h-0.5 -mt-4 ${reached.has(steps[i + 1]) ? 'bg-emerald-500' : 'bg-slate-200'}`} />}
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      <div className="p-5 grid md:grid-cols-2 gap-4">
        {/* where */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs space-y-1.5">
          <div className="font-bold flex items-center gap-1.5">
            {o.fulfillment === 'pickup' ? <Store className="h-4 w-4 text-emerald-600" /> : <MapPin className="h-4 w-4 text-emerald-600" />}
            {o.fulfillment === 'pickup' ? 'Customer will pick up at the counter' : 'Home delivery'}
          </div>
          {o.deliveryAddress && <div className="text-slate-600">{o.deliveryAddress}</div>}
          {o.fulfillment !== 'pickup' && (o.distanceKm || o.deliveryLat) && (
            <div className="flex items-center gap-2 flex-wrap">
              {o.distanceKm && (
                <span className="px-2 py-0.5 rounded-lg bg-sky-50 text-sky-700 font-bold">
                  {Number(o.distanceKm).toFixed(1)} km · delivery {tk(o.deliveryCharge)}
                </span>
              )}
              {o.deliveryLat && o.deliveryLng && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${o.deliveryLat},${o.deliveryLng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sky-700 font-bold hover:underline"
                >
                  Open in map <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}
          {o.confirmedByName && (
            <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
              <UserCheck className="h-3.5 w-3.5" /> Confirmed by {o.confirmedByName}
              {o.confirmedAt ? <span className="text-slate-400 font-normal">· {when(o.confirmedAt)}</span> : null}
            </div>
          )}
          {o.note && (
            <div className="text-slate-600">
              <b>Note:</b> {o.note}
            </div>
          )}
          <div className="text-slate-500">Payment: {o.paymentMethod}</div>
        </div>

        {/* prescription (old catalog orders; request orders show the gallery below) */}
        {isRequest ? (
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs space-y-1.5">
            <div className="font-bold flex items-center gap-1.5">
              <FileImage className="h-4 w-4 text-violet-600" /> Prescription order
            </div>
            <div className="text-slate-600">
              {o.prescriptionCount || 0} photo(s) · {(o.requestedItems || []).length} medicine(s) typed
            </div>
            {o.pricedByName && (
              <div className="text-slate-500">
                Priced by {o.pricedByName}
                {o.pricedAt ? ` · ${when(o.pricedAt)}` : ''}
              </div>
            )}
            {o.customerApprovedVia && (
              <div className="text-emerald-700 font-semibold">
                Customer agreed {o.customerApprovedVia === 'app' ? 'in the app' : o.customerApprovedVia === 'phone' ? 'on the phone' : '(confirmed by staff)'}
                {o.customerApprovedAt ? <span className="text-slate-400 font-normal"> · {when(o.customerApprovedAt)}</span> : null}
              </div>
            )}
          </div>
        ) : (
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
          <div className="font-bold flex items-center gap-1.5 mb-2">
            <FileImage className="h-4 w-4 text-violet-600" /> Prescription
          </div>
          {o.prescriptionUrl ? (
            <a href={o.prescriptionUrl} target="_blank" rel="noreferrer" className="flex items-center gap-3 group">
              {isImage ? (
                <img src={o.prescriptionUrl} alt="Prescription" className="h-16 w-16 rounded-xl object-cover border border-slate-200" />
              ) : (
                <span className="h-16 w-16 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[10px] font-bold">PDF</span>
              )}
              <span className="text-violet-700 font-semibold group-hover:underline inline-flex items-center gap-1">
                Open full size <ExternalLink className="h-3 w-3" />
              </span>
            </a>
          ) : (
            <div className="text-slate-400">No prescription attached.</div>
          )}
        </div>
        )}
      </div>

      {reviewing && (
        <div className="px-5 pb-4">
          <RequestReview order={o} />
        </div>
      )}
      {o.fulfillment === 'delivery' && ['confirmed', 'packed', 'out_for_delivery', 'completed'].includes(o.status) && (
        <div className="px-5 pb-4">
          <RiderAssignCard order={o} />
        </div>
      )}
      {o.status === 'completed' && (o.completedByName || o.profit !== null && o.profit !== undefined) && (
        <div className="px-5 pb-4">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <span className="text-slate-500">Completed by: </span>
              <b className="text-dark inline-flex items-center gap-1">
                {o.completedByName || '—'}
                {o.deliveredWithOtp && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full">
                    <ShieldCheck className="h-3 w-3" /> OTP verified
                  </span>
                )}
              </b>
              {o.completedByType && <span className="text-slate-400"> ({o.completedByType === 'rider' ? 'Rider' : o.completedByType === 'admin' ? 'Admin' : 'Staff'})</span>}
            </div>
            {o.profit !== null && o.profit !== undefined && (
              <div className="flex items-center gap-3 font-mono">
                <span className="text-slate-500">Cost: {tk(o.costTotal || 0)}</span>
                <span className={`font-black ${Number(o.profit) >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {Number(o.profit) >= 0 ? 'Profit ' : 'Loss '}
                  {tk(Math.abs(Number(o.profit)))}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
      {isRequest && !reviewing && (
        <div className="px-5 pb-4 space-y-4">
          <RequestSource order={o} />
          <BillView order={o} />
        </div>
      )}

      {/* items (old catalog orders) */}
      {!isRequest && (
      <div className="px-5">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-[10.5px] uppercase tracking-wide text-slate-400 border-b border-slate-100">
              <th className="text-left py-2 font-bold">Medicine</th>
              <th className="text-right py-2 font-bold">Qty</th>
              <th className="text-right py-2 font-bold">Rate</th>
              <th className="text-right py-2 font-bold">Total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={`${it.medicineId}-${i}`} className="border-b border-slate-50">
                <td className="py-2">
                  <div className="font-semibold">{it.name}</div>
                  <div className="text-[10.5px] text-slate-400">{it.generic}</div>
                </td>
                <td className="py-2 text-right font-mono">
                  {it.quantity} {it.unitType === 'strip' ? 'strip' : 'pc'}
                </td>
                <td className="py-2 text-right font-mono">{tk(it.unitPrice)}</td>
                <td className="py-2 text-right font-mono font-bold">{tk(it.totalPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="py-3 space-y-1 text-xs">
          <div className="flex justify-between text-slate-500">
            <span>Medicines</span>
            <span className="font-mono">{tk(o.subtotal)}</span>
          </div>
          {Number(o.memberDiscount) > 0 && (
            <div className="flex justify-between text-amber-700 font-semibold">
              <span>Member discount</span>
              <span className="font-mono">−{tk(o.memberDiscount || 0)}</span>
            </div>
          )}
          {Number(o.pointsDiscount) > 0 && (
            <div className="flex justify-between text-amber-700 font-semibold">
              <span>Points used ({o.pointsUsed})</span>
              <span className="font-mono">−{tk(o.pointsDiscount || 0)}</span>
            </div>
          )}
          {Number(o.deliveryCharge) > 0 && (
            <div className="flex justify-between text-slate-500">
              <span>Delivery charge</span>
              <span className="font-mono">{tk(o.deliveryCharge)}</span>
            </div>
          )}
          <div className="flex justify-between items-center pt-1 border-t border-slate-100">
            <span className="font-bold">Collect from customer</span>
            <span className="font-mono font-black text-lg text-emerald-700">{tk(o.total)}</span>
          </div>
        </div>
      </div>
      )}

      {/* actions */}
      <div className="px-5 pb-5 space-y-3">
        {msg && (
          <div className={`p-2.5 rounded-2xl text-[11px] font-semibold ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{msg.text}</div>
        )}
        {o.status === 'completed' && o.invoiceId && (
          <Link
            to={`/invoices/${o.invoiceId}`}
            className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50 border border-emerald-100 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
          >
            <span>Sale invoice {o.invoiceNo} (stock was updated)</span>
            <ChevronRight className="h-4 w-4" />
          </Link>
        )}
        {o.status === 'cancelled' && o.cancelReason && (
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-slate-600">
            <b>Cancelled:</b> {o.cancelReason}
          </div>
        )}
        {(next.length > 0 || canCancel) && (
          <div className="flex flex-wrap gap-2">
            {next.map((s) => (
              <button
                key={s}
                type="button"
                disabled={saving}
                onClick={() => go(s)}
                className="flex-1 min-w-40 h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/25 cursor-pointer disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : React.createElement(STATUS[s].icon, { className: 'h-4 w-4' })}
                {ACTION_LABEL[s] || STATUS[s].label}
              </button>
            ))}
            {canCancel && (
              <button
                type="button"
                onClick={() => setCancelOpen(true)}
                className="h-11 px-4 rounded-2xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-sm font-bold cursor-pointer"
              >
                Cancel order
              </button>
            )}
          </div>
        )}
        {o.stockHeld && o.status !== 'completed' && o.status !== 'cancelled' && (
          <p className="text-[10.5px] text-slate-500 flex items-center gap-1.5">
            <Package className="h-3.5 w-3.5 text-violet-500" /> These medicines are kept aside (taken out of stock). Cancelling puts them back.
          </p>
        )}
        {next.includes('confirmed') && (
          <p className="text-[10.5px] text-slate-500">"Confirm order" keeps these medicines aside, so the counter can't sell them.</p>
        )}
        {next.includes('completed') && (
          <p className="text-[10.5px] text-slate-500">
            "Mark delivered" adds a sale of {tk(o.total)} to the sales history
            {Number(o.deliveryCharge) > 0 ? ` (medicines ${tk(Number(o.total) - Number(o.deliveryCharge))} + delivery ${tk(o.deliveryCharge)})` : ''}.
          </p>
        )}

        {/* timeline */}
        <div className="pt-2">
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400 mb-2">History</div>
          <ol className="space-y-2">
            {[...(o.timeline || [])].reverse().map((t, i) => (
              <li key={i} className="flex gap-2.5 text-xs">
                <span className={`mt-1 h-2 w-2 rounded-full shrink-0 ${STATUS[t.status]?.dot || 'bg-slate-300'}`} />
                <span className="flex-1">
                  <b>{STATUS[t.status]?.label || t.status}</b>
                  <span className="text-slate-500"> · {t.by || (t.byType === 'customer' ? 'Customer' : 'Pharmacy')}</span>
                  {t.note && <span className="text-slate-500"> — {t.note}</span>}
                </span>
                <span className="text-slate-400 text-[10.5px] whitespace-nowrap">{when(t.at)}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {cancelOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => !saving && setCancelOpen(false)} />
          <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6">
            <button type="button" onClick={() => setCancelOpen(false)} className="absolute right-4 top-4 h-8 w-8 rounded-full text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer">
              <X className="h-4 w-4" />
            </button>
            <h3 className="text-base font-black">Cancel order #{o.orderNo}?</h3>
            <p className="text-xs text-slate-500 mt-1">The customer gets a notification with this reason.</p>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={300}
              rows={3}
              placeholder="e.g. This medicine is out of stock"
              className="mt-3 w-full rounded-2xl border border-slate-200 p-3 text-xs focus:outline-none focus:ring-1 focus:ring-rose-400"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {['Out of stock', 'Customer not reachable', 'Prescription needed', 'Address too far'].map((r) => (
                <button key={r} type="button" onClick={() => setReason(r)} className="px-2 py-1 rounded-lg bg-slate-100 text-[10.5px] font-semibold text-slate-600 hover:bg-slate-200 cursor-pointer">
                  {r}
                </button>
              ))}
            </div>
            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setCancelOpen(false)} className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer">
                Keep order
              </button>
              <button
                type="button"
                disabled={saving || !reason.trim()}
                onClick={() => go('cancelled', reason.trim())}
                className="flex-1 h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Yes, cancel order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/** assign/change delivery rider for confirmed/packed delivery orders; show rider info afterwards */
const RiderAssignCard: React.FC<{ order: OnlineOrder }> = ({ order: o }) => {
  const assignable = o.status === 'confirmed' || o.status === 'packed';
  const { data: riders = [] } = useGetRidersQuery({ active: true }, { skip: !assignable });
  const [assign, { isLoading }] = useAssignOrderRiderMutation();
  const [selected, setSelected] = useState(o.riderId || '');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setSelected(o.riderId || '');
    setMsg(null);
  }, [o.id, o.riderId]);

  const save = async () => {
    setMsg(null);
    try {
      const res = await assign({ id: o.id, riderId: selected || null }).unwrap();
      setMsg({ ok: true, text: res.message });
    } catch (e: any) {
      setMsg({ ok: false, text: e?.data?.message || 'Could not assign rider.' });
    }
  };

  return (
    <div className="p-3.5 rounded-2xl bg-sky-50/60 border border-sky-100 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-black text-sky-900 flex items-center gap-1.5">
          <Bike className="h-4 w-4 text-sky-600" /> Delivery Rider
        </div>
        {o.hasDeliveryOtp && o.status !== 'completed' && (
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${o.otpLocked ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-white text-emerald-700 border-emerald-200'}`}>
            {o.otpLocked ? 'OTP locked (5 wrong tries)' : '6-digit code active on customer app'}
          </span>
        )}
      </div>

      {assignable ? (
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="flex-1 min-w-44 h-9 px-3 rounded-xl border border-sky-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-sky-500"
            aria-label="Choose delivery rider"
          >
            <option value="">No rider yet (open for riders to pick)</option>
            {riders.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} · {r.phone} {r.activeOrders ? `(${r.activeOrders} active)` : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={isLoading || selected === (o.riderId || '')}
            onClick={save}
            className="h-9 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {isLoading ? 'Saving…' : selected ? 'Assign rider' : 'Remove rider'}
          </button>
        </div>
      ) : o.riderName ? (
        <div className="text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
          <span>
            <b>{o.riderName}</b>
            {o.riderPhone && (
              <a href={`tel:${o.riderPhone}`} className="ml-2 text-sky-700 font-mono hover:underline">
                {o.riderPhone}
              </a>
            )}
          </span>
          {o.cashStatus && (
            <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 text-[10px] font-bold capitalize">
              Cash: {o.cashStatus.replace('_', ' ')}
            </span>
          )}
        </div>
      ) : (
        <div className="text-xs text-slate-500">No rider assigned.</div>
      )}
      {msg && <div className={`text-[11px] font-semibold ${msg.ok ? 'text-emerald-700' : 'text-rose-600'}`}>{msg.text}</div>}
    </div>
  );
};

const SettingsCard: React.FC = () => {
  const { data: s, isLoading } = useGetOnlineOrderSettingsQuery();
  const [save, { isLoading: saving }] = useUpdateOnlineOrderSettingsMutation();
  const [form, setForm] = useState({ onlineOrdersEnabled: true, deliveryEnabled: true, pickupEnabled: true });
  const [msg, setMsg] = useState<string | null>(null);
  const [deliveryModalOpen, setDeliveryModalOpen] = useState(false);
  useEffect(() => {
    if (s)
      setForm({
        onlineOrdersEnabled: s.onlineOrdersEnabled,
        deliveryEnabled: s.deliveryEnabled,
        pickupEnabled: s.pickupEnabled,
      });
  }, [s]);
  const toggle = (k: 'onlineOrdersEnabled' | 'deliveryEnabled' | 'pickupEnabled', label: string, hint: string) => (
    <label className="flex items-start gap-3 p-3 rounded-2xl border border-slate-100 bg-slate-50/60 cursor-pointer">
      <input type="checkbox" checked={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.checked }))} className="mt-0.5 h-4 w-4 accent-emerald-600" />
      <span>
        <span className="block text-xs font-bold">{label}</span>
        <span className="block text-[10.5px] text-slate-500">{hint}</span>
      </span>
    </label>
  );
  const dp = s?.deliveryPricing;
  const isPerKm = dp?.mode === 'per_km';
  const chargeLabel = isPerKm
    ? dp.baseCharge > 0 || dp.baseKm > 0
      ? `${tk(dp.baseCharge)} + ${tk(dp.perKmRate)}/km`
      : `${tk(dp.perKmRate)}/km`
    : tk(s?.deliveryCharge || 0);
  const chargeSub = isPerKm
    ? [
        dp.baseKm > 0 ? `after ${dp.baseKm} km` : 'per km',
        dp.minCharge > 0 ? `min ${tk(dp.minCharge)}` : null,
        dp.maxKm ? `up to ${dp.maxKm} km` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Flat charge · tap to set per km';
  if (isLoading) return null;
  return (
    <div className="bg-white rounded-3xl border border-emerald-100 p-4 space-y-3">
      <div className="text-sm font-black flex items-center gap-2">
        <Settings2 className="h-4 w-4 text-emerald-600" /> Online order settings
      </div>
      <div className="grid md:grid-cols-4 gap-3">
        {toggle('onlineOrdersEnabled', 'Take online orders', 'Off = the app shows "closed"')}
        {toggle('deliveryEnabled', 'Home delivery', 'Customer gives an address')}
        {toggle('pickupEnabled', 'Pickup at counter', 'Customer collects it')}
        <button
          type="button"
          onClick={() => setDeliveryModalOpen(true)}
          className="text-left p-3 rounded-2xl border border-slate-100 bg-slate-50/60 hover:border-emerald-300 hover:bg-emerald-50/40 transition cursor-pointer group"
        >
          <span className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold">Delivery charge</span>
            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-700 group-hover:underline">
              <Pencil className="h-3 w-3" /> Edit
            </span>
          </span>
          <span className="block mt-1 text-sm font-mono text-dark">{chargeLabel}</span>
          <span className="block text-[10.5px] text-slate-500">{chargeSub}</span>
        </button>
      </div>
      <div className="flex items-center justify-end gap-3">
        {msg && <span className="text-xs text-emerald-700 font-semibold">{msg}</span>}
        <button
          type="button"
          disabled={saving}
          onClick={async () => {
            setMsg(null);
            try {
              const r = await save(form).unwrap();
              setMsg(r.message);
            } catch (e: any) {
              setMsg(e?.data?.message || 'Could not save.');
            }
          }}
          className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save settings'}
        </button>
      </div>
      <DeliverySettingsModal isOpen={deliveryModalOpen} onClose={() => setDeliveryModalOpen(false)} />
    </div>
  );
};

/** owner / manager: who confirmed app orders in the last 7 days */
const ConfirmedByCard: React.FC = () => {
  const from = new Date(Date.now() + 6 * 3600 * 1000 - 6 * 86400000).toISOString().slice(0, 10);
  const { data, isLoading } = useGetConfirmHistoryQuery({ from });
  if (isLoading) return null;
  const staff = data?.byStaff || [];
  const recent = (data?.data || []).slice(0, 8);
  return (
    <div className="bg-white rounded-3xl border border-emerald-100 p-4 space-y-3">
      <div className="text-sm font-black flex items-center gap-2">
        <UserCheck className="h-4 w-4 text-emerald-600" /> Who confirmed orders · last 7 days
      </div>
      {staff.length === 0 ? (
        <div className="text-xs text-slate-500">No orders confirmed in the last 7 days.</div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {staff.map((p) => (
              <div key={p.actorId || p.actorName || 'x'} className="px-3 py-2 rounded-2xl bg-emerald-50 border border-emerald-100">
                <div className="text-xs font-black">{p.actorName || 'Unknown'}</div>
                <div className="text-[10.5px] text-slate-500">
                  {p.count} order{p.count === 1 ? '' : 's'}
                  {p.avgMinutes !== null ? ` · avg ${p.avgMinutes} min after ordering` : ''}
                </div>
              </div>
            ))}
          </div>
          <ol className="divide-y divide-slate-100 text-xs">
            {recent.map((r) => (
              <li key={r.id} className="py-1.5 flex justify-between gap-3">
                <span>
                  <b className="font-mono">#{r.orderNo}</b> {r.customerName ? `· ${r.customerName}` : ''} — <b>{r.actorName}</b>
                </span>
                <span className="text-slate-400 whitespace-nowrap">
                  {when(r.createdAt)}
                  {r.minutesSinceOrder !== null ? ` · ${r.minutesSinceOrder} min` : ''}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
};
