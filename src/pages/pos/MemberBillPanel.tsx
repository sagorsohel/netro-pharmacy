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

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-2.5 py-1.5 space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1 font-bold text-amber-900">
          <Crown className="h-3.5 w-3.5" /> Member
        </span>
        <span className="font-mono font-bold text-amber-900">
          {q.points.toLocaleString('en-IN')} points
          <span className="font-normal text-amber-700"> = {tk(pointsWorth(q.points, rule))}</span>
        </span>
      </div>
      <div className="text-[10.5px] text-amber-800">
        {note}
        {q.willEarn > 0 && ` · earns ${q.willEarn} point${q.willEarn === 1 ? '' : 's'}`}
      </div>
      {q.maxPoints > 0 ? (
        <div className="flex items-center gap-1.5 text-[11px]">
          <span className="text-slate-600">Use points</span>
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
            {points === q.maxPoints ? 'Use none' : `Use ${q.maxPoints}`}
          </button>
        </div>
      ) : rule.pointsEnabled && q.points > 0 ? (
        <div className="text-[10.5px] text-slate-500">
          Points can be used {rule.redeemPoints} at a time ({tk(rule.redeemAmount)} off), on a bill of {tk(rule.redeemAmount)} or more.
        </div>
      ) : null}
    </div>
  );
};
