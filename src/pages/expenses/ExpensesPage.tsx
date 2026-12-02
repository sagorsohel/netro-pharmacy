import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Edit2, FileText, Loader2, Paperclip, Plus, Receipt, Search, Trash2, TrendingUp, Wallet, X } from 'lucide-react';
import {
  useCreateExpenseMutation,
  useDeleteExpenseMutation,
  useGetExpensesQuery,
  useUpdateExpenseMutation,
  type PharmacyExpense,
} from '../../store/api/expenseApi';
import type { UploadedFile } from '../../store/api/uploadApi';
import { Pagination } from '../../components/common/Pagination';
import { DeleteConfirmModal } from '../../components/common/DeleteConfirmModal';
import { DocumentUploadField } from '../../components/common/DocumentUploadField';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';

const DEFAULT_CATEGORIES = [
  'Rent',
  'Salary',
  'Electricity',
  'Internet & Phone',
  'Transport',
  'Repair & Maintenance',
  'Cleaning',
  'Marketing',
  'Tax & Licence',
  'Expired / Damaged Stock',
  'Other',
];
const PAYMENT_METHODS = ['Cash', 'bKash', 'Nagad', 'Bank Transfer', 'Cheque', 'Card'];

type Preset = 'today' | '7d' | 'month' | 'lastMonth' | 'year' | 'all' | 'custom';
const PRESETS: { id: Preset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 days' },
  { id: 'month', label: 'This month' },
  { id: 'lastMonth', label: 'Last month' },
  { id: 'year', label: 'This year' },
  { id: 'all', label: 'All time' },
  { id: 'custom', label: 'Custom' },
];

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const rangeFor = (preset: Preset, from: string, to: string): { fromDate?: string; toDate?: string } => {
  const t = new Date();
  const today = ymd(t);
  switch (preset) {
    case 'today':
      return { fromDate: today, toDate: today };
    case '7d':
      return { fromDate: ymd(new Date(t.getFullYear(), t.getMonth(), t.getDate() - 6)), toDate: today };
    case 'month':
      return { fromDate: ymd(new Date(t.getFullYear(), t.getMonth(), 1)), toDate: today };
    case 'lastMonth':
      return { fromDate: ymd(new Date(t.getFullYear(), t.getMonth() - 1, 1)), toDate: ymd(new Date(t.getFullYear(), t.getMonth(), 0)) };
    case 'year':
      return { fromDate: ymd(new Date(t.getFullYear(), 0, 1)), toDate: today };
    case 'custom':
      return { fromDate: from, toDate: to };
    default:
      return {};
  }
};

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const tk = (v: unknown) => `৳${n(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const inputCls =
  'w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-[13px] text-dark placeholder:text-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-hidden';

// ---------------- Add / edit window ----------------
const ExpenseFormModal: React.FC<{
  open: boolean;
  expense: PharmacyExpense | null;
  categories: string[];
  onClose: () => void;
  onSaved: (msg: string) => void;
}> = ({ open, expense, categories, onClose, onSaved }) => {
  const [createExpense, { isLoading: creating }] = useCreateExpenseMutation();
  const [updateExpense, { isLoading: updating }] = useUpdateExpenseMutation();
  const saving = creating || updating;

  const [expenseDate, setExpenseDate] = useState(ymd(new Date()));
  const [category, setCategory] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [note, setNote] = useState('');
  const [documents, setDocuments] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const known = expense ? categories.includes(expense.category) : true;
    setExpenseDate(expense?.expenseDate || ymd(new Date()));
    setCategory(expense ? (known ? expense.category : '__custom__') : '');
    setCustomCategory(expense && !known ? expense.category : '');
    setTitle(expense?.title || '');
    setAmount(expense ? String(n(expense.amount)) : '');
    setPaymentMethod(expense?.paymentMethod || 'Cash');
    setNote(expense?.note || '');
    setDocuments(Array.isArray(expense?.documents) ? expense!.documents! : []);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, expense?.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !saving && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const finalCategory = category === '__custom__' ? customCategory.trim() : category;
    if (uploading) return setError('Please wait — files are still uploading.');
    if (!finalCategory) return setError('Choose a category.');
    if (!title.trim()) return setError('Write what the expense was for.');
    if (!(n(amount) > 0)) return setError('Amount must be more than 0.');
    if (!expenseDate) return setError('Choose the date.');
    const payload = {
      expenseDate,
      category: finalCategory,
      title: title.trim(),
      amount: n(amount),
      paymentMethod,
      note: note.trim(),
      documents,
    };
    try {
      if (expense) await updateExpense({ id: expense.id, data: payload }).unwrap();
      else await createExpense(payload).unwrap();
      onSaved(expense ? 'Expense updated.' : 'Expense added.');
      onClose();
    } catch (err: any) {
      setError(err?.data?.message || 'Could not save the expense.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={() => !saving && onClose()} />
      <form onSubmit={submit} className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-slate-100 text-dark">
        <div className="sticky top-0 z-10 bg-white flex items-center justify-between px-6 pt-5 pb-4 border-b border-slate-100">
          <h2 className="text-base font-black flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" /> {expense ? 'Edit expense' : 'Add expense'} <span className="text-xs font-semibold text-slate-400">(খরচ)</span>
          </h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-dark hover:bg-slate-100 cursor-pointer" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 text-xs font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">Category *</span>
              <Select value={category || undefined} onValueChange={setCategory}>
                <SelectTrigger className="h-10 text-[13px] font-medium">
                  <SelectValue placeholder="Choose category…" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                  <SelectItem value="__custom__">+ New category…</SelectItem>
                </SelectContent>
              </Select>
              {category === '__custom__' && (
                <input className={`${inputCls} mt-2`} value={customCategory} onChange={(e) => setCustomCategory(e.target.value)} placeholder="Category name" maxLength={80} autoFocus />
              )}
            </div>
            <label className="block">
              <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">Date *</span>
              <input type="date" className={inputCls} value={expenseDate} max={ymd(new Date())} onChange={(e) => setExpenseDate(e.target.value)} />
            </label>
          </div>
          <label className="block">
            <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">What for *</span>
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. December shop rent, DESCO electricity bill" maxLength={200} />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">Amount (৳) *</span>
              <input type="number" min={0} step="0.01" className={`${inputCls} font-mono`} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
            </label>
            <div>
              <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">Paid by</span>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger className="h-10 text-[13px] font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <label className="block">
            <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">Note (optional)</span>
            <textarea
              className={`${inputCls} h-20 py-2 resize-none`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Any details…"
              maxLength={1000}
            />
          </label>
          <DocumentUploadField
            kind="expense"
            label={
              <>
                Documents <span className="font-normal text-slate-400">(optional — bill, receipt, voucher… up to 10)</span>
              </>
            }
            documents={documents}
            onChange={setDocuments}
            onUploadingChange={setUploading}
            minHeight={110}
            emptyHint="Photo of the bill, PDF receipt…"
          />
        </div>

        <div className="sticky bottom-0 bg-white border-t border-slate-100 px-6 py-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || uploading}
            className="px-5 h-10 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {saving || uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {uploading ? 'Uploading files…' : expense ? 'Save changes' : 'Add expense'}
          </button>
        </div>
      </form>
    </div>
  );
};

// ---------------- Page ----------------
export const ExpensesPage: React.FC = () => {
  const [preset, setPreset] = useState<Preset>('month');
  const [customFrom, setCustomFrom] = useState(ymd(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [customTo, setCustomTo] = useState(ymd(new Date()));
  const [category, setCategory] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PharmacyExpense | null>(null);
  const [deleting, setDeleting] = useState<PharmacyExpense | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => clearTimeout(t);
  }, [searchInput]);
  useEffect(() => setPage(1), [preset, customFrom, customTo, category, search, limit]);

  const range = rangeFor(preset, customFrom, customTo);
  const { data, isLoading, isFetching, isError } = useGetExpensesQuery({ ...range, category: category || undefined, search: search || undefined, page, limit });
  const [deleteExpense, { isLoading: deletingBusy }] = useDeleteExpenseMutation();

  const expenses = data?.data || [];
  const summary = data?.summary;
  const pagination = data?.pagination || { total: 0, page: 1, limit, totalPages: 1 };
  const categories = useMemo(() => {
    const set = new Set([...(data?.categories || DEFAULT_CATEGORIES), ...(summary?.byCategory.map((c) => c.category) || [])]);
    return [...set];
  }, [data?.categories, summary?.byCategory]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  const topCategory = summary?.byCategory?.[0];

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-16 text-dark">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <Wallet className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-black tracking-tight">Expenses</h1>
            <p className="text-xs text-slate-500">খরচ — rent, salary, bills… these are taken out of your profit.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            to="/profit-loss"
            className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-primary"
          >
            <TrendingUp className="h-4 w-4" /> Profit & Loss
          </Link>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add expense
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-3xl border border-slate-100 p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5 items-center">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                preset === p.id ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-200 hover:border-primary/50'
              }`}
            >
              {p.label}
            </button>
          ))}
          {preset === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input type="date" value={customFrom} max={customTo} onChange={(e) => e.target.value && setCustomFrom(e.target.value)} className="h-9 px-2.5 rounded-xl border border-slate-200 text-xs" />
              <span className="text-xs text-slate-400">to</span>
              <input type="date" value={customTo} min={customFrom} onChange={(e) => e.target.value && setCustomTo(e.target.value)} className="h-9 px-2.5 rounded-xl border border-slate-200 text-xs" />
            </div>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_220px] gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input className={`${inputCls} pl-9`} value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search expenses or notes" />
          </div>
          <Select value={category || 'all'} onValueChange={(v) => setCategory(v === 'all' ? '' : v)}>
            <SelectTrigger className="h-10">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_2fr] gap-3">
        <div className="bg-white rounded-3xl border border-slate-100 p-5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Total expenses</div>
          <div className="text-3xl font-black font-mono mt-1 text-rose-600">{tk(summary?.total)}</div>
          <div className="text-xs text-slate-500 mt-1">
            {summary?.count ?? 0} entries{topCategory ? ` · most on ${topCategory.category}` : ''}
          </div>
        </div>
        <div className="bg-white rounded-3xl border border-slate-100 p-5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-3">By category</div>
          {summary?.byCategory?.length ? (
            <div className="space-y-2">
              {summary.byCategory.slice(0, 5).map((c) => (
                <button key={c.category} type="button" onClick={() => setCategory(c.category)} className="w-full text-left group cursor-pointer">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold group-hover:text-primary">{c.category}</span>
                    <span className="font-mono">{tk(c.total)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 mt-1 overflow-hidden">
                    <div className="h-full rounded-full bg-rose-400" style={{ width: `${Math.max(3, (c.total / (summary.total || 1)) * 100)}%` }} />
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No expenses in this period.</p>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[760px]">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="text-left font-semibold px-5 py-3">Date</th>
                <th className="text-left font-semibold px-4 py-3">Expense</th>
                <th className="text-left font-semibold px-4 py-3">Category</th>
                <th className="text-left font-semibold px-4 py-3">Paid by</th>
                <th className="text-left font-semibold px-4 py-3">Files</th>
                <th className="text-right font-semibold px-4 py-3">Amount</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className={isFetching ? 'opacity-60' : ''}>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-slate-400">
                    <Loader2 className="h-5 w-5 animate-spin inline" />
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-rose-600">
                    Could not load expenses.
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center">
                    <Receipt className="h-6 w-6 text-slate-300 mx-auto mb-2" />
                    <div className="text-sm font-semibold">No expenses here</div>
                    <div className="text-xs text-slate-500 mt-1">Add rent, salaries or bills so your profit is correct.</div>
                  </td>
                </tr>
              ) : (
                expenses.map((e) => {
                  const docs = Array.isArray(e.documents) ? e.documents : [];
                  return (
                    <tr key={e.id} className="border-t border-slate-100 hover:bg-slate-50/60 align-top">
                      <td className="px-5 py-3 font-semibold whitespace-nowrap">{fmtDate(e.expenseDate)}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{e.title}</div>
                        {e.note && <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{e.note}</div>}
                        {e.createdBy && <div className="text-[10px] text-slate-400 mt-0.5">by {e.createdBy}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10.5px] font-semibold">{e.category}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{e.paymentMethod || '—'}</td>
                      <td className="px-4 py-3">
                        {docs.length === 0 ? (
                          <span className="text-slate-300">—</span>
                        ) : (
                          <div className="space-y-1">
                            {docs.slice(0, 3).map((d, i) => (
                              <a key={i} href={d.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-primary hover:underline max-w-[160px]">
                                <FileText className="h-3 w-3 shrink-0" />
                                <span className="truncate">{d.name}</span>
                              </a>
                            ))}
                            {docs.length > 3 && (
                              <span className="text-[10.5px] text-slate-400 inline-flex items-center gap-1">
                                <Paperclip className="h-3 w-3" />+{docs.length - 3} more
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-rose-600 whitespace-nowrap">{tk(e.amount)}</td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(e);
                              setFormOpen(true);
                            }}
                            title="Edit"
                            className="h-8 w-8 rounded-xl border border-slate-200 text-slate-600 hover:text-primary flex items-center justify-center cursor-pointer"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(e)}
                            title="Delete"
                            className="h-8 w-8 rounded-xl border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          itemsPerPage={limit}
          noun="expenses"
          onPageChange={setPage}
          onLimitChange={setLimit}
          limits={[10, 20, 50]}
        />
      </div>

      <ExpenseFormModal open={formOpen} expense={editing} categories={categories} onClose={() => setFormOpen(false)} onSaved={showToast} />

      <DeleteConfirmModal
        isOpen={Boolean(deleting)}
        title="Delete expense"
        itemName={deleting ? `${deleting.title} (${tk(deleting.amount)})` : undefined}
        isLoading={deletingBusy}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteExpense(deleting.id).unwrap();
            showToast('Expense deleted.');
          } catch (err: any) {
            showToast(err?.data?.message || 'Could not delete.');
          }
          setDeleting(null);
        }}
        onCancel={() => setDeleting(null)}
      />

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl bg-dark text-white text-xs font-semibold shadow-xl">{toast}</div>
      )}
    </div>
  );
};

export default ExpensesPage;
