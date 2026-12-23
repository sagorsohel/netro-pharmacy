import React from 'react';
import { Coins, Loader2, Lock, Percent, Pill, ShieldCheck } from 'lucide-react';
import { useGetMembershipSettingsQuery } from '../../store/api/membershipApi';

const tk = (n: number) => `৳${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** Read-only view of the hospital admin's membership discount & points rules (main branch). */
export const MembershipRulesCard: React.FC = () => {
  const { data: s, isLoading, isError } = useGetMembershipSettingsQuery();

  if (isLoading) {
    return (
      <div className="bg-white rounded-3xl border border-slate-100 p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-600" /> Loading membership &amp; points rules…
      </div>
    );
  }

  if (isError || !s) {
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-4 text-xs font-semibold">
        Could not load membership &amp; points rules. Please try again.
      </div>
    );
  }

  const exampleBill = 1500;
  const getsDiscount = s.discountEnabled && exampleBill >= s.minOrderAmount;
  const discountAmt = getsDiscount ? (exampleBill * s.discountPercent) / 100 : 0;
  const earnedPts =
    s.pointsEnabled && s.earnPerAmount > 0
      ? Math.floor((exampleBill - discountAmt) / s.earnPerAmount) * s.earnPoints
      : 0;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 flex items-center gap-2.5 text-xs text-amber-900">
        <Lock className="h-4 w-4 text-amber-600 shrink-0" />
        <div>
          <span className="font-bold">Read-only view:</span> এই মেম্বারশিপ ছাড় ও পয়েন্টের নিয়মগুলো শুধু <b>Hospital Admin</b> পরিবর্তন করতে পারবেন। এখানে শুধু বর্তমান নিয়ম দেখা যাবে।
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Member Discount */}
        <section className="bg-white rounded-3xl border border-slate-100 p-5 space-y-3 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-black text-dark flex items-center gap-2">
              <Percent className="h-4 w-4 text-emerald-600" /> Member Discount · ছাড়
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                s.discountEnabled
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              {s.discountEnabled ? 'ON' : 'OFF'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="block text-[10.5px] text-slate-500">ওষুধে ছাড়</span>
              <span className="block mt-0.5 text-lg font-black font-mono text-emerald-700">{s.discountPercent}%</span>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="block text-[10.5px] text-slate-500">কমপক্ষে অর্ডার</span>
              <span className="block mt-0.5 text-lg font-black font-mono text-dark">{tk(s.minOrderAmount)}</span>
            </div>
          </div>
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            {s.protectCost
              ? 'কেনা দামের নিচে কখনো মেম্বার ছাড় দেওয়া হবে না।'
              : 'Cost protection বন্ধ আছে।'}
          </div>
        </section>

        {/* Points */}
        <section className="bg-white rounded-3xl border border-slate-100 p-5 space-y-3 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-black text-dark flex items-center gap-2">
              <Coins className="h-4 w-4 text-amber-500" /> Points · পয়েন্ট
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                s.pointsEnabled
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              {s.pointsEnabled ? 'ON' : 'OFF'}
            </span>
          </div>
          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
              <span className="text-slate-600">পয়েন্ট আয় (Earn rate)</span>
              <span className="font-mono font-bold text-dark">
                প্রতি {tk(s.earnPerAmount)} → {s.earnPoints} pt{s.earnPoints === 1 ? '' : 's'}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-100 flex items-center justify-between gap-2">
              <span className="text-amber-900">পয়েন্ট খরচ (Redeem rate)</span>
              <span className="font-mono font-bold text-amber-900">
                {s.redeemPoints} pts = {tk(s.redeemAmount)} ছাড়
              </span>
            </div>
          </div>
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <Pill className="h-3.5 w-3.5 text-sky-600 shrink-0" />
            ওষুধ শেষ হওয়ার {s.refillDays} দিন আগে রিফিল নোটিফিকেশন যাবে।
          </div>
        </section>
      </div>

      {/* Example + audit */}
      <div className="rounded-3xl bg-emerald-50 border border-emerald-100 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-950">
        <div className="space-y-0.5">
          <div className="font-black">উদাহরণ: {tk(exampleBill)} টাকার ওষুধ</div>
          <div>
            {getsDiscount
              ? `মেম্বার ছাড় ${tk(discountAmt)} · দিতে হবে ${tk(exampleBill - discountAmt)}`
              : `ন্যূনতম ${tk(s.minOrderAmount)} না হওয়ায় মেম্বার ছাড় নেই`}
            {s.pointsEnabled ? ` · পয়েন্ট পাবে: ${earnedPts}` : ''}
          </div>
        </div>
        {(s.updatedByName || s.updatedAt) && (
          <div className="text-[11px] text-emerald-800/80 shrink-0">
            Last updated{s.updatedByName ? ` by ${s.updatedByName}` : ''}
            {s.updatedAt ? ` · ${new Date(s.updatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}
          </div>
        )}
      </div>
    </div>
  );
};
