import React, { useEffect, useState } from 'react';
import { Bike, CheckCircle2, KeyRound, Loader2, Lock, Phone, Wallet } from 'lucide-react';
import { useAssignOrderRiderMutation, useGetRidersQuery, type OnlineOrder } from '../../store/api/onlineOrderApi';

const tk = (n: number | string) => `৳${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const when = (d?: string | null) => (d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

/** riders may be chosen (or changed) while the order is confirmed or packed */
const ASSIGNABLE = ['confirmed', 'packed'];

const CASH_LABEL: Record<string, { text: string; cls: string }> = {
  with_rider: { text: 'Cash is with the rider', cls: 'bg-amber-50 text-amber-800 border-amber-100' },
  submitted: { text: 'Rider handed the cash over, waiting for approval', cls: 'bg-sky-50 text-sky-800 border-sky-100' },
  received: { text: 'Cash received by the pharmacy', cls: 'bg-emerald-50 text-emerald-800 border-emerald-100' },
};

/** delivery rider for one order: choose one, see where they are in the job, and whether the cash came back */
export const RiderBox: React.FC<{ order: OnlineOrder }> = ({ order: o }) => {
  const canAssign = ASSIGNABLE.includes(o.status);
  const { data: riders = [], isLoading } = useGetRidersQuery({ active: true }, { skip: !canAssign });
  const [assign, { isLoading: saving }] = useAssignOrderRiderMutation();
  const [pick, setPick] = useState<string>(o.riderId || '');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    setPick(o.riderId || '');
    setMsg(null);
  }, [o.id, o.riderId]);

  const save = async (riderId: string | null) => {
    setMsg(null);
    try {
      const res = await assign({ id: o.id, riderId }).unwrap();
      setMsg({ ok: true, text: res.message });
    } catch (e: any) {
      setMsg({ ok: false, text: e?.data?.message || 'Could not change the rider.' });
    }
  };

  const cash = o.cashStatus ? CASH_LABEL[o.cashStatus] : null;

  return (
    <div className="p-3.5 rounded-2xl border border-slate-100 bg-white text-xs space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="font-bold flex items-center gap-1.5">
          <Bike className="h-4 w-4 text-sky-600" /> Delivery rider
        </div>
        {o.hasDeliveryOtp && o.status !== 'completed' && o.status !== 'cancelled' && (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] font-bold ${
              o.otpLocked ? 'bg-rose-50 text-rose-700' : 'bg-violet-50 text-violet-700'
            }`}
          >
            {o.otpLocked ? <Lock className="h-3 w-3" /> : <KeyRound className="h-3 w-3" />}
            {o.otpLocked ? 'Code locked (too many wrong tries)' : 'Customer has a 6-digit code'}
          </span>
        )}
      </div>

      {o.riderId ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-bold text-sm">{o.riderName}</span>
          {o.riderPhone && (
            <a href={`tel:${o.riderPhone}`} className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline">
              <Phone className="h-3 w-3" /> {o.riderPhone}
            </a>
          )}
          {o.riderAssignedByName && <span className="text-slate-500">Chosen by {o.riderAssignedByName}</span>}
        </div>
      ) : (
        <div className="text-slate-500">
          No rider yet.{canAssign ? ' Choose one, or any active rider can take it from the "available" list in the app.' : ''}
        </div>
      )}

      {o.riderId && (
        <div className="flex flex-wrap gap-1.5">
          {[
            { on: !!o.riderAssignedAt, label: 'Given', at: o.riderAssignedAt },
            { on: !!o.riderAcceptedAt, label: 'Accepted', at: o.riderAcceptedAt },
            { on: !!o.pickedUpAt, label: 'Picked up', at: o.pickedUpAt },
            { on: o.status === 'completed', label: 'Delivered', at: o.deliveredAt },
          ].map((s) => (
            <span
              key={s.label}
              title={when(s.at)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-bold ${
                s.on ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-400'
              }`}
            >
              {s.on && <CheckCircle2 className="h-3 w-3" />} {s.label}
              {s.on && s.at ? <span className="font-normal opacity-70">{when(s.at)}</span> : null}
            </span>
          ))}
        </div>
      )}

      {canAssign && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <select
            value={pick}
            onChange={(e) => setPick(e.target.value)}
            disabled={isLoading || saving}
            className="h-9 min-w-48 px-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            <option value="">{isLoading ? 'Loading riders…' : riders.length ? 'Choose a rider' : 'No active riders'}</option>
            {riders.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} · {r.phone}
                {r.activeOrders ? ` · ${r.activeOrders} on hand` : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={saving || !pick || pick === o.riderId}
            onClick={() => save(pick)}
            className="h-9 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {o.riderId ? 'Change rider' : 'Give to rider'}
          </button>
          {o.riderId && (
            <button
              type="button"
              disabled={saving}
              onClick={() => save(null)}
              className="h-9 px-3 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              Take back
            </button>
          )}
        </div>
      )}

      {cash && (
        <div className={`flex items-center gap-1.5 p-2 rounded-xl border font-semibold ${cash.cls}`}>
          <Wallet className="h-3.5 w-3.5" /> {cash.text}
          {o.cashAmount != null && <span className="font-mono ml-auto">{tk(o.cashAmount)}</span>}
        </div>
      )}

      {msg && <div className={`text-[11px] font-semibold ${msg.ok ? 'text-emerald-700' : 'text-rose-600'}`}>{msg.text}</div>}
    </div>
  );
};
