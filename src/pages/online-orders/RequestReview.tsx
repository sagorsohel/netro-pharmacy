import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Eye,
  FileImage,
  ListChecks,
  Loader2,
  PencilLine,
  Phone,
  PhoneCall,
  PhoneMissed,
  PhoneOff,
  Send,
  UserCheck,
  X,
} from 'lucide-react';
import { useAppSelector } from '../../store/hooks';
import {
  useClaimOnlineOrderMutation,
  useLogOnlineOrderCallMutation,
  useReleaseOnlineOrderClaimMutation,
  useUpdateOnlineOrderItemsMutation,
  useUpdateOnlineOrderStatusMutation,
  type CallOutcome,
  type OnlineOrder,
  type RequestedItem,
} from '../../store/api/onlineOrderApi';
import { BillEditor, billedCount, lineProblems, lineTotal, linesFromItems, linesToPayload, memberDiscountOf, tk, UNIT_BN, type BillLine } from './BillEditor';
import { scheduleText } from './ScheduleEditor';
import { RxGallery } from './RxGallery';

type Msg = { ok: boolean; text: string } | null;
const errText = (e: unknown, fallback: string) => (e as { data?: { message?: string } })?.data?.message || fallback;

/** "1 day 4 h left" / "35 min left" / "time is up" */
export const timeLeft = (iso?: string | null) => {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'time is up';
  const m = Math.floor(ms / 60000);
  if (m < 60) return `${m} min left`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ${m % 60} min left`;
  return `${Math.floor(h / 24)} day ${h % 24} h left`;
};

const OUTCOMES: { id: CallOutcome; label: string; hint: string; icon: React.ElementType; cls: string }[] = [
  { id: 'confirmed', label: 'রাজি', hint: 'Agreed to the price — confirm the order', icon: CheckCircle2, cls: 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600' },
  { id: 'no_answer', label: 'ধরেনি', hint: 'Did not pick up', icon: PhoneMissed, cls: 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200' },
  { id: 'call_later', label: 'পরে কল', hint: 'Asked to call later', icon: Clock, cls: 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200' },
  { id: 'rejected', label: 'নেবে না', hint: 'Does not want it — cancels the order', icon: PhoneOff, cls: 'bg-white hover:bg-rose-50 text-rose-600 border-rose-200' },
];
const OUTCOME_LABEL: Record<string, string> = { confirmed: 'রাজি', no_answer: 'ধরেনি', call_later: 'পরে কল', rejected: 'নেবে না' };

/** what the customer typed, with quantities */
export const RequestedList: React.FC<{ rows: RequestedItem[] }> = ({ rows }) =>
  rows.length ? (
    <ol className="space-y-1 text-xs">
      {rows.map((r, i) => (
        <li key={i} className="flex justify-between gap-3">
          <span className="font-semibold">
            <span className="text-slate-400 font-mono mr-1.5">{i + 1}.</span>
            {r.name}
          </span>
          {r.quantity ? (
            <span className="font-mono text-slate-500 whitespace-nowrap">
              {r.quantity} {UNIT_BN[r.unit || 'piece'] || r.unit}
            </span>
          ) : null}
        </li>
      ))}
    </ol>
  ) : (
    <div className="text-xs text-slate-400">No list — read the prescription.</div>
  );

/** big phone number with call + copy */
export const PhoneCard: React.FC<{ phone: string; name: string; calls?: number; lastOutcome?: string | null; lastAt?: string | null }> = ({
  phone,
  name,
  calls = 0,
  lastOutcome,
  lastAt,
}) => {
  const [copied, setCopied] = useState(false);
  return (
    <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="text-[10.5px] font-bold uppercase tracking-wide text-emerald-700">Call {name}</div>
        <a href={`tel:${phone}`} className="block text-2xl font-black font-mono tracking-wide text-dark hover:text-emerald-700 select-all">
          {phone}
        </a>
        <div className="text-[10.5px] text-slate-500">
          {calls > 0 ? `${calls} call${calls === 1 ? '' : 's'} so far` : 'Not called yet'}
          {lastOutcome ? ` · last: ${OUTCOME_LABEL[lastOutcome] || lastOutcome}` : ''}
          {lastAt ? ` · ${new Date(lastAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''}
        </div>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(phone);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {
              /* clipboard blocked: the number is selectable */
            }
          }}
          className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-emerald-700 inline-flex items-center gap-1.5 cursor-pointer"
        >
          {copied ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
        <a href={`tel:${phone}`} className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5">
          <Phone className="h-4 w-4" /> Call
        </a>
      </div>
    </div>
  );
};

