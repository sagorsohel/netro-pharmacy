import React, { useState } from 'react';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Loader2,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  useApproveCashHandoverMutation,
  useCollectRiderCashMutation,
  useGetCashHandoversQuery,
  useRejectCashHandoverMutation,
  type CashHandover,
} from '../../store/api/onlineOrderApi';

const tk = (n: number | null | undefined) => `৳${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
const errText = (e: unknown, fallback: string) => (e as { data?: { message?: string } })?.data?.message || fallback;

export const CashHandoversPanel: React.FC = () => {
  const [status, setStatus] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const { data, isLoading } = useGetCashHandoversQuery({ status });
  const [approve, { isLoading: approving }] = useApproveCashHandoverMutation();
  const [reject, { isLoading: rejecting }] = useRejectCashHandoverMutation();
  const [collect, { isLoading: collecting }] = useCollectRiderCashMutation();

  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [approveTarget, setApproveTarget] = useState<CashHandover | null>(null);
  const [receivedAmount, setReceivedAmount] = useState('');
  const [approveNote, setApproveNote] = useState('');
  const [rejectTarget, setRejectTarget] = useState<CashHandover | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const [collectTarget, setCollectTarget] = useState<{ riderId: string; riderName: string; withRider: number } | null>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectNote, setCollectNote] = useState('');

  const rows = data?.data || [];
  const riders = data?.riders || [];

  const doApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveTarget) return;
    setMsg(null);
    try {
      const res = await approve({
        handoverId: approveTarget.id,
        receivedAmount: receivedAmount.trim() === '' ? undefined : Number(receivedAmount),
        note: approveNote.trim() || undefined,
      }).unwrap();
      setMsg({ ok: true, text: res.message });
      setApproveTarget(null);
    } catch (err) {
      setMsg({ ok: false, text: errText(err, 'Could not approve handover.') });
    }
  };

  const doReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setMsg(null);
    try {
      const res = await reject({ handoverId: rejectTarget.id, note: rejectNote.trim() }).unwrap();
      setMsg({ ok: true, text: res.message });
      setRejectTarget(null);
    } catch (err) {
      setMsg({ ok: false, text: errText(err, 'Could not reject handover.') });
    }
  };

  const doCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    setMsg(null);
    try {
      const res = await collect({
        riderId: collectTarget.riderId,
        receivedAmount: collectAmount.trim() === '' ? undefined : Number(collectAmount),
        note: collectNote.trim() || undefined,
      }).unwrap();
      setMsg({ ok: true, text: res.message });
      setCollectTarget(null);
    } catch (err) {
      setMsg({ ok: false, text: errText(err, 'Could not collect cash.') });
    }
  };

  return (
    <div className="space-y-4">
      {msg && (
        <div className={`p-3 rounded-2xl text-xs font-semibold flex items-center gap-2 ${msg.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
          {msg.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
          {msg.text}
        </div>
      )}

      {/* riders holding cash right now */}
      {riders.length > 0 && (
        <div className="bg-white rounded-3xl border border-amber-200/70 p-4 space-y-3">
          <div className="text-sm font-black flex items-center gap-2">
            <Wallet className="h-4 w-4 text-amber-600" /> Cash currently with riders
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {riders.map((r) => (
              <div key={r.riderId} className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-100 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-black text-dark truncate">{r.riderName}</div>
                  <div className="text-[11px] text-slate-600">
                    In hand: <b className="font-mono text-amber-800">{tk(r.withRider)}</b> ({r.orders})
                  </div>
                  {r.submitted > 0 && <div className="text-[10.5px] text-sky-700 font-semibold">Waiting approval: {tk(r.submitted)}</div>}
                </div>
                {r.withRider > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCollectTarget(r);
                      setCollectAmount(String(r.withRider));
                      setCollectNote('');
                    }}
                    className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    Collect
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* handovers list */}
      <div className="bg-white rounded-3xl border border-slate-100 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-black flex items-center gap-2">
            <Banknote className="h-4 w-4 text-emerald-600" /> Cash handovers
          </div>
          <div className="flex gap-1">
            {(['pending', 'approved', 'rejected', 'all'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`h-8 px-3 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                  status === s ? 'bg-emerald-600 text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="h-32 flex items-center justify-center text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
            No {status === 'all' ? '' : status} cash handovers.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {rows.map((h) => (
              <div key={h.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black text-dark">{h.riderName}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
                        h.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : h.status === 'rejected'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {h.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {h.orderCount} order(s) · expected <b className="font-mono text-dark">{tk(h.expectedAmount)}</b>
                    {h.receivedAmount !== null && (
                      <>
                        {' '}· received <b className="font-mono text-emerald-700">{tk(h.receivedAmount)}</b>
                      </>
                    )}
                    {h.shortBy !== null && h.shortBy > 0.009 && <span className="text-rose-600 font-bold"> (short {tk(h.shortBy)})</span>}
                  </div>
                  <div className="text-[10.5px] text-slate-400">
                    Submitted {fmtDate(h.submittedAt)}
                    {h.approvedByName ? ` · ${h.status} by ${h.approvedByName} (${fmtDate(h.approvedAt)})` : ''}
                  </div>
                  {h.riderNote && <div className="text-[11px] text-slate-600">Rider note: {h.riderNote}</div>}
                  {h.adminNote && <div className="text-[11px] text-slate-600">Admin note: {h.adminNote}</div>}
                </div>

                {h.status === 'pending' && (
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setApproveTarget(h);
                        setReceivedAmount(String(h.expectedAmount));
                        setApproveNote('');
                      }}
                      className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; collect
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectTarget(h);
                        setRejectNote('');
                      }}
                      className="h-9 px-3 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* approve modal */}
      {approveTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/50" role="dialog" aria-modal="true">
          <form onSubmit={doApprove} className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6 space-y-4">
            <button type="button" onClick={() => setApproveTarget(null)} className="absolute right-4 top-4 h-8 w-8 rounded-full text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer">
              <X className="h-4 w-4" />
            </button>
            <div>
              <h3 className="text-base font-black">Approve &amp; collect cash</h3>
              <p className="text-xs text-slate-500">
                {approveTarget.riderName} · {approveTarget.orderCount} order(s) · expected {tk(approveTarget.expectedAmount)}
              </p>
            </div>
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">Amount received (৳)</span>
              <input
                required
                type="number"
                step="0.01"
                min={0}
                value={receivedAmount}
                onChange={(e) => setReceivedAmount(e.target.value)}
                className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">Note (required if short)</span>
              <input
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
                placeholder="Optional note"
                className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setApproveTarget(null)} className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={approving} className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                {approving ? 'Saving…' : 'Confirm received'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* reject modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/50" role="dialog" aria-modal="true">
          <form onSubmit={doReject} className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6 space-y-4">
            <button type="button" onClick={() => setRejectTarget(null)} className="absolute right-4 top-4 h-8 w-8 rounded-full text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer">
              <X className="h-4 w-4" />
            </button>
            <div>
              <h3 className="text-base font-black">Reject cash handover</h3>
              <p className="text-xs text-slate-500">{rejectTarget.riderName} · {tk(rejectTarget.expectedAmount)}</p>
            </div>
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">Reason (shown to rider)</span>
              <textarea
                required
                rows={3}
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                placeholder="e.g. Cash not received yet"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs focus:outline-none focus:ring-1 focus:ring-rose-500"
              />
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setRejectTarget(null)} className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={rejecting || !rejectNote.trim()} className="flex-1 h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                {rejecting ? 'Saving…' : 'Reject'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* direct collect modal */}
      {collectTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/50" role="dialog" aria-modal="true">
          <form onSubmit={doCollect} className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6 space-y-4">
            <button type="button" onClick={() => setCollectTarget(null)} className="absolute right-4 top-4 h-8 w-8 rounded-full text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer">
              <X className="h-4 w-4" />
            </button>
            <div>
              <h3 className="text-base font-black">Collect cash from rider</h3>
              <p className="text-xs text-slate-500">
                {collectTarget.riderName} · expected {tk(collectTarget.withRider)}
              </p>
            </div>
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">Amount received (৳)</span>
              <input
                required
                type="number"
                step="0.01"
                min={0}
                value={collectAmount}
                onChange={(e) => setCollectAmount(e.target.value)}
                className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">Note (required if short)</span>
              <input
                value={collectNote}
                onChange={(e) => setCollectNote(e.target.value)}
                placeholder="Optional note"
                className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setCollectTarget(null)} className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={collecting} className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                {collecting ? 'Saving…' : 'Mark collected'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
