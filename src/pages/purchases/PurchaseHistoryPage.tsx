import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, History, Loader2, PlusCircle, Printer, Receipt, Search, Wallet, AlertCircle, Package } from 'lucide-react';
import { useGetPurchaseVouchersQuery, type PurchaseVoucher } from '../../store/api/purchaseApi';
import { useGetSuppliersQuery, type PharmacySupplier } from '../../store/api/supplierApi';
import { useAppSelector } from '../../store/hooks';
import { Pagination } from '../../components/common/Pagination';
import { printSupplierVoucher } from '../../utils/printSupplierVoucher';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';

type Preset = 'today' | '7d' | 'month' | 'all' | 'custom';

const ymd = (d: Date) => {
  const p = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const rangeFor = (preset: Preset): { from: string; to: string } => {
  const now = new Date();
  if (preset === 'today') return { from: ymd(now), to: ymd(now) };
  if (preset === '7d') {
    const s = new Date(now);
    s.setDate(s.getDate() - 6);
    return { from: ymd(s), to: ymd(now) };
  }
  if (preset === 'month') return { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to: ymd(now) };
  return { from: '', to: '' };
};
const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const tk = (v: unknown) => `৳${n(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

const STATUS_STYLE: Record<PurchaseVoucher['status'], string> = {
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PARTIAL: 'bg-amber-50 text-amber-700 border-amber-200',
  DUE: 'bg-rose-50 text-rose-700 border-rose-200',
};

const fieldCls =
  'h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-dark focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-hidden';

export const PurchaseHistoryPage: React.FC = () => {
  const { pharmacy } = useAppSelector((state) => state.auth);
  const pharmacyId = pharmacy?.id || 1001;

  const [preset, setPreset] = useState<Preset>('month');
  const [customFrom, setCustomFrom] = useState(ymd(new Date()));
  const [customTo, setCustomTo] = useState(ymd(new Date()));
  const [supplierId, setSupplierId] = useState('');
  const [status, setStatus] = useState<'' | 'due' | 'paid'>('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [open, setOpen] = useState<Record<string, boolean>>({});

  // debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => clearTimeout(t);
  }, [searchInput]);
  useEffect(() => setPage(1), [preset, customFrom, customTo, supplierId, status, search, limit]);

  const range = preset === 'custom' ? { from: customFrom, to: customTo } : rangeFor(preset);

  const { data: suppliersRes } = useGetSuppliersQuery({ pharmacyId });
  const suppliers = suppliersRes?.data || [];

  const { data, isLoading, isFetching, isError } = useGetPurchaseVouchersQuery({
    fromDate: range.from || undefined,
    toDate: range.to || undefined,
    supplierId: supplierId || undefined,
    status,
    search: search || undefined,
    page,
    limit,
  });
  const vouchers = data?.data || [];
  const summary = data?.summary;
  const pagination = data?.pagination;

  const cards = useMemo(
    () => [
      { label: 'Invoices', value: String(summary?.vouchers ?? 0), sub: `${summary?.items ?? 0} items · ${summary?.boxes ?? 0} boxes`, icon: Receipt, tone: 'text-dark', bg: 'bg-slate-100 text-slate-600' },
      { label: 'Total bought', value: tk(summary?.totalAmount), sub: 'কেনা', icon: Package, tone: 'text-dark', bg: 'bg-primary/10 text-primary' },
      { label: 'Paid', value: tk(summary?.paidAmount), sub: 'পরিশোধ', icon: Wallet, tone: 'text-emerald-700', bg: 'bg-emerald-50 text-emerald-600' },
      { label: 'Due', value: tk(summary?.dueAmount), sub: `${summary?.dueVouchers ?? 0} invoices unpaid`, icon: AlertCircle, tone: 'text-rose-600', bg: 'bg-rose-50 text-rose-600' },
    ],
    [summary]
  );

  const print = (v: PurchaseVoucher) => {
    const supplier: PharmacySupplier =
      v.supplier ||
      ({ id: v.supplierId, pharmacyId, companyName: 'Supplier', phone: '', isActive: true } as PharmacySupplier);
    printSupplierVoucher(
      supplier,
      {
        date: v.date,
        voucherNo: v.voucherNo,
        itemsCount: v.itemsCount,
        totalBoxes: v.totalBoxes,
        totalAmount: v.totalAmount,
        paidAmount: v.paidAmount,
        dueAmount: v.dueAmount,
        items: v.items,
      },
      null,
      pharmacy
    );
  };

  const presets: { id: Preset; label: string }[] = [
    { id: 'today', label: 'Today' },
    { id: '7d', label: 'Last 7 days' },
    { id: 'month', label: 'This month' },
    { id: 'all', label: 'All time' },
    { id: 'custom', label: 'Custom' },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-16 text-dark">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <History className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-black tracking-tight">Purchase History</h1>
            <p className="text-xs text-slate-500">কবে কী কিনেছেন — one invoice per supplier per day.</p>
          </div>
        </div>
        <Link
          to="/inventory/stock-in"
          className="self-start inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-hover"
        >
          <PlusCircle className="h-3.5 w-3.5" /> Add medicine
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-3xl border border-slate-100 p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                preset === p.id ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-200 hover:border-primary/50'
              }`}
            >
              {p.label}
            </button>
          ))}
          {preset === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input type="date" className={fieldCls} value={customFrom} max={customTo} onChange={(e) => setCustomFrom(e.target.value)} />
              <span className="text-xs text-slate-400">to</span>
              <input type="date" className={fieldCls} value={customTo} min={customFrom} onChange={(e) => setCustomTo(e.target.value)} />
            </div>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px_160px] gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              className={`${fieldCls} w-full pl-9`}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search medicine, voucher no., batch or supplier"
            />
          </div>
          <Select value={supplierId || 'all'} onValueChange={(v) => setSupplierId(v === 'all' ? '' : v)}>
            <SelectTrigger className="h-10">
              <SelectValue placeholder="All suppliers" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All suppliers</SelectItem>
              {suppliers.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.companyName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status || 'any'} onValueChange={(v) => setStatus(v === 'any' ? '' : (v as 'due' | 'paid'))}>
            <SelectTrigger className="h-10">
              <SelectValue placeholder="Any payment" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any payment</SelectItem>
              <SelectItem value="due">Has due</SelectItem>
              <SelectItem value="paid">Fully paid</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="bg-white rounded-2xl border border-slate-100 p-4 flex gap-3">
            <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${c.bg}`}>
              <c.icon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[10.5px] font-semibold text-slate-400 uppercase tracking-wide">{c.label}</div>
              <div className={`text-base font-black font-mono truncate ${c.tone}`}>{c.value}</div>
              <div className="text-[11px] text-slate-500 truncate">{c.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[760px]">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="w-8" />
                <th className="text-left font-semibold px-4 py-3">Date / invoice</th>
                <th className="text-left font-semibold px-4 py-3">Supplier</th>
                <th className="text-right font-semibold px-4 py-3">Items</th>
                <th className="text-right font-semibold px-4 py-3">Total</th>
                <th className="text-right font-semibold px-4 py-3">Paid</th>
                <th className="text-right font-semibold px-4 py-3">Due</th>
                <th className="text-center font-semibold px-4 py-3">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-slate-400">
                    <Loader2 className="h-5 w-5 animate-spin inline" />
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={9} className="py-14 text-center text-rose-600">
                    Could not load purchases.
                  </td>
                </tr>
              ) : vouchers.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-14 text-center">
                    <div className="text-sm font-semibold">No purchases in this period</div>
                    <div className="text-xs text-slate-500 mt-1">Try “All time”, or add a medicine to record a purchase.</div>
                  </td>
                </tr>
              ) : (
                vouchers.map((v) => {
                  const isOpen = !!open[v.key];
                  return (
                    <React.Fragment key={v.key}>
                      <tr
                        className={`border-t border-slate-100 hover:bg-slate-50/60 cursor-pointer ${isFetching ? 'opacity-60' : ''}`}
                        onClick={() => setOpen((o) => ({ ...o, [v.key]: !o[v.key] }))}
                      >
                        <td className="pl-4 text-slate-400">{isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold">{fmtDate(v.date)}</div>
                          <div className="text-[10.5px] text-slate-400 font-mono">{v.voucherNo}</div>
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            to={`/suppliers/${v.supplierId}`}
                            onClick={(e) => e.stopPropagation()}
                            className="font-semibold text-dark hover:text-primary hover:underline"
                          >
                            {v.supplier?.companyName || 'Supplier'}
                          </Link>
                          {v.supplier?.phone && <div className="text-[10.5px] text-slate-400">{v.supplier.phone}</div>}
                          {!!v.buyers?.length && <div className="text-[10.5px] text-slate-500">bought by {v.buyers.join(', ')}</div>}
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          {v.itemsCount} <span className="text-slate-400">({v.totalBoxes} box)</span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold">{tk(v.totalAmount)}</td>
                        <td className="px-4 py-3 text-right font-mono text-emerald-700">{tk(v.paidAmount)}</td>
                        <td className={`px-4 py-3 text-right font-mono font-bold ${v.dueAmount > 0 ? 'text-rose-600' : 'text-slate-400'}`}>{tk(v.dueAmount)}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${STATUS_STYLE[v.status]}`}>{v.status}</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              print(v);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:text-primary hover:border-primary bg-white cursor-pointer"
                          >
                            <Printer className="h-3 w-3" /> Invoice
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-slate-50/70">
                          <td />
                          <td colSpan={8} className="px-4 pb-4 pt-1">
                            <table className="w-full text-[11.5px] bg-white rounded-xl border border-slate-100 overflow-hidden">
                              <thead className="text-slate-400">
                                <tr>
                                  <th className="text-left font-semibold px-3 py-2">Medicine</th>
                                  <th className="text-left font-semibold px-3 py-2">Batch</th>
                                  <th className="text-left font-semibold px-3 py-2">By</th>
                                  <th className="text-right font-semibold px-3 py-2">Qty</th>
                                  <th className="text-right font-semibold px-3 py-2">Rate</th>
                                  <th className="text-right font-semibold px-3 py-2">Amount</th>
                                  <th className="text-right font-semibold px-3 py-2">Due</th>
                                </tr>
                              </thead>
                              <tbody>
                                {v.items.map((it) => (
                                  <tr key={it.id} className="border-t border-slate-100">
                                    <td className="px-3 py-2">
                                      {it.medicineId ? (
                                        <Link to={`/inventory/${it.medicineId}`} className="font-semibold text-primary hover:underline">
                                          {it.medicineName}
                                        </Link>
                                      ) : (
                                        <span className="font-semibold">{it.medicineName}</span>
                                      )}
                                      {it.generic && <span className="text-slate-400"> · {it.generic}</span>}
                                    </td>
                                    <td className="px-3 py-2 font-mono text-slate-500">{it.batchNo || '—'}</td>
                                    <td className="px-3 py-2 text-slate-600">{it.createdByName || '—'}</td>
                                    <td className="px-3 py-2 text-right font-mono">
                                      {it.boxQty} {it.mainPackaging}
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono">{tk(it.purchasePricePerBox)}</td>
                                    <td className="px-3 py-2 text-right font-mono">{tk(it.totalAmount)}</td>
                                    <td className={`px-3 py-2 text-right font-mono ${n(it.dueAmount) > 0 ? 'text-rose-600' : 'text-slate-400'}`}>{tk(it.dueAmount)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {pagination && pagination.total > 0 && (
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.total}
            itemsPerPage={limit}
            noun="invoices"
            onPageChange={setPage}
            onLimitChange={setLimit}
            limits={[10, 20, 50]}
            alwaysShowPages
          />
        )}
      </div>
    </div>
  );
};

export default PurchaseHistoryPage;
