import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  HandCoins,
  History,
  Loader2,
  MapPin,
  Phone,
  Printer,
  ShoppingBag,
  ShoppingCart,
  Wallet,
  X,
} from 'lucide-react';
import {
  useGetCustomerHistoryQuery,
  useSettleCustomerDueMutation,
  type CustomerHistory,
  type CustomerPayment,
} from '../../store/api/customerApi';
import { useAppSelector } from '../../store/hooks';
import { MembershipCard } from '../../components/customers/MembershipCard';
import { RemindersCard } from '../../components/customers/RemindersCard';
import { canAccess } from '../../lib/permissions';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const tk = (v: unknown) => `৳${n(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDateTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—';
const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const localYmd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

const METHODS = ['Cash', 'bKash', 'Nagad', 'Card', 'Bank Transfer'];

/** Small printable receipt for a due payment */
const printPaymentReceipt = (customer: CustomerHistory['customer'], p: CustomerPayment, dueLeft: number, pharmacyName?: string) => {
  const rows = (p.allocations || [])
    .map((a) => `<tr><td>${esc(a.invoiceNo)}</td><td style="text-align:right">৳${n(a.amount).toFixed(2)}</td></tr>`)
    .join('');
  const html = `<!doctype html><html><head><title>${esc(p.receiptNo)}</title><style>
    body{font-family:Arial,sans-serif;width:300px;margin:12px auto;font-size:12px;color:#111}
    h2{margin:0;font-size:15px;text-align:center} .muted{color:#64748b} table{width:100%;border-collapse:collapse;margin-top:8px}
    td{padding:3px 0;border-bottom:1px dashed #cbd5e1} .big{font-size:18px;font-weight:800;text-align:center;margin:10px 0}
    .row{display:flex;justify-content:space-between;margin:2px 0}
  </style></head><body>
    <h2>${esc(pharmacyName || 'Pharmacy')}</h2>
    <div class="muted" style="text-align:center">Due payment receipt</div>
    <hr/>
    <div class="row"><span>Receipt</span><b>${esc(p.receiptNo)}</b></div>
    <div class="row"><span>Date</span><span>${esc(fmtDate(p.paymentDate))}</span></div>
    <div class="row"><span>Customer</span><span>${esc(customer.name)}</span></div>
    <div class="row"><span>Phone</span><span>${esc(customer.phone)}</span></div>
    <div class="row"><span>Method</span><span>${esc(p.paymentMethod || 'Cash')}</span></div>
    <div class="big">Received ৳${n(p.amount).toFixed(2)}</div>
    <table><tr><td class="muted">Invoice</td><td class="muted" style="text-align:right">Settled</td></tr>${rows}</table>
    <div class="row" style="margin-top:8px"><span>Due left</span><b>৳${dueLeft.toFixed(2)}</b></div>
    ${p.createdByName ? `<div class="row"><span>Received by</span><span>${esc(p.createdByName)}</span></div>` : ''}
    <p class="muted" style="text-align:center;margin-top:14px">Thank you</p>
    <script>window.onload=()=>setTimeout(()=>window.print(),200)</script>
  </body></html>`;
  const w = window.open('', '_blank', 'width=420,height=640');
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
};

// ---------------- Settle due window ----------------
const SettleDueModal: React.FC<{
  open: boolean;
  data: CustomerHistory;
  presetInvoiceId?: string;
  onClose: () => void;
  onDone: (msg: string, payment: CustomerPayment, dueLeft: number) => void;
}> = ({ open, data, presetInvoiceId, onClose, onDone }) => {
  const [settle, { isLoading }] = useSettleCustomerDueMutation();
  const openInvoices = useMemo(() => data.sales.filter((s) => s.due > 0).slice().reverse(), [data.sales]); // oldest first
  const [invoiceId, setInvoiceId] = useState('all');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('Cash');
  const [date, setDate] = useState(localYmd());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const maxDue = invoiceId === 'all' ? data.summary.due : n(openInvoices.find((i) => i.id === invoiceId)?.due);

  useEffect(() => {
    if (!open) return;
    const inv = presetInvoiceId && openInvoices.find((i) => i.id === presetInvoiceId) ? presetInvoiceId : 'all';
    setInvoiceId(inv);
    setAmount((inv === 'all' ? data.summary.due : n(openInvoices.find((i) => i.id === inv)?.due)).toFixed(2));
    setMethod('Cash');
    setDate(localYmd());
    setNote('');
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, presetInvoiceId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !isLoading && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isLoading, onClose]);

  if (!open) return null;
  const amt = n(amount);

  // preview: how this money is shared over the oldest dues
  const preview: { invoiceNo: string; take: number; due: number }[] = [];
  let left = amt;
  for (const inv of invoiceId === 'all' ? openInvoices : openInvoices.filter((i) => i.id === invoiceId)) {
    if (left <= 0) break;
    const take = Math.min(left, inv.due);
    preview.push({ invoiceNo: inv.invoiceNo, take, due: inv.due });
    left -= take;
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!(amt > 0)) return setError('Enter the amount received.');
    if (amt > maxDue + 0.001) return setError(`Amount is more than the due (${tk(maxDue)}).`);
    try {
      const res = await settle({
        id: data.customer.id,
        data: { amount: Number(amt.toFixed(2)), paymentMethod: method, paymentDate: date, note: note.trim() || undefined, invoiceId: invoiceId === 'all' ? undefined : invoiceId },
      }).unwrap();
      onDone(res.message, res.data.payment, res.data.dueLeft);
      onClose();
    } catch (err: any) {
      setError(err?.data?.message || 'Could not save the payment.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={() => !isLoading && onClose()} />
      <form onSubmit={submit} className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-slate-100 text-dark">
        <div className="sticky top-0 bg-white flex items-center justify-between px-6 pt-5 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-black flex items-center gap-2">
              <HandCoins className="h-5 w-5 text-primary" /> Settle due (বাকি আদায়)
            </h2>
            <p className="text-[11px] text-slate-500">
              {data.customer.name} owes <b className="text-rose-600">{tk(data.summary.due)}</b>
            </p>
          </div>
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
          <div>
            <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">Pay towards</span>
            <Select
              value={invoiceId}
              onValueChange={(v) => {
                setInvoiceId(v);
                setAmount((v === 'all' ? data.summary.due : n(openInvoices.find((i) => i.id === v)?.due)).toFixed(2));
              }}
            >
              <SelectTrigger className="h-10 text-[13px] font-medium">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All dues — oldest first ({tk(data.summary.due)})</SelectItem>
                {openInvoices.map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.invoiceNo} · {fmtDate(i.createdAt)} · due {tk(i.due)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">Amount received (৳)</span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                autoFocus
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-[13px] font-mono focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-hidden"
              />
              <span className="flex gap-3 text-[10.5px] mt-1">
                <button type="button" className="text-primary font-semibold cursor-pointer" onClick={() => setAmount(maxDue.toFixed(2))}>
                  Full due
                </button>
                <button type="button" className="text-slate-500 font-semibold cursor-pointer" onClick={() => setAmount((maxDue / 2).toFixed(2))}>
                  Half
                </button>
              </span>
            </label>
            <div>
              <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">Received by</span>
              <Select value={method} onValueChange={setMethod}>
                <SelectTrigger className="h-10 text-[13px] font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {METHODS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="block">
              <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">Date</span>
              <input
                type="date"
                value={date}
                max={localYmd()}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-[13px]"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">Note (optional)</span>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                placeholder="e.g. paid by son"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-[13px]"
              />
            </label>
          </div>
          {amt > 0 && preview.length > 0 && (
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3 text-[11.5px] space-y-1">
              <div className="font-semibold text-slate-600">This payment will clear:</div>
              {preview.map((p) => (
                <div key={p.invoiceNo} className="flex justify-between font-mono">
                  <span>{p.invoiceNo}</span>
                  <span>
                    {tk(p.take)} {p.take >= p.due - 0.001 ? <span className="text-emerald-600">✓ fully paid</span> : <span className="text-slate-400">of {tk(p.due)}</span>}
                  </span>
                </div>
              ))}
              <div className="flex justify-between pt-1 border-t border-slate-200 font-semibold">
                <span>Due left after this</span>
                <span className="font-mono text-rose-600">{tk(Math.max(0, data.summary.due - amt))}</span>
              </div>
            </div>
          )}
        </div>
        <div className="sticky bottom-0 bg-white border-t border-slate-100 px-6 py-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isLoading} className="px-4 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer">
            Cancel
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="px-5 h-10 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            Receive {amt > 0 ? tk(amt) : ''}
          </button>
        </div>
      </form>
    </div>
  );
};

// ---------------- Page ----------------
type Tab = 'timeline' | 'purchases' | 'payments';

export const CustomerDetailsPage: React.FC = () => {
  const { id = '' } = useParams();
  const { pharmacy, user } = useAppSelector((s) => s.auth);
  const { data, isLoading, isError } = useGetCustomerHistoryQuery(id, { skip: !id });
  const h = data?.data;
  const [tab, setTab] = useState<Tab>('timeline');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [settleOpen, setSettleOpen] = useState(false);
  const [presetInvoice, setPresetInvoice] = useState<string | undefined>();
  const [toast, setToast] = useState<{ msg: string; payment: CustomerPayment; dueLeft: number } | null>(null);

  if (isLoading) {
    return (
      <div className="h-64 flex items-center justify-center text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  if (isError || !h) {
    return (
      <div className="max-w-xl mx-auto mt-16 text-center space-y-3">
        <AlertTriangle className="h-8 w-8 text-rose-500 mx-auto" />
        <p className="text-sm font-semibold">Customer not found.</p>
        <Link to="/customers" className="text-primary text-xs font-semibold hover:underline">
          Back to customers
        </Link>
      </div>
    );
  }

  const c = h.customer;
  const s = h.summary;
  const openSettle = (invoiceId?: string) => {
    setPresetInvoice(invoiceId);
    setSettleOpen(true);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-16 text-dark">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/customers" className="h-10 w-10 shrink-0 rounded-2xl bg-white border border-slate-100 text-slate-500 hover:text-dark flex items-center justify-center shadow-xs">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <span className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center text-lg font-black shrink-0">
            {c.name.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-black tracking-tight truncate">{c.name}</h1>
            <p className="text-xs text-slate-500 flex flex-wrap gap-x-3">
              <span>
                <Phone className="h-3 w-3 inline -mt-0.5" /> {c.phone}
              </span>
              <span className="font-mono">{c.customerCode}</span>
              {c.address && (
                <span>
                  <MapPin className="h-3 w-3 inline -mt-0.5" /> {c.address}
                </span>
              )}
              <span>customer since {fmtDate(c.createdAt)}</span>
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            to={`/pos?phone=${encodeURIComponent(c.phone)}`}
            className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-primary"
          >
            <ShoppingCart className="h-4 w-4" /> New sale
          </Link>
          {s.due > 0 && (
            <button
              type="button"
              onClick={() => openSettle()}
              className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold cursor-pointer"
            >
              <HandCoins className="h-4 w-4" /> Settle due {tk(s.due)}
            </button>
          )}
        </div>
      </div>

      {/* Money summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-3xl border border-slate-100 p-4">
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <ShoppingBag className="h-3.5 w-3.5 text-primary" /> Total bought
          </div>
          <div className="text-xl font-black font-mono mt-1">{tk(s.bought)}</div>
          <div className="text-[10.5px] text-slate-500">
            {s.invoices} invoices · last {fmtDate(s.lastPurchaseAt)}
          </div>
        </div>
        <div className="bg-white rounded-3xl border border-slate-100 p-4">
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <Wallet className="h-3.5 w-3.5 text-emerald-600" /> Paid
          </div>
          <div className="text-xl font-black font-mono mt-1 text-emerald-700">{tk(s.paid)}</div>
          <div className="text-[10.5px] text-slate-500">incl. {tk(s.settledTotal)} settled later</div>
        </div>
        <div className={`rounded-3xl border p-4 ${s.due > 0 ? 'bg-rose-50 border-rose-100' : 'bg-emerald-50 border-emerald-100'}`}>
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <HandCoins className="h-3.5 w-3.5 text-rose-500" /> Due now (বাকি)
          </div>
          <div className={`text-xl font-black font-mono mt-1 ${s.due > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{tk(s.due)}</div>
          <div className="text-[10.5px] text-slate-500">{s.due > 0 ? 'still to collect' : 'nothing owed'}</div>
        </div>
        <div className="bg-white rounded-3xl border border-slate-100 p-4">
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <History className="h-3.5 w-3.5 text-amber-500" /> Due history
          </div>
          <div className="text-xl font-black font-mono mt-1">{tk(s.dueTakenTotal)}</div>
          <div className="text-[10.5px] text-slate-500">
            taken in total · {s.payments} payments back
          </div>
        </div>
      </div>

      {/* App membership (customer app login) */}
      <MembershipCard customerId={c.id} name={c.name} phone={c.phone} canEdit={canAccess(user, 'customers')} />

      {/* Medicine reminders: only the main branch sets them */}
      {pharmacy?.isMainBranch && <RemindersCard customerId={c.id} name={c.name} canEdit={canAccess(user, 'customers')} />}

      {s.unrecordedDueInvoices > 0 && (
        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-100 text-amber-800 text-[11px] flex gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {s.unrecordedDueInvoices} older invoice(s) were saved as "Partial" before the paid amount was recorded, so their due is not counted here.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-5 items-start">
        <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden min-w-0">
          {/* Tabs */}
          <div className="flex gap-1 p-2 border-b border-slate-100 text-xs font-semibold">
            {(
              [
                ['timeline', `Full history (${h.timeline.length})`],
                ['purchases', `Purchases (${h.sales.length})`],
                ['payments', `Due payments (${h.payments.length})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`px-3.5 py-2 rounded-xl cursor-pointer ${tab === k ? 'bg-primary/10 text-primary' : 'text-slate-500 hover:bg-slate-50'}`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Timeline */}
          {tab === 'timeline' &&
            (h.timeline.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">No purchases yet.</p>
            ) : (
              <div className="p-5">
                <ol className="relative border-l-2 border-slate-100 ml-3 space-y-5">
                  {h.timeline.map((t, i) => (
                    <li key={i} className="ml-6">
                      <span
                        className={`absolute -left-[13px] h-6 w-6 rounded-full flex items-center justify-center ring-4 ring-white ${
                          t.type === 'PAYMENT' ? 'bg-emerald-100 text-emerald-700' : t.dueAdded > 0 ? 'bg-rose-100 text-rose-600' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {t.type === 'PAYMENT' ? <ArrowDownLeft className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                      </span>
                      {t.type === 'SALE' ? (
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold">
                              Bought {t.itemsCount} item{t.itemsCount === 1 ? '' : 's'} ·{' '}
                              <Link to={`/invoices/${t.invoiceId}`} className="font-mono text-primary hover:underline">
                                {t.invoiceNo}
                              </Link>
                            </div>
                            <div className="text-[10.5px] text-slate-400">
                              {fmtDateTime(t.date)}
                              {t.sellerName ? ` · sold by ${t.sellerName}` : ''}
                            </div>
                            <div className="text-[11px] text-slate-600 mt-0.5">
                              Total {tk(t.total)} · paid {tk(t.paid)}
                              {t.dueAdded > 0 && <b className="text-rose-600"> · due taken {tk(t.dueAdded)}</b>}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-[10px] text-slate-400">due balance</div>
                            <div className={`font-mono font-bold text-xs ${t.balance > 0 ? 'text-rose-600' : 'text-slate-400'}`}>{tk(t.balance)}</div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-emerald-700">
                              Paid due {tk(t.amount)} <span className="font-normal text-slate-500">by {t.paymentMethod || 'Cash'}</span>
                            </div>
                            <div className="text-[10.5px] text-slate-400">
                              {fmtDate(t.paymentDate)} · {t.receiptNo}
                              {t.createdByName ? ` · received by ${t.createdByName}` : ''}
                            </div>
                            <div className="text-[10.5px] text-slate-500 mt-0.5">
                              for {t.allocations.map((a) => `${a.invoiceNo} (${tk(a.amount)})`).join(', ')}
                              {t.note ? ` — ${t.note}` : ''}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-[10px] text-slate-400">due balance</div>
                            <div className={`font-mono font-bold text-xs ${t.balance > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{tk(t.balance)}</div>
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            ))}

          {/* Purchases */}
          {tab === 'purchases' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[640px]">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="w-8" />
                    <th className="text-left font-semibold px-3 py-2.5">Date / invoice</th>
                    <th className="text-right font-semibold px-3 py-2.5">Total</th>
                    <th className="text-right font-semibold px-3 py-2.5">Paid</th>
                    <th className="text-right font-semibold px-3 py-2.5">Due</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {h.sales.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        No purchases yet.
                      </td>
                    </tr>
                  )}
                  {h.sales.map((sale) => {
                    const isOpen = !!open[sale.id];
                    return (
                      <React.Fragment key={sale.id}>
                        <tr className="border-t border-slate-100 hover:bg-slate-50/60 cursor-pointer" onClick={() => setOpen((o) => ({ ...o, [sale.id]: !o[sale.id] }))}>
                          <td className="pl-4 text-slate-400">{isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</td>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold">{fmtDateTime(sale.createdAt)}</div>
                            <div className="text-[10.5px] text-slate-400 font-mono">
                              {sale.invoiceNo} · {sale.items.length} items{sale.sellerName ? ` · ${sale.sellerName}` : ''}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold">{tk(sale.total)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-emerald-700">{tk(sale.paid)}</td>
                          <td className={`px-3 py-2.5 text-right font-mono font-bold ${sale.due > 0 ? 'text-rose-600' : 'text-slate-300'}`}>
                            {sale.dueRecorded ? tk(sale.due) : <span className="text-amber-600 font-normal text-[10px]">not recorded</span>}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {sale.due > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openSettle(sale.id);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-[10.5px] font-bold hover:bg-rose-100 cursor-pointer"
                              >
                                Settle
                              </button>
                            )}
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-slate-50/70">
                            <td />
                            <td colSpan={5} className="px-3 pb-3 pt-1">
                              <table className="w-full text-[11.5px] bg-white rounded-xl border border-slate-100">
                                <thead className="text-slate-400">
                                  <tr>
                                    <th className="text-left font-semibold px-3 py-2">Medicine</th>
                                    <th className="text-right font-semibold px-3 py-2">Qty</th>
                                    <th className="text-right font-semibold px-3 py-2">Rate</th>
                                    <th className="text-right font-semibold px-3 py-2">Amount</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {sale.items.map((it, i) => (
                                    <tr key={i} className="border-t border-slate-100">
                                      <td className="px-3 py-1.5">
                                        {it.medicineId ? (
                                          <Link to={`/inventory/${it.medicineId}`} className="font-semibold hover:text-primary hover:underline">
                                            {it.name}
                                          </Link>
                                        ) : (
                                          <span className="font-semibold">{it.name}</span>
                                        )}
                                        {it.generic && <span className="text-slate-400"> · {it.generic}</span>}
                                      </td>
                                      <td className="px-3 py-1.5 text-right font-mono">
                                        {it.quantity} {it.unitType === 'strip' ? 'strip' : 'pc'}
                                      </td>
                                      <td className="px-3 py-1.5 text-right font-mono">{tk(it.unitPrice)}</td>
                                      <td className="px-3 py-1.5 text-right font-mono">{tk(it.totalPrice)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                              {sale.discount > 0 && <div className="text-[10.5px] text-slate-500 mt-1 text-right">Discount {tk(sale.discount)}</div>}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Payments */}
          {tab === 'payments' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[600px]">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="text-left font-semibold px-5 py-2.5">Date / receipt</th>
                    <th className="text-left font-semibold px-3 py-2.5">Settled invoices</th>
                    <th className="text-left font-semibold px-3 py-2.5">Method</th>
                    <th className="text-right font-semibold px-3 py-2.5">Amount</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {h.payments.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-500">
                        No due payments yet.
                      </td>
                    </tr>
                  )}
                  {h.payments.map((p) => (
                    <tr key={p.id} className="border-t border-slate-100 align-top">
                      <td className="px-5 py-2.5">
                        <div className="font-semibold">{fmtDate(p.paymentDate)}</div>
                        <div className="text-[10.5px] text-slate-400 font-mono">{p.receiptNo}</div>
                        {p.createdByName && <div className="text-[10.5px] text-slate-400">by {p.createdByName}</div>}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {(p.allocations || []).map((a) => (
                          <div key={a.invoiceId} className="font-mono text-[11px]">
                            {a.invoiceNo} <span className="text-slate-400">{tk(a.amount)}</span>
                          </div>
                        ))}
                        {p.note && <div className="text-[10.5px] text-slate-400 mt-0.5">{p.note}</div>}
                      </td>
                      <td className="px-3 py-2.5">{p.paymentMethod || 'Cash'}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-700">{tk(p.amount)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => printPaymentReceipt(c, p, s.due, pharmacy?.name)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:text-primary cursor-pointer"
                        >
                          <Printer className="h-3 w-3" /> Receipt
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Side: what they buy most */}
        <div className="bg-white rounded-3xl border border-slate-100 p-5">
          <h3 className="text-sm font-black flex items-center gap-2 mb-3">
            <ShoppingBag className="h-4 w-4 text-primary" /> Buys most often
          </h3>
          {h.favourites.length === 0 ? (
            <p className="text-xs text-slate-500">Nothing yet.</p>
          ) : (
            <div className="space-y-2">
              {h.favourites.map((f) => (
                <div key={`${f.medicineId}-${f.name}`} className="flex justify-between gap-2 text-xs">
                  {f.medicineId ? (
                    <Link to={`/inventory/${f.medicineId}`} className="font-semibold truncate hover:text-primary">
                      {f.name}
                    </Link>
                  ) : (
                    <span className="font-semibold truncate">{f.name}</span>
                  )}
                  <span className="text-slate-500 shrink-0">
                    {f.times}× · {tk(f.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <SettleDueModal
        open={settleOpen}
        data={h}
        presetInvoiceId={presetInvoice}
        onClose={() => setSettleOpen(false)}
        onDone={(msg, payment, dueLeft) => {
          setToast({ msg, payment, dueLeft });
          setTab('timeline');
        }}
      />

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl bg-dark text-white text-xs font-semibold shadow-xl flex items-center gap-3">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {toast.msg} Due left {tk(toast.dueLeft)}.
          <button
            type="button"
            onClick={() => printPaymentReceipt(c, toast.payment, toast.dueLeft, pharmacy?.name)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
          >
            <Printer className="h-3 w-3" /> Print receipt
          </button>
          <button type="button" onClick={() => setToast(null)} className="text-white/60 hover:text-white cursor-pointer" aria-label="Close">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export default CustomerDetailsPage;