/** prescription photos + the customer's list, for any request order */
export const RequestSource: React.FC<{ order: OnlineOrder }> = ({ order: o }) => (
  <div className="grid md:grid-cols-2 gap-4">
    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
      <div className="text-xs font-bold flex items-center gap-1.5 mb-2">
        <FileImage className="h-4 w-4 text-violet-600" /> Prescription ({o.prescriptionCount || 0})
      </div>
      <RxGallery previews={o.prescriptionPreviews || []} />
    </div>
    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
      <div className="text-xs font-bold flex items-center gap-1.5 mb-2">
        <ListChecks className="h-4 w-4 text-sky-600" /> Customer's list ({(o.requestedItems || []).length})
      </div>
      <RequestedList rows={o.requestedItems || []} />
    </div>
  </div>
);

/**
 * Review a prescription order while it is pending (no price yet) or priced (waiting for the customer).
 * Flow: claim → write the bill → দাম পাঠান → call the customer → রাজি / ধরেনি / পরে কল / নেবে না.
 * The customer can also approve in the app; whichever comes first confirms the order.
 */
export const RequestReview: React.FC<{ order: OnlineOrder }> = ({ order: o }) => {
  const me = useAppSelector((s) => s.auth.user);
  const myId = me?.id ? String(me.id) : null;
  const [claim, { isLoading: claiming }] = useClaimOnlineOrderMutation();
  const [release] = useReleaseOnlineOrderClaimMutation();
  const [saveItems, { isLoading: savingItems }] = useUpdateOnlineOrderItemsMutation();
  const [setStatus, { isLoading: sending }] = useUpdateOnlineOrderStatusMutation();
  const [logCall, { isLoading: logging }] = useLogOnlineOrderCallMutation();

  const holder = o.reviewing || null;
  const mine = !!holder && !!myId && holder.id === myId;
  const other = holder && !mine ? holder : null;

  const [editing, setEditing] = useState(false);
  const [lines, setLines] = useState<BillLine[]>([]);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [callNote, setCallNote] = useState('');
  // points the member asked to use, on the phone
  const [usePoints, setUsePoints] = useState(0);
  const offer = o.status === 'priced' ? o.membership?.offer || null : null;
  const maxPoints = offer?.maxPoints || 0;
  const points = Math.min(usePoints, maxPoints);
  const pointsOff = offer && offer.step > 0 ? (points / offer.step) * offer.stepAmount : 0;
  const memberRule = o.membership?.rule || null;
  const [, tick] = useState(0);

  // keep the editor in step with the server while the user hasn't changed anything
  const itemsKey = JSON.stringify(o.items || []);
  useEffect(() => {
    if (!dirty) setLines(linesFromItems(o.items || []));
  }, [itemsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setEditing(false);
    setDirty(false);
    setMsg(null);
    setRejectOpen(false);
    setCallNote('');
    setUsePoints(0);
    setLines(linesFromItems(o.items || []));
  }, [o.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);
  // a pending order with no bill: open the editor straight away once it's mine
  const pendingNoBill = o.status === 'pending' && billedCount(linesFromItems(o.items || [])) === 0;
  useEffect(() => {
    if (pendingNoBill && mine) setEditing(true);
  }, [pendingNoBill, mine]);
  const showEditor = editing;

  const problems = useMemo(() => lineProblems(lines), [lines]);
  const billed = billedCount(lines);

  const doClaim = async (force = false) => {
    setMsg(null);
    try {
      const r = await claim({ id: o.id, force }).unwrap();
      setMsg({ ok: true, text: r.message });
      return true;
    } catch (e) {
      setMsg({ ok: false, text: errText(e, 'Could not take the order.') });
      return false;
    }
  };
  const startEdit = async () => {
    if (!mine && !(await doClaim(!!other))) return;
    setLines(linesFromItems(o.items || []));
    setDirty(false);
    setEditing(true);
  };
  const change = (next: BillLine[]) => {
    setLines(next);
    setDirty(true);
  };
  const save = async () => {
    if (problems.length) {
      setMsg({ ok: false, text: problems[0] });
      return false;
    }
    setMsg(null);
    try {
      const r = await saveItems({ id: o.id, lines: linesToPayload(lines), force: !!other }).unwrap();
      setDirty(false);
      setMsg({ ok: true, text: r.message });
      return true;
    } catch (e) {
      setMsg({ ok: false, text: errText(e, 'Could not save the bill.') });
      return false;
    }
  };
  const sendPrice = async () => {
    if (!billed) {
      setMsg({ ok: false, text: 'Add at least one medicine with a price first.' });
      return;
    }
    if ((dirty || showEditor) && !(await save())) return;
    try {
      const r = await setStatus({ id: o.id, status: 'priced' }).unwrap();
      setEditing(false);
      setMsg({ ok: true, text: r.message });
    } catch (e) {
      setMsg({ ok: false, text: errText(e, 'Could not send the price.') });
    }
  };
  const confirmNow = async () => {
    setMsg(null);
    try {
      const r = await setStatus({ id: o.id, status: 'confirmed', ...(points ? { usePoints: points } : {}) }).unwrap();
      setEditing(false);
      setMsg({ ok: true, text: r.message });
    } catch (e) {
      setMsg({ ok: false, text: errText(e, 'Could not confirm the order.') });
    }
  };
  const call = async (outcome: CallOutcome, note?: string) => {
    setMsg(null);
    try {
      const r = await logCall({ id: o.id, outcome, note: note || undefined, ...(outcome === 'confirmed' && points ? { usePoints: points } : {}) }).unwrap();
      setMsg({ ok: true, text: r.message });
      setRejectOpen(false);
      setCallNote('');
    } catch (e) {
      setMsg({ ok: false, text: errText(e, 'Could not save the call.') });
    }
  };

  const left = timeLeft(o.expiresAt);
  const busy = savingItems || sending;

  return (
    <div className="space-y-4">
      {/* who is on it + clock */}
      <div
        className={`p-3 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
          other ? 'bg-amber-50 border-amber-200 text-amber-900' : mine ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-slate-50 border-slate-100 text-slate-600'
        }`}
      >
        <span className="flex items-center gap-1.5 font-semibold">
          {other ? <Eye className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
          {other ? `${other.name} দেখছেন` : mine ? `You are working on this (till ${new Date(holder!.until).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })})` : 'Nobody is working on this yet'}
        </span>
        <span className="flex items-center gap-2">
          {left && (
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-bold ${/min|time/.test(left) ? 'bg-rose-100 text-rose-700' : 'bg-white/70 text-slate-600'}`}>
              <Clock className="h-3 w-3" /> {left}
            </span>
          )}
          {!mine && (
            <button
              type="button"
              disabled={claiming}
              onClick={() => doClaim(!!other)}
              className="h-8 px-3 rounded-lg bg-white border border-current/20 font-bold hover:bg-white/60 cursor-pointer disabled:opacity-50"
            >
              {claiming ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : other ? 'Take over' : 'I will handle it'}
            </button>
          )}
          {mine && !dirty && (
            <button type="button" onClick={() => release(o.id)} className="h-8 px-3 rounded-lg bg-white/70 border border-emerald-200 font-bold hover:bg-white cursor-pointer">
              Leave it
            </button>
          )}
        </span>
      </div>

      {o.membership?.isMember && (
        <div className="px-3 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <Crown className="h-4 w-4" /> Member{memberRule && memberRule.discountPercent > 0 ? ` · up to ${memberRule.discountPercent}% discount` : ''}
          </span>
          <span className="font-mono font-bold">{(o.member?.pointsBalance || 0).toLocaleString('en-IN')} points</span>
        </div>
      )}

      <PhoneCard phone={o.phone} name={o.customerName} calls={o.callAttempts} lastOutcome={o.lastCallOutcome} lastAt={o.lastCallAt} />

      <RequestSource order={o} />

      {/* bill */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-black">Bill</div>
          {!showEditor && (
            <button
              type="button"
              onClick={startEdit}
              disabled={claiming}
              className="h-8 px-3 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:text-emerald-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <PencilLine className="h-3.5 w-3.5" /> {pendingNoBill ? 'Write the bill' : 'Edit bill'}
            </button>
          )}
        </div>
        {o.status === 'priced' && showEditor && (
          <p className="text-[10.5px] text-amber-700 bg-amber-50 border border-amber-100 rounded-xl p-2">
            The customer already has this price. Saving a change takes the order back to “price not sent” — send the new price after.
          </p>
        )}
        {other && showEditor && <p className="text-[10.5px] text-amber-700">{other.name} is also on this order. Saving takes it over.</p>}
        {showEditor ? (
          <BillEditor lines={lines} onChange={change} requested={o.requestedItems || []} deliveryCharge={o.deliveryCharge} memberRule={memberRule} disabled={busy} />
        ) : (
          <BillView order={o} />
        )}
      </div>

      {msg && <div className={`p-2.5 rounded-2xl text-[11px] font-semibold ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{msg.text}</div>}

      {/* actions */}
      {(showEditor || o.status === 'pending') && (
        <div className="flex flex-wrap gap-2">
          {showEditor && (
            <button
              type="button"
              disabled={busy || !dirty}
              onClick={save}
              className="h-11 px-4 rounded-2xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              {savingItems ? 'Saving…' : 'Save draft'}
            </button>
          )}
          {showEditor && o.status === 'priced' && !dirty && (
            <button type="button" onClick={() => setEditing(false)} className="h-11 px-4 rounded-2xl text-sm font-bold text-slate-500 hover:bg-slate-50 cursor-pointer">
              Close editor
            </button>
          )}
          {(o.status === 'pending' || dirty) && (
            <button
              type="button"
              disabled={busy || !billed || problems.length > 0}
              onClick={sendPrice}
              title={!billed ? 'Add at least one medicine with a price' : problems[0]}
              className="flex-1 min-w-48 h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/25 cursor-pointer disabled:opacity-50"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              দাম পাঠান{billed ? ` · ${tk(lines.reduce((a, l) => a + lineTotal(l), 0) - memberDiscountOf(lines, memberRule) + Number(o.deliveryCharge || 0))}` : ''}
            </button>
          )}
        </div>
      )}
      {o.status === 'pending' && <p className="text-[10.5px] text-slate-500">“দাম পাঠান” sends the bill to the customer's app. Then call them to agree on the price.</p>}

      {o.status === 'priced' && !dirty && !showEditor && (
        <div className="space-y-3">
          {offer && maxPoints > 0 && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-amber-900">
                <b>Use points?</b> Ask the customer first. They have {offer.balance.toLocaleString('en-IN')}; every {offer.step} takes {tk(offer.stepAmount)} off.
              </span>
              <select
                value={points}
                aria-label="Points to use"
                onChange={(e) => setUsePoints(Number(e.target.value))}
                className="h-9 rounded-xl border border-amber-300 bg-white px-2 text-xs font-bold"
              >
                {Array.from({ length: Math.min(200, maxPoints / offer.step) + 1 }, (_, i) => i * offer.step).map((p) => (
                  <option key={p} value={p}>
                    {p === 0 ? 'Use no points' : `${p} points (−${tk((p / offer.step) * offer.stepAmount)})`}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-black text-emerald-900">দাম পাঠানো হয়েছে · মোট {tk(Number(o.total) - pointsOff)}</div>
              <div className="text-[11px] text-emerald-800/80">
                কাস্টমার অ্যাপে কনফার্ম করতে পারেন, অথবা আপনি চাইলে এখান থেকেই সরাসরি কনফার্ম করতে পারেন।
              </div>
            </div>
            <button
              type="button"
              disabled={busy || logging}
              onClick={confirmNow}
              className="h-11 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm shadow-emerald-600/25 cursor-pointer disabled:opacity-50 shrink-0"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              কনফার্ম করুন
            </button>
          </div>

          <div className="p-3.5 rounded-2xl border border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-black flex items-center gap-1.5">
                <PhoneCall className="h-4 w-4 text-emerald-600" /> After the call
              </div>
              <span className="text-[10.5px] text-slate-500">The customer can also tap “দাম ঠিক আছে” in the app.</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {OUTCOMES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={busy || logging}
                  title={c.hint}
                  onClick={() => (c.id === 'rejected' ? setRejectOpen(true) : call(c.id))}
                  className={`h-14 rounded-2xl border text-sm font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer disabled:opacity-50 ${c.cls}`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <c.icon className="h-4 w-4" /> {c.label}
                  </span>
                  <span className="text-[9.5px] font-medium opacity-75">{c.hint.split(' — ')[0]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {rejectOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => !logging && setRejectOpen(false)} />
          <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6">
            <button
              type="button"
              onClick={() => setRejectOpen(false)}
              aria-label="Close"
              className="absolute right-4 top-4 h-8 w-8 rounded-full text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="text-base font-black">নেবে না — cancel #{o.orderNo}?</h3>
            <p className="text-xs text-slate-500 mt-1">Why doesn't the customer want it? The order is cancelled and they get a notification.</p>
            <textarea
              value={callNote}
              onChange={(e) => setCallNote(e.target.value)}
              maxLength={300}
              rows={3}
              placeholder="e.g. Price too high"
              className="mt-3 w-full rounded-2xl border border-slate-200 p-3 text-xs focus:outline-none focus:ring-1 focus:ring-rose-400"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {['দাম বেশি', 'অন্য জায়গা থেকে কিনেছেন', 'এখন লাগবে না', 'সব ওষুধ নেই'].map((r) => (
                <button key={r} type="button" onClick={() => setCallNote(r)} className="px-2 py-1 rounded-lg bg-slate-100 text-[10.5px] font-semibold text-slate-600 hover:bg-slate-200 cursor-pointer">
                  {r}
                </button>
              ))}
            </div>
            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setRejectOpen(false)} className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer">
                Back
              </button>
              <button
                type="button"
                disabled={logging || !callNote.trim()}
                onClick={() => call('rejected', callNote.trim())}
                className="flex-1 h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Cancel the order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/** read-only bill: billed lines, then the ones not found */
export const BillView: React.FC<{ order: OnlineOrder }> = ({ order: o }) => {
  const items = Array.isArray(o.items) ? o.items : [];
  const billed = items.filter((i) => i.lineType !== 'unavailable');
  const missing = items.filter((i) => i.lineType === 'unavailable');
  if (!items.length) return <div className="p-4 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-400">No bill yet.</div>;
  return (
    <div>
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
          {billed.map((it, i) => (
            <tr key={`b${i}`} className="border-b border-slate-50">
              <td className="py-2">
                <div className="font-semibold flex items-center gap-1.5">
                  {it.name}
                  {it.lineType === 'custom' && <span className="px-1 rounded bg-amber-100 text-amber-800 text-[9px] font-black uppercase">own price</span>}
                </div>
                {it.generic && <div className="text-[10.5px] text-slate-400">{it.generic}</div>}
                {it.schedule?.times?.length ? <div className="text-[10.5px] text-violet-700">⏰ {scheduleText(it.schedule)}</div> : null}
                {it.lineType === 'custom' && Number(it.costPrice) > 0 && <div className="text-[10px] text-slate-400">cost {tk(it.costPrice || 0)} / unit</div>}
              </td>
              <td className="py-2 text-right font-mono">
                {it.quantity} {it.lineType === 'custom' ? it.unitLabel || 'pc' : it.unitType === 'strip' ? 'strip' : 'pc'}
              </td>
              <td className="py-2 text-right font-mono">{tk(it.unitPrice)}</td>
              <td className="py-2 text-right font-mono font-bold">{tk(it.totalPrice)}</td>
            </tr>
          ))}
          {missing.map((it, i) => (
            <tr key={`m${i}`} className="border-b border-slate-50 text-slate-400">
              <td className="py-2" colSpan={3}>
                <span className="line-through">{it.name}</span>
                {it.quantity ? <span className="font-mono"> · {it.quantity}</span> : null}
                <span className="ml-1.5 px-1 rounded bg-slate-100 text-[9px] font-black uppercase">not found</span>
                {it.note && <span> — {it.note}</span>}
              </td>
              <td className="py-2 text-right font-mono">—</td>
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
  );
};
