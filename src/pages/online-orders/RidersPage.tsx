import React, { useState } from 'react';
import {
  Bike,
  CheckCircle2,
  HandCoins,
  KeyRound,
  Loader2,
  Phone,
  Plus,
  Power,
  RefreshCw,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  useApproveCashHandoverMutation,
  useCollectRiderCashMutation,
  useCreateRiderMutation,
  useGetCashHandoversQuery,
  useGetRidersQuery,
  useRejectCashHandoverMutation,
  useResetRiderPasswordMutation,
  useUpdateRiderMutation,
  type DeliveryRider,
  type CashHandover,
} from '../../store/api/onlineOrderApi';

const tk = (n: number | string | null | undefined) =>
  `৳${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const when = (d?: string | null) => (d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
const errText = (e: any, fallback: string) => e?.data?.message || fallback;

type Modal =
  | { kind: 'create' }
  | { kind: 'reset'; rider: DeliveryRider }
  | { kind: 'collect'; rider: DeliveryRider }
  | { kind: 'approve'; h: CashHandover }
  | { kind: 'reject'; h: CashHandover }
  | null;

/** owner / manager: make delivery riders, reset passwords, and take the cash they bring back */
export const RidersPage: React.FC = () => {
  const { data: riders = [], isLoading, isFetching, refetch } = useGetRidersQuery();
  const [hStatus, setHStatus] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const { data: handovers, isLoading: hLoading } = useGetCashHandoversQuery({ status: hStatus }, { pollingInterval: 30000 });
  const [updateRider, { isLoading: toggling }] = useUpdateRiderMutation();
  const [modal, setModal] = useState<Modal>(null);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);

  const done = (text: string) => {
    setModal(null);
    setFlash({ ok: true, text });
  };
  const toggle = async (r: DeliveryRider) => {
    setFlash(null);
    try {
      const res = await updateRider({ riderId: r.id, isActive: !r.isActive }).unwrap();
      setFlash({ ok: true, text: res.message });
    } catch (e) {
      setFlash({ ok: false, text: errText(e, 'Could not change the rider.') });
    }
  };

  const totalWith = riders.reduce((a, r) => a + (r.cashWithRider || 0), 0);
  const totalSubmitted = riders.reduce((a, r) => a + (r.cashSubmitted || 0), 0);

  return (
    <div className="max-w-7xl mx-auto space-y-4 pb-16 text-dark">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-sky-600 text-white flex items-center justify-center shadow-sm shadow-sky-600/30">
            <Bike className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight">Delivery Riders</h1>
            <p className="text-xs text-slate-500">Riders log in to the Netro app with their phone and password · cash they collect comes back here</p>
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
          <button
            type="button"
            onClick={() => setModal({ kind: 'create' })}
            className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add rider
          </button>
        </div>
      </div>

      {flash && (
        <div className={`p-3 rounded-2xl text-xs font-semibold ${flash.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{flash.text}</div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Stat label="Active riders" value={String(riders.filter((r) => r.isActive).length)} sub={`${riders.length} in total`} icon={Bike} tone="text-sky-700" />
        <Stat label="Cash with riders" value={tk(totalWith)} sub="delivered, not handed over yet" icon={Wallet} tone="text-amber-700" />
        <Stat
          label="Waiting for your approval"
          value={tk(totalSubmitted)}
          sub={`${handovers?.pendingCount || 0} handover(s)`}
          icon={HandCoins}
          tone="text-violet-700"
        />
      </div>

      {/* riders */}
      <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 text-sm font-black">Riders</div>
        {isLoading ? (
          <div className="h-32 flex items-center justify-center text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : riders.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No riders yet. Press <b>Add rider</b> and give them a phone number and password.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10.5px] uppercase tracking-wide text-slate-400 border-b border-slate-100">
                  <th className="text-left px-5 py-2 font-bold">Rider</th>
                  <th className="text-right px-3 py-2 font-bold">On hand</th>
                  <th className="text-right px-3 py-2 font-bold">Cash with rider</th>
                  <th className="text-right px-3 py-2 font-bold">Handed over</th>
                  <th className="text-left px-3 py-2 font-bold">Last login</th>
                  <th className="text-right px-5 py-2 font-bold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {riders.map((r) => (
                  <tr key={r.id} className={`border-b border-slate-50 ${r.isActive ? '' : 'opacity-60'}`}>
                    <td className="px-5 py-2.5">
                      <div className="font-bold flex items-center gap-2">
                        {r.name}
                        {!r.isActive && <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[9.5px] text-slate-500">OFF</span>}
                      </div>
                      <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1 text-emerald-700 hover:underline">
                        <Phone className="h-3 w-3" /> {r.phone}
                      </a>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono">{r.activeOrders || 0}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-amber-700">{tk(r.cashWithRider)}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-violet-700">{tk(r.cashSubmitted)}</td>
                    <td className="px-3 py-2.5 text-slate-500">{when(r.lastLoginAt)}</td>
                    <td className="px-5 py-2.5">
                      <div className="flex justify-end gap-1.5">
                        {(r.cashWithRider || 0) + (r.cashSubmitted || 0) > 0 && (
                          <SmallBtn onClick={() => setModal({ kind: 'collect', rider: r })} icon={HandCoins} tone="emerald">
                            Take cash
                          </SmallBtn>
                        )}
                        <SmallBtn onClick={() => setModal({ kind: 'reset', rider: r })} icon={KeyRound}>
                          Reset password
                        </SmallBtn>
                        <SmallBtn onClick={() => toggle(r)} icon={Power} tone={r.isActive ? 'rose' : 'emerald'} disabled={toggling}>
                          {r.isActive ? 'Turn off' : 'Turn on'}
                        </SmallBtn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* cash handovers */}
      <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-black">Cash handed over by riders</div>
          <div className="flex gap-1">
            {(['pending', 'approved', 'rejected', 'all'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setHStatus(s)}
                className={`px-3 h-8 rounded-xl text-xs font-bold cursor-pointer ${hStatus === s ? 'bg-emerald-600 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
              >
                {s === 'pending' ? `Waiting${handovers?.pendingCount ? ` (${handovers.pendingCount})` : ''}` : s === 'approved' ? 'Received' : s === 'rejected' ? 'Not received' : 'All'}
              </button>
            ))}
          </div>
        </div>
        {hLoading ? (
          <div className="h-24 flex items-center justify-center text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : !handovers?.data.length ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {hStatus === 'pending' ? 'Nothing waiting. When a rider presses "Hand over cash" in the app, it shows here.' : 'Nothing here.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {handovers.data.map((h) => (
              <div key={h.id} className="px-5 py-3 flex flex-wrap items-center gap-3 text-xs">
                <div className="flex-1 min-w-48">
                  <div className="font-bold">{h.riderName}</div>
                  <div className="text-slate-500">
                    {h.orderCount} order(s) · handed over {when(h.submittedAt)}
                  </div>
                  {h.riderNote && <div className="text-slate-500 italic">"{h.riderNote}"</div>}
                  {h.status !== 'pending' && (
                    <div className="text-slate-500">
                      {h.status === 'approved' ? 'Received' : 'Not received'} by {h.approvedByName || '—'} · {when(h.approvedAt)}
                      {h.adminNote ? ` — ${h.adminNote}` : ''}
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <div className="font-mono font-black text-base">{tk(h.expectedAmount)}</div>
                  {h.receivedAmount != null && h.status === 'approved' && (
                    <div className={`font-mono text-[10.5px] ${h.shortBy ? 'text-rose-600 font-bold' : 'text-emerald-700'}`}>
                      got {tk(h.receivedAmount)}
                      {h.shortBy ? ` · short ${tk(h.shortBy)}` : ''}
                    </div>
                  )}
                </div>
                <HandoverChip status={h.status} />
                {h.status === 'pending' && (
                  <div className="flex gap-1.5">
                    <SmallBtn onClick={() => setModal({ kind: 'approve', h })} icon={CheckCircle2} tone="emerald">
                      Approve
                    </SmallBtn>
                    <SmallBtn onClick={() => setModal({ kind: 'reject', h })} icon={XCircle} tone="rose">
                      Not received
                    </SmallBtn>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {modal?.kind === 'create' && <CreateRiderModal onClose={() => setModal(null)} onDone={done} />}
      {modal?.kind === 'reset' && <ResetPasswordModal rider={modal.rider} onClose={() => setModal(null)} onDone={done} />}
      {modal?.kind === 'collect' && <CashModal mode="collect" rider={modal.rider} onClose={() => setModal(null)} onDone={done} />}
      {modal?.kind === 'approve' && <CashModal mode="approve" handover={modal.h} onClose={() => setModal(null)} onDone={done} />}
      {modal?.kind === 'reject' && <RejectModal handover={modal.h} onClose={() => setModal(null)} onDone={done} />}
    </div>
  );
};

const Stat: React.FC<{ label: string; value: string; sub: string; icon: React.ElementType; tone: string }> = ({ label, value, sub, icon: Icon, tone }) => (
  <div className="bg-white rounded-3xl border border-slate-100 p-4 flex items-center gap-3">
    <span className={`h-10 w-10 rounded-2xl bg-slate-50 flex items-center justify-center ${tone}`}>
      <Icon className="h-5 w-5" />
    </span>
    <div>
      <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">{label}</div>
      <div className={`text-lg font-black font-mono ${tone}`}>{value}</div>
      <div className="text-[10.5px] text-slate-500">{sub}</div>
    </div>
  </div>
);

const HandoverChip: React.FC<{ status: CashHandover['status'] }> = ({ status }) => {
  const m = {
    pending: 'bg-amber-50 text-amber-700',
    approved: 'bg-emerald-50 text-emerald-700',
    rejected: 'bg-rose-50 text-rose-700',
  }[status];
  return (
    <span className={`px-2 py-1 rounded-lg text-[10.5px] font-bold ${m}`}>
      {status === 'pending' ? 'Waiting' : status === 'approved' ? 'Received' : 'Not received'}
    </span>
  );
};

const SmallBtn: React.FC<{
  onClick: () => void;
  icon: React.ElementType;
  tone?: 'slate' | 'emerald' | 'rose';
  disabled?: boolean;
  children: React.ReactNode;
}> = ({ onClick, icon: Icon, tone = 'slate', disabled, children }) => {
  const cls = {
    slate: 'border-slate-200 text-slate-600 hover:bg-slate-50',
    emerald: 'border-emerald-200 text-emerald-700 hover:bg-emerald-50',
    rose: 'border-rose-200 text-rose-600 hover:bg-rose-50',
  }[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-xl border text-[11px] font-bold whitespace-nowrap cursor-pointer disabled:opacity-50 ${cls}`}
    >
      <Icon className="h-3.5 w-3.5" /> {children}
    </button>
  );
};

const Shell: React.FC<{ title: string; sub?: string; onClose: () => void; children: React.ReactNode }> = ({ title, sub, onClose, children }) => (
  <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
    <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
    <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6">
      <button type="button" onClick={onClose} className="absolute right-4 top-4 h-8 w-8 rounded-full text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer">
        <X className="h-4 w-4" />
      </button>
      <h3 className="text-base font-black pr-8">{title}</h3>
      {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
      <div className="mt-4 space-y-3">{children}</div>
    </div>
  </div>
);

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="block text-xs">
    <span className="font-bold text-slate-600">{label}</span>
    <div className="mt-1">{children}</div>
  </label>
);
const inputCls = 'w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white';

const Footer: React.FC<{ err: string; busy: boolean; ok: string; onClose: () => void; onOk: () => void; disabled?: boolean; danger?: boolean }> = ({
  err,
  busy,
  ok,
  onClose,
  onOk,
  disabled,
  danger,
}) => (
  <>
    {err && <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-[11px] font-semibold">{err}</div>}
    <div className="flex gap-2 pt-1">
      <button type="button" onClick={onClose} className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer">
        Close
      </button>
      <button
        type="button"
        disabled={busy || disabled}
        onClick={onOk}
        className={`flex-1 h-10 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${
          danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
        }`}
      >
        {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {ok}
      </button>
    </div>
  </>
);

const CreateRiderModal: React.FC<{ onClose: () => void; onDone: (t: string) => void }> = ({ onClose, onDone }) => {
  const [create, { isLoading }] = useCreateRiderMutation();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const submit = async () => {
    setErr('');
    try {
      const res = await create({ name: name.trim(), phone: phone.trim(), password }).unwrap();
      onDone(res.message);
    } catch (e) {
      setErr(errText(e, 'Could not add the rider.'));
    }
  };
  return (
    <Shell title="Add a delivery rider" sub="They log in to the Netro app (Rider) with this phone number and password." onClose={onClose}>
      <Field label="Name">
        <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="e.g. Rahim" />
      </Field>
      <Field label="Phone number">
        <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} placeholder="01XXXXXXXXX" inputMode="tel" />
      </Field>
      <Field label="Password (at least 6 characters)">
        <input value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} type="text" autoComplete="new-password" />
      </Field>
      <Footer err={err} busy={isLoading} ok="Add rider" onClose={onClose} onOk={submit} disabled={!name.trim() || !phone.trim() || password.length < 6} />
    </Shell>
  );
};

const ResetPasswordModal: React.FC<{ rider: DeliveryRider; onClose: () => void; onDone: (t: string) => void }> = ({ rider, onClose, onDone }) => {
  const [reset, { isLoading }] = useResetRiderPasswordMutation();
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const submit = async () => {
    setErr('');
    try {
      const res = await reset({ riderId: rider.id, password }).unwrap();
      onDone(res.message);
    } catch (e) {
      setErr(errText(e, 'Could not set the password.'));
    }
  };
  return (
    <Shell title={`New password for ${rider.name}`} sub="The old password stops working for new logins. Tell the rider the new one. To stop a lost phone at once, turn the rider off." onClose={onClose}>
      <Field label="New password (at least 6 characters)">
        <input value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} type="text" autoComplete="new-password" />
      </Field>
      <Footer err={err} busy={isLoading} ok="Set password" onClose={onClose} onOk={submit} disabled={password.length < 6} />
    </Shell>
  );
};

/** approve a handover, or take the cash straight from a rider at the counter */
const CashModal: React.FC<
  { onClose: () => void; onDone: (t: string) => void } & ({ mode: 'approve'; handover: CashHandover } | { mode: 'collect'; rider: DeliveryRider })
> = (props) => {
  const [approve, { isLoading: a }] = useApproveCashHandoverMutation();
  const [collect, { isLoading: c }] = useCollectRiderCashMutation();
  const expected =
    props.mode === 'approve' ? props.handover.expectedAmount : (props.rider.cashWithRider || 0) + (props.rider.cashSubmitted || 0);
  const who = props.mode === 'approve' ? props.handover.riderName : props.rider.name;
  const [amount, setAmount] = useState(String(expected));
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const got = Number(amount);
  const short = Number.isFinite(got) ? Math.round((expected - got) * 100) / 100 : 0;
  const submit = async () => {
    setErr('');
    try {
      const res =
        props.mode === 'approve'
          ? await approve({ handoverId: props.handover.id, receivedAmount: got, note: note.trim() || undefined }).unwrap()
          : await collect({ riderId: props.rider.id, receivedAmount: got, note: note.trim() || undefined }).unwrap();
      props.onDone(res.message);
    } catch (e) {
      setErr(errText(e, 'Could not save.'));
    }
  };
  return (
    <Shell
      title={`Take cash from ${who}`}
      sub={
        props.mode === 'approve'
          ? `${props.handover.orderCount} order(s). Count the cash and type what you got.`
          : 'All the cash this rider has from delivered orders. Count it and type what you got.'
      }
      onClose={props.onClose}
    >
      <div className="p-3 rounded-2xl bg-slate-50 flex justify-between text-xs">
        <span className="text-slate-500">Should be</span>
        <span className="font-mono font-black text-base">{tk(expected)}</span>
      </div>
      <Field label="Cash you got">
        <input value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputCls} font-mono`} inputMode="decimal" />
      </Field>
      {short > 0 && <div className="text-[11px] font-bold text-rose-600">Short by {tk(short)}. Write why below.</div>}
      {short < 0 && <div className="text-[11px] font-bold text-rose-600">More than it should be. Check the amount.</div>}
      <Field label={short > 0 ? 'Note (needed)' : 'Note (optional)'}>
        <input value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} maxLength={300} />
      </Field>
      <Footer
        err={err}
        busy={a || c}
        ok="Cash received"
        onClose={props.onClose}
        onOk={submit}
        disabled={!Number.isFinite(got) || got < 0 || short < 0 || (short > 0 && !note.trim())}
      />
    </Shell>
  );
};

const RejectModal: React.FC<{ handover: CashHandover; onClose: () => void; onDone: (t: string) => void }> = ({ handover, onClose, onDone }) => {
  const [reject, { isLoading }] = useRejectCashHandoverMutation();
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const submit = async () => {
    setErr('');
    try {
      const res = await reject({ handoverId: handover.id, note: note.trim() }).unwrap();
      onDone(res.message);
    } catch (e) {
      setErr(errText(e, 'Could not save.'));
    }
  };
  return (
    <Shell title={`Cash not received from ${handover.riderName}?`} sub={`${tk(handover.expectedAmount)} goes back to "with the rider" until they hand it over again.`} onClose={onClose}>
      <Field label="Why (needed)">
        <input value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} maxLength={300} placeholder="e.g. Rider did not come to the pharmacy" />
      </Field>
      <Footer err={err} busy={isLoading} ok="Not received" onClose={onClose} onOk={submit} disabled={!note.trim()} danger />
    </Shell>
  );
};
