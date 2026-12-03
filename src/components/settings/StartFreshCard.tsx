import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import { useAppDispatch } from '../../store/hooks';
import { baseApi } from '../../store/api/baseApi';
import { useGetResetPreviewQuery, useResetPharmacyDataMutation } from '../../store/api/resetApi';

/**
 * Owner-only "start fresh": deletes sales, medicines, customers, suppliers, purchases and expenses,
 * keeps Product Settings and staff logins. Shows exact counts first and needs the word DELETE typed.
 */
export const StartFreshCard: React.FC = () => {
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { data, isFetching, refetch } = useGetResetPreviewQuery(undefined, { skip: !open });
  const [runReset, { isLoading }] = useResetPharmacyDataMutation();
  const p = data?.data;
  const word = p?.confirmWord || 'DELETE';

  const willDelete = p
    ? [
        { label: 'Medicines (stock)', n: p.counts.medicines },
        { label: 'Sales / invoices', n: p.counts.invoices },
        { label: 'Customers', n: p.counts.customers },
        { label: 'Customer due payments', n: p.counts.customerPayments },
        { label: 'Suppliers', n: p.counts.suppliers },
        { label: 'Purchases from suppliers', n: p.counts.purchases },
        { label: 'Supplier payments', n: p.counts.supplierPayments },
        { label: 'Expenses', n: p.counts.expenses },
      ]
    : [];
  const willKeep = p
    ? [
        { label: 'Units', n: p.kept.units },
        { label: 'Categories', n: p.kept.categories },
        { label: 'Generics', n: p.kept.generics },
        { label: 'Racks', n: p.kept.racks },
        { label: 'Dosage rules', n: p.kept.dosageRules },
        { label: 'Packing systems', n: p.kept.packingSystems },
        { label: 'Staff logins', n: p.kept.staff },
      ]
    : [];

  const confirm = async () => {
    setError(null);
    try {
      const res = await runReset({ confirm: typed.trim() }).unwrap();
      setDone(res.message);
      setTyped('');
      // every list in the app is now out of date
      dispatch(baseApi.util.resetApiState());
      refetch();
    } catch (e: any) {
      setError(e?.data?.message || 'Could not delete the data. Nothing was changed.');
    }
  };

  return (
    <div className="bg-white rounded-3xl p-6 border border-rose-200 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-black text-rose-700 flex items-center gap-2">
            <RotateCcw className="h-4 w-4" /> Start fresh — delete all pharmacy data
          </h3>
          <p className="text-[11px] text-slate-500 mt-1 max-w-xl">
            Removes every sale, medicine, customer, supplier, purchase and expense so you can add everything again. Product Settings and staff logins stay.
            <span className="block font-semibold text-rose-600 mt-0.5">This cannot be undone. (একবার মুছলে আর ফেরত আনা যাবে না)</span>
          </p>
        </div>
        {!open && (
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setDone(null);
            }}
            className="h-9 px-4 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" /> Show what will be deleted
          </button>
        )}
      </div>

      {done && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {done}
        </div>
      )}

      {open && (
        <>
          {isFetching && !p ? (
            <div className="py-6 text-center text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin mx-auto" />
            </div>
          ) : p ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-rose-50/70 border border-rose-100 p-4">
                <div className="text-[11px] font-black uppercase tracking-wide text-rose-700 mb-2 flex items-center gap-1.5">
                  <Trash2 className="h-3.5 w-3.5" /> Will be deleted
                </div>
                <ul className="space-y-1">
                  {willDelete.map((r) => (
                    <li key={r.label} className="flex justify-between text-xs">
                      <span className="text-slate-700">{r.label}</span>
                      <b className="font-mono text-rose-700">{r.n.toLocaleString()}</b>
                    </li>
                  ))}
                </ul>
                {!p.onlyPharmacy && (
                  <p className="text-[10.5px] text-slate-500 mt-2">Only medicines bought by this pharmacy are removed (other pharmacies are not touched).</p>
                )}
              </div>
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-4">
                <div className="text-[11px] font-black uppercase tracking-wide text-emerald-700 mb-2 flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5" /> Will be kept
                </div>
                <ul className="space-y-1">
                  {willKeep.map((r) => (
                    <li key={r.label} className="flex justify-between text-xs">
                      <span className="text-slate-700">{r.label}</span>
                      <b className="font-mono text-emerald-700">{r.n.toLocaleString()}</b>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}

          {p && (
            <div className="rounded-2xl border border-rose-200 p-4 space-y-3">
              <label className="block text-xs font-bold text-slate-700">
                Type <span className="font-mono text-rose-700 px-1.5 py-0.5 rounded bg-rose-50">{word}</span> to confirm
              </label>
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={word}
                className="w-full sm:w-64 h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-rose-400"
              />
              {error && (
                <p className="text-[11px] font-semibold text-rose-600 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" /> {error}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={typed.trim() !== word || isLoading}
                  onClick={confirm}
                  className="h-9.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  Delete all this data permanently
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setTyped('');
                    setError(null);
                  }}
                  className="h-9.5 px-4 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default StartFreshCard;
