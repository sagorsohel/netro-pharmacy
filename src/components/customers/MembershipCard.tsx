import React, { useState } from 'react';
import { BadgeCheck, KeyRound, Loader2, Smartphone, UserMinus, UserPlus, X } from 'lucide-react';
import {
  useGetMembershipQuery,
  useGiveMembershipMutation,
  useRemoveMembershipMutation,
  useResetMemberPasswordMutation,
} from '../../store/api/customerApi';

type Action = 'give' | 'remove' | 'reset';

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

/**
 * App membership of one customer: a member logs in to the Netro Pharmacy app with this
 * phone number, sets a password once (with the Member ID), then orders medicine.
 */
export const MembershipCard: React.FC<{ customerId: string; name: string; phone: string; canEdit: boolean }> = ({ customerId, name, phone, canEdit }) => {
  const { data, isLoading } = useGetMembershipQuery(customerId);
  const m = data?.data;
  const [give, giveState] = useGiveMembershipMutation();
  const [remove, removeState] = useRemoveMembershipMutation();
  const [reset, resetState] = useResetMemberPasswordMutation();
  const [ask, setAsk] = useState<Action | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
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
      title: 'Give app membership?',
      body: `${name} will be able to log in to the Netro Pharmacy app with ${phone}, order medicine from the main branch and track orders.`,
      button: 'Yes, give membership',
      tone: 'bg-emerald-600 hover:bg-emerald-700',
    },
    remove: {
      title: 'Remove app membership?',
      body: `${name} will not be able to log in to the app any more. Their orders and purchase history stay.`,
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
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500">App membership</div>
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
              <div className="text-sm font-bold text-slate-600 mt-0.5">Not a member — can't use the customer app yet</div>
            )}
          </div>
        </div>
        {canEdit && !isLoading && (
          <div className="flex flex-wrap gap-2">
            {m?.appMember ? (
              <>
                {m.passwordSet && (
                  <button
                    type="button"
                    onClick={() => setAsk('reset')}
                    className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-amber-200 bg-white text-amber-700 hover:bg-amber-50 text-xs font-bold cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" /> Reset password
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAsk('remove')}
                  className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                >
                  <UserMinus className="h-3.5 w-3.5" /> Remove membership
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setAsk('give')}
                className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm shadow-emerald-600/25 cursor-pointer"
              >
                <UserPlus className="h-4 w-4" /> Give app membership
              </button>
            )}
          </div>
        )}
      </div>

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
