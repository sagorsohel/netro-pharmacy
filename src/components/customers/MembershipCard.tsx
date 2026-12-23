import React, { useState } from 'react';
import { BadgeCheck, Coins, Crown, KeyRound, Loader2, Smartphone, UserMinus, UserPlus, X } from 'lucide-react';
import {
  useGetMembershipQuery,
  useGiveMembershipMutation,
  useRemoveMembershipMutation,
  useResetMemberPasswordMutation,
} from '../../store/api/customerApi';
import { useGetMemberTransactionsQuery } from '../../store/api/membershipApi';

type Action = 'give' | 'remove' | 'reset';

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

const taka = (n: number) => `৳${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const TX_LABEL = { earn: 'Earned', redeem: 'Used', refund: 'Given back', adjust: 'Changed by admin' };

/**
 * Membership of one customer. Only the pharmacy makes someone a member: they get the member discount and points,
 * at the counter and in the app. Without membership they can still use the app and order.
 */
export const MembershipCard: React.FC<{ customerId: string; name: string; phone: string; canEdit: boolean }> = ({ customerId, name, phone, canEdit }) => {
  const { data, isLoading } = useGetMembershipQuery(customerId);
  const m = data?.data;
  const [give, giveState] = useGiveMembershipMutation();
  const [remove, removeState] = useRemoveMembershipMutation();
  const [reset, resetState] = useResetMemberPasswordMutation();
  const [ask, setAsk] = useState<Action | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const busy = giveState.isLoading || removeState.isLoading || resetState.isLoading;

  const run = async () => {
    if (!ask) return;
    setMsg(null);
    try {
      const fn = ask === 'give' ? give : ask === 'remove' ? remove : reset;
      const res = await fn(customerId).unwrap();
      setMsg({ ok: true, text: res.message });
    } catch (e: any) {
      setMsg({ ok: false, text: e?.data?.message || 'Something went wrong.' });
    } finally {
      setAsk(null);
    }
  };

  const confirmText: Record<Action, { title: string; body: string; button: string; tone: string }> = {
    give: {
      title: 'Make this customer a member?',
      body: `${name} gets the member discount and points from the next bill, and can log in to the Netro Pharmacy app with ${phone}.`,
      button: 'Yes, give membership',
      tone: 'bg-emerald-600 hover:bg-emerald-700',
    },
    remove: {
      title: 'Remove membership?',
      body: `${name} gets no more discount or points. They can still log in to the app and order. Their points are kept, and work again if they become a member later.`,
      button: 'Yes, remove',
      tone: 'bg-rose-600 hover:bg-rose-700',
    },
    reset: {
      title: 'Reset app password?',
      body: `${name}'s app password will be cleared. They set a new one in the app with their phone and Member ID.`,
      button: 'Yes, reset password',
      tone: 'bg-amber-500 hover:bg-amber-600',
    },
  };

  return (
    <div className={`rounded-3xl border p-4 ${m?.appMember ? 'bg-gradient-to-br from-emerald-50 via-white to-white border-emerald-200' : 'bg-white border-slate-100'}`}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`h-11 w-11 rounded-2xl flex items-center justify-center ${m?.appMember ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-400'}`}>
            {m?.photoUrl ? <img src={m.photoUrl} alt={name} className="h-full w-full rounded-2xl object-cover" /> : <Crown className="h-5 w-5" />}
          </div>
          <div>
            <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500">Membership</div>
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-slate-400 mt-1" />
            ) : m?.appMember ? (
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <span className="inline-flex items-center gap-1 text-sm font-black text-emerald-700">
                  <BadgeCheck className="h-4 w-4" /> Member
                </span>
                <span className="font-mono text-xs px-2 py-0.5 rounded-lg bg-white border border-emerald-200 text-dark">
                  Member ID: <b>{m.memberCode}</b>
                </span>
                <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${m.passwordSet ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                  {m.passwordSet ? `Password set · last login ${fmt(m.lastLoginAt)}` : 'Waiting for the customer to set a password'}
                </span>
              </div>
            ) : (
              <div className="text-sm font-bold text-slate-600 mt-0.5">
                {m?.hasAccount ? 'Not a member. Uses the app, but gets no discount or points.' : 'Not a member. Gets no discount or points.'}
              </div>
            )}
          </div>
        </div>
        {canEdit && !isLoading && (
          <div className="flex flex-wrap gap-2">
            {m?.passwordSet && (
                  <button
                    type="button"
                    onClick={() => setAsk('reset')}
                    className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-amber-200 bg-white text-amber-700 hover:bg-amber-50 text-xs font-bold cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" /> Reset password
                  </button>
                )}
            {m?.appMember ? (
                <button
                  type="button"
                  onClick={() => setAsk('remove')}
                  className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                >
                  <UserMinus className="h-3.5 w-3.5" /> Remove membership
                </button>
            ) : (
              <button
                type="button"
                onClick={() => setAsk('give')}
                className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm shadow-emerald-600/25 cursor-pointer"
              >
                <UserPlus className="h-4 w-4" /> Give membership
              </button>
            )}
          </div>
        )}
      </div>

      {m && (m.appMember || m.points > 0) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5">
          <span className="inline-flex items-center gap-2 text-amber-900">
            <Coins className="h-5 w-5" />
            <b className="text-2xl font-black font-mono leading-none">{m.points.toLocaleString('en-IN')}</b>
            <span className="text-xs">
              points · worth <b>{taka(m.pointsWorth)}</b>
            </span>
          </span>
          {(m.age || m.bloodGroup) && (
            <span className="text-xs text-slate-600">{[m.age ? `Age ${m.age}` : '', m.bloodGroup ? `Blood ${m.bloodGroup}` : ''].filter(Boolean).join(' · ')}</span>
          )}
          {m.accountId && (
            <button type="button" onClick={() => setShowHistory((v) => !v)} className="ml-auto text-[11px] font-bold text-amber-800 hover:underline cursor-pointer">
              {showHistory ? 'Hide history' : 'Points history'}
            </button>
          )}
        </div>
      )}
      {showHistory && m?.accountId && <PointsHistory id={m.accountId} />}

      {m?.appMember && !m.passwordSet && (
        <ol className="mt-3 grid sm:grid-cols-3 gap-2 text-[11px] text-slate-600">
          {[
            ['Install', 'Install the Netro Pharmacy app'],
            ['Set password', `Enter ${phone} and Member ID ${m.memberCode}, then choose a password`],
            ['Order', 'Log in, order medicine and track it'],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-2 p-2.5 rounded-2xl bg-white border border-slate-100">
              <span className="h-5 w-5 shrink-0 rounded-full bg-emerald-600 text-white text-[10px] font-black flex items-center justify-center">{i + 1}</span>
              <span>
                <b className="text-dark">{t}:</b> {d}
              </span>
            </li>
          ))}
        </ol>
      )}

      {msg && (
        <div className={`mt-3 p-2.5 rounded-2xl text-[11px] font-semibold ${msg.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-100' : 'bg-rose-50 text-rose-700 border border-rose-100'}`}>
          {msg.text}
        </div>
      )}

      {ask && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={() => !busy && setAsk(null)} />
          <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6 text-center">
            <button type="button" onClick={() => setAsk(null)} className="absolute right-4 top-4 h-8 w-8 rounded-full text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer">
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Smartphone className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-black">{confirmText[ask].title}</h3>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">{confirmText[ask].body}</p>
            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setAsk(null)} className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                onClick={run}
                disabled={busy}
                className={`flex-1 h-10 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${confirmText[ask].tone}`}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {confirmText[ask].button}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const PointsHistory: React.FC<{ id: string }> = ({ id }) => {
  const [page, setPage] = useState(1);
  const { data, isFetching, isError } = useGetMemberTransactionsQuery({ id, page });
  const rows = data?.data || [];
  const pages = data?.pagination?.totalPages || 1;
  if (isError) return <div className="mt-2 text-xs text-rose-600">Could not load the points history.</div>;
  if (!data) return <Loader2 className="mt-2 h-4 w-4 animate-spin text-slate-400" />;
  if (!rows.length) return <div className="mt-2 text-xs text-slate-500">No points yet.</div>;
  return (
    <div className={`mt-2 ${isFetching ? 'opacity-60' : ''}`}>
      <ul className="divide-y divide-slate-100 text-xs">
        {rows.map((t) => (
          <li key={t.id} className="py-1.5 flex items-center justify-between gap-3">
            <span className="min-w-0">
              <b>{TX_LABEL[t.type] || t.type}</b>
              <span className="text-slate-500">
                {' '}
                · {fmt(t.createdAt)}
                {t.refNo ? ` · #${t.refNo}` : ''}
                {t.note ? ` · ${t.note}` : ''}
              </span>
            </span>
            <span className={`font-mono font-bold whitespace-nowrap ${t.points > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
              {t.points > 0 ? '+' : ''}
              {t.points}
              <span className="font-normal text-slate-400"> → {t.balanceAfter ?? '—'}</span>
            </span>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="mt-1 flex items-center gap-3 text-[11px] font-bold text-slate-600">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="cursor-pointer disabled:opacity-40">
            Newer
          </button>
          <span className="font-normal">
            {page} / {pages}
          </span>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className="cursor-pointer disabled:opacity-40">
            Older
          </button>
        </div>
      )}
    </div>
  );
};
