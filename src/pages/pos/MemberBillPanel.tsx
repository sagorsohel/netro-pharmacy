import React from 'react';
import { Crown, Loader2, Minus, Plus, RefreshCw } from 'lucide-react';
import { pointsWorth, type MembershipQuote } from '../../store/api/membershipApi';

const tk = (n: number) => `৳${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** Member box on the POS bill: what discount counts, the points and how many of them to use */
export const MemberBillPanel: React.FC<{
  quote?: MembershipQuote;
  waiting: boolean;
  failed: boolean;
  onRetry: () => void;
  points: number;
  onPoints: (points: number) => void;
}> = ({ quote: q, waiting, failed, onRetry, points, onPoints }) => {
  if (failed && !waiting)
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700">
        Could not check the member discount.
        <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-white border border-rose-200 cursor-pointer">
          <RefreshCw className="h-3 w-3" /> Try again
        </button>
      </div>
    );
  if (!q)
    return waiting ? (
      <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-400">
        <Loader2 className="h-3 w-3 animate-spin" /> Checking membership…
      </div>
    ) : null;

  const { rule } = q;
  const note = q.memberApplied
    ? `Member discount ${tk(q.memberDiscount)} applied`
    : q.memberDiscountOffered > 0
      ? `Your discount is bigger than the member discount (${tk(q.memberDiscountOffered)}), so yours counts`
      : q.memberReason === 'min_order'
        ? `Member discount starts at ${tk(rule.minOrderAmount)}`
        : q.memberReason === 'off'
          ? 'Member discount is switched off'
          : 'No member discount on these medicines';

  const usingPoints = points > 0;
  const projectedBalance = Math.max(0, q.points - q.pointsUsed + q.willEarn);

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-2.5 py-2 space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1 font-bold text-amber-900">
          <Crown className="h-3.5 w-3.5" /> Member
        </span>
        <span className="font-mono font-bold text-amber-900">
          {q.points.toLocaleString('en-IN')} pts
          <span className="font-normal text-amber-700"> = {tk(pointsWorth(q.points, rule))}</span>
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
        <span className="text-amber-800">{note}</span>
        {rule.pointsEnabled && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-mono font-bold shrink-0">
            +{q.willEarn} pt{q.willEarn === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {rule.pointsEnabled && (
        <div className="space-y-1 pt-1 border-t border-amber-200/70">
          <label
            className={`flex items-center justify-between gap-2 text-[11px] select-none ${
              q.maxPoints > 0 ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={usingPoints && q.maxPoints > 0}
                disabled={q.maxPoints <= 0}
                onChange={(e) => onPoints(e.target.checked ? Math.min(q.maxPoints, rule.redeemPoints || q.maxPoints) : 0)}
                className="h-3.5 w-3.5 accent-amber-500 cursor-pointer disabled:cursor-not-allowed"
              />
              Use coin / points? <span className="font-normal text-slate-400">(default off)</span>
            </span>
            {usingPoints && q.pointsDiscount > 0 ? (
              <span className="font-mono font-bold text-emerald-700">−{tk(q.pointsDiscount)}</span>
            ) : q.maxPoints <= 0 ? (
              <span className="text-[10px] text-slate-500">
                {q.points > 0 ? `min ${rule.redeemPoints} pts` : '0 pts available'}
              </span>
            ) : null}
          </label>
          {q.maxPoints > 0 && usingPoints && (
            <div className="flex items-center gap-1.5 text-[11px]">
              <button
                type="button"
                aria-label="Use fewer points"
                disabled={points <= 0}
                onClick={() => onPoints(Math.max(0, points - rule.redeemPoints))}
                className="h-6 w-6 rounded-md border border-amber-300 bg-white flex items-center justify-center cursor-pointer disabled:opacity-40"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="min-w-10 text-center font-mono font-bold">{points}</span>
              <button
                type="button"
                aria-label="Use more points"
                disabled={points >= q.maxPoints}
                onClick={() => onPoints(Math.min(q.maxPoints, points + rule.redeemPoints))}
                className="h-6 w-6 rounded-md border border-amber-300 bg-white flex items-center justify-center cursor-pointer disabled:opacity-40"
              >
                <Plus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onPoints(points === q.maxPoints ? 0 : q.maxPoints)}
                className="ml-auto h-6 px-2 rounded-md bg-amber-500 hover:bg-amber-600 text-white font-bold cursor-pointer"
              >
                {points === q.maxPoints ? 'Use none' : `Max (${q.maxPoints})`}
              </button>
            </div>
          )}
          {q.maxPoints <= 0 && q.points > 0 && (
            <div className="text-[10px] text-slate-500">
              Usable {rule.redeemPoints} pts at a time ({tk(rule.redeemAmount)} off) on bills ≥ {tk(rule.redeemAmount)}.
            </div>
          )}
        </div>
      )}

      {rule.pointsEnabled && (
        <div className="flex items-center justify-between gap-2 text-[10.5px] pt-1 border-t border-amber-200/70">
          <span className="text-slate-600">
            {usingPoints ? `Deducts ${q.pointsUsed} pts` : 'Not using points (adds to balance)'}
          </span>
          <span className="font-mono font-bold text-emerald-800">
            New balance: {projectedBalance.toLocaleString('en-IN')} pts
          </span>
        </div>
      )}
    </div>
  );
};
