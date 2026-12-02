import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAppSelector } from '../../store/hooks';
import {
  useGetSupplierHistoryQuery,
  useRecordSupplierPaymentMutation,
  type SupplierDailyVoucher,
} from '../../store/api/supplierApi';
import {
  printSupplierVoucher,
  printSupplierPaymentReceipt,
} from '../../utils/printSupplierVoucher';
import {
  ArrowLeft,
  Truck,
  Phone,
  MapPin,
  UserCheck,
  Printer,
  PlusCircle,
  Wallet,
  Calendar,
  FileText,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Receipt,
  CreditCard,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import { Pagination } from '../../components/common/Pagination';

export const SupplierDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { pharmacy } = useAppSelector((state) => state.auth);

  const { data: response, isLoading } = useGetSupplierHistoryQuery(id!, { skip: !id });
  const [recordPayment, { isLoading: isPaying }] = useRecordSupplierPaymentMutation();

  const [activeTab, setActiveTab] = useState<'vouchers' | 'payments'>('vouchers');
  const [dateFilter, setDateFilter] = useState('');
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [voucherPage, setVoucherPage] = useState(1);
  const [voucherLimit, setVoucherLimit] = useState(5);
  const [paymentPage, setPaymentPage] = useState(1);
  const [paymentLimit, setPaymentLimit] = useState(10);

  // Inline Payment Section State (No Modals!)
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payMethod, setPayMethod] = useState('Cash');
  const [payNote, setPayNote] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const supplier = response?.data?.supplier;
  const summary = response?.data?.summary;
  const dailyVouchers = response?.data?.dailyVouchers || [];
  const payments = response?.data?.payments || [];

  const filteredVouchers = dateFilter
    ? dailyVouchers.filter((v) => v.date === dateFilter)
    : dailyVouchers;

  const voucherTotalPages = Math.max(1, Math.ceil(filteredVouchers.length / voucherLimit));
  const safeVoucherPage = Math.min(voucherPage, voucherTotalPages);
  const paginatedVouchers = filteredVouchers.slice(
    (safeVoucherPage - 1) * voucherLimit,
    safeVoucherPage * voucherLimit
  );

  const paymentTotalPages = Math.max(1, Math.ceil(payments.length / paymentLimit));
  const safePaymentPage = Math.min(paymentPage, paymentTotalPages);
  const paginatedPayments = payments.slice(
    (safePaymentPage - 1) * paymentLimit,
    safePaymentPage * paymentLimit
  );

  const openPayDuePanel = (amountToPay?: number, forDate?: string) => {
    const defaultVal = amountToPay !== undefined ? amountToPay : summary?.totalDue || 0;
    setPayAmount(defaultVal > 0 ? defaultVal.toFixed(2) : '');
    setTargetDate(forDate || '');
    setPayNote(forDate ? `Payment against supply voucher ${forDate}` : 'Supplier due settlement');
    setShowPaymentForm(true);
    setNotification(null);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setNotification(null);

    const amt = parseFloat(payAmount);
    if (isNaN(amt) || amt <= 0) {
      return setNotification({ type: 'error', message: 'Please enter a valid payment amount greater than 0.' });
    }

    try {
      const res = await recordPayment({
        id,
        data: {
          amount: amt,
          paymentDate: payDate,
          paymentMethod: payMethod,
          note: payNote.trim() || undefined,
          targetDate: targetDate || undefined,
        },
      }).unwrap();

      setNotification({
        type: 'success',
        message: res.message || `Payment of ৳${amt.toFixed(2)} recorded successfully.`,
      });
      setShowPaymentForm(false);
      setPayAmount('');
      setPayNote('');
      setTargetDate('');
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err?.data?.message || 'Failed to record payment.',
      });
    }
  };

  const handlePrintDayVoucher = (voucher: SupplierDailyVoucher) => {
    if (!supplier) return;
    printSupplierVoucher(supplier, voucher, summary, pharmacy);
  };

  const formatDisplayDate = (isoDate: string) => {
    try {
      return new Date(isoDate + 'T00:00:00').toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return isoDate;
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 select-none font-sans text-xs pb-12">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          to="/suppliers"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-dark transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Supplier Depots</span>
        </Link>

        {supplier && (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/inventory/stock-in?supplierId=${supplier.id}`}
              className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-emerald-600/20 transition-colors cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Stock-In Medicine from {supplier.companyName}</span>
            </Link>
            <button
              type="button"
              onClick={() => openPayDuePanel()}
              className="h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <Wallet className="h-4 w-4 text-emerald-400" />
              <span>Pay Due / Record Payment</span>
            </button>
            <Link
              to={`/suppliers/edit/${supplier.id}`}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors"
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>Edit Depot</span>
            </Link>
          </div>
        )}
      </div>

      {notification && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-medium flex items-center gap-2 animate-in fade-in ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {isLoading ? (
        <div className="bg-white rounded-3xl p-16 text-center text-slate-400 border border-slate-100">
          Loading supplier history & vouchers...
        </div>
      ) : !supplier ? (
        <div className="bg-white rounded-3xl p-16 text-center text-slate-500 border border-slate-100">
          Supplier depot not found.
        </div>
      ) : (
        <>
          {/* Supplier Profile Header Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 rounded-2xl bg-emerald-500/10 text-emerald-700 font-black text-xl flex items-center justify-center ring-1 ring-emerald-500/20 shrink-0">
                {supplier.companyName.charAt(0).toUpperCase()}
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl font-black text-dark tracking-tight flex items-center gap-2">
                    <Truck className="h-5 w-5 text-emerald-600" />
                    <span>{supplier.companyName}</span>
                  </h1>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                      supplier.isActive
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {supplier.isActive ? 'Active Depot' : 'Inactive'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 pt-0.5">
                  {supplier.contactPerson && (
                    <span className="flex items-center gap-1.5 font-medium">
                      <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                      ASM/Rep: <strong className="text-dark">{supplier.contactPerson}</strong>
                    </span>
                  )}
                  <span className="flex items-center gap-1.5 font-mono font-semibold text-dark">
                    <Phone className="h-3.5 w-3.5 text-emerald-600" />
                    {supplier.phone}
                  </span>
                  {supplier.address && (
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {supplier.address}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="text-left md:text-right shrink-0">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Supplier ID</div>
              <div className="font-mono font-bold text-slate-700">{supplier.id}</div>
            </div>
          </div>

          {/* 4 Auto-Calculated Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Total Purchase Bill (মোট বিল)
              </span>
              <div className="text-2xl font-black text-dark font-mono mt-1">
                ৳{(summary?.totalBilled || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-slate-500 mt-1 block">
                {summary?.totalItems || 0} Batch Items • {summary?.totalBoxes || 0} Boxes
              </span>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
              <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">
                Total Paid Amount (মোট পরিশোধ)
              </span>
              <div className="text-2xl font-black text-emerald-700 font-mono mt-1">
                ৳{(summary?.totalPaid || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-slate-500 mt-1 block">
                {payments.length} Payment Transaction(s)
              </span>
            </div>

            <div
              className={`rounded-3xl p-5 border shadow-[0_4px_20px_rgba(0,0,0,0.02)] ${
                (summary?.totalDue || 0) > 0
                  ? 'bg-rose-50/70 border-rose-200'
                  : 'bg-emerald-50/60 border-emerald-200'
              }`}
            >
              <span
                className={`text-[10px] font-bold uppercase tracking-wider block ${
                  (summary?.totalDue || 0) > 0 ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                Current Balance Due (মোট বকেয়া)
              </span>
              <div
                className={`text-2xl font-black font-mono mt-1 ${
                  (summary?.totalDue || 0) > 0 ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                ৳{(summary?.totalDue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              {(summary?.totalDue || 0) > 0 ? (
                <button
                  type="button"
                  onClick={() => openPayDuePanel(summary?.totalDue)}
                  className="mt-1.5 text-[10px] font-bold text-rose-700 hover:underline cursor-pointer"
                >
                  Click to Pay Due →
                </button>
              ) : (
                <span className="text-[10px] text-emerald-700 font-bold mt-1 block">✓ All Dues Settled</span>
              )}
            </div>

            <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Supply Days / Vouchers
              </span>
              <div className="text-2xl font-black text-dark font-mono mt-1">
                {summary?.supplyDaysCount || 0} Days
              </div>
              <span className="text-[10px] text-slate-500 mt-1 block">
                Date-wise printable vouchers
              </span>
            </div>
          </div>

          {/* Inline Payment Recording Card (No Modal) */}
          {showPaymentForm && (
            <div className="bg-white rounded-3xl p-6 border-2 border-emerald-500/30 shadow-xl shadow-emerald-500/5 space-y-4 animate-in slide-in-from-top-3 duration-150">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-dark text-sm">
                      Record Payment to {supplier.companyName}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {targetDate
                        ? `Settling due against date ${formatDisplayDate(targetDate)} (excess allocates automatically to other dues)`
                        : 'Payment will automatically reduce outstanding due balance.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPaymentForm(false)}
                  className="text-xs font-bold text-slate-500 hover:text-dark px-3 py-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"
                >
                  Close
                </button>
              </div>

              <form onSubmit={handleRecordPayment} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">
                    Payment Amount (৳) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="e.g. 5000.00"
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    required
                  />
                  {(summary?.totalDue || 0) > 0 && (
                    <div className="flex gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setPayAmount(String(summary?.totalDue || 0))}
                        className="text-[10px] px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold cursor-pointer"
                      >
                        Full Due (৳{summary?.totalDue.toFixed(0)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayAmount(((summary?.totalDue || 0) / 2).toFixed(2))}
                        className="text-[10px] px-2 py-0.5 rounded-lg bg-slate-50 text-slate-600 border border-slate-200 font-bold cursor-pointer"
                      >
                        50%
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Payment Date</label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Payment Method</label>
                  <Select value={payMethod} onValueChange={setPayMethod}>
                    <SelectTrigger className="h-9.5 bg-white">
                      <SelectValue placeholder="Select payment method" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cash">Cash</SelectItem>
                      <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                      <SelectItem value="bKash">bKash</SelectItem>
                      <SelectItem value="Nagad">Nagad</SelectItem>
                      <SelectItem value="Cheque">Cheque</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Note / Reference</label>
                  <input
                    type="text"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder="e.g. Paid to ASM Mizanur"
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowPaymentForm(false)}
                    className="h-9 px-4 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isPaying}
                    className="h-9 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isPaying ? 'Saving Payment...' : 'Confirm & Save Payment'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* History Tabs + Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-2xl border border-slate-200/80 self-start">
              <button
                type="button"
                onClick={() => setActiveTab('vouchers')}
                className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'vouchers'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-dark'
                }`}
              >
                <FileText className="h-4 w-4" />
                <span>Daily Supply History & Vouchers ({dailyVouchers.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('payments')}
                className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'payments'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-dark'
                }`}
              >
                <Receipt className="h-4 w-4" />
                <span>Payment Transactions ({payments.length})</span>
              </button>
            </div>

            {activeTab === 'vouchers' && (
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-slate-400" />
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => {
                    setDateFilter(e.target.value);
                    setVoucherPage(1);
                  }}
                  className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs"
                />
                {dateFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setDateFilter('');
                      setVoucherPage(1);
                    }}
                    className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Tab 1: Date-Wise Vouchers */}
          {activeTab === 'vouchers' && (
            <div className="space-y-4">
              {filteredVouchers.length === 0 ? (
                <div className="bg-white rounded-3xl p-12 border border-slate-100 text-center space-y-3">
                  <FileText className="h-10 w-10 text-slate-300 mx-auto" />
                  <p className="font-bold text-dark text-sm">No supply history found for this supplier</p>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    When you add medicine in Stock-In and select <strong>{supplier.companyName}</strong>, each day's supply list, total bill, paid & due calculation, and printable voucher will automatically appear here.
                  </p>
                  <Link
                    to={`/inventory/stock-in?supplierId=${supplier.id}`}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs"
                  >
                    <PlusCircle className="h-4 w-4" />
                    <span>Stock-In Medicine Now</span>
                  </Link>
                </div>
              ) : (
                <>
                  {paginatedVouchers.map((voucher, idx) => {
                  const isExpanded = expandedDate === null ? idx === 0 : expandedDate === voucher.date;
                  return (
                    <div
                      key={voucher.date}
                      className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden"
                    >
                      {/* Voucher Day Header */}
                      <div className="p-4 sm:p-5 bg-slate-50/70 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-11 rounded-2xl bg-emerald-600 text-white flex flex-col items-center justify-center shrink-0">
                            <span className="text-[10px] font-bold uppercase leading-none">
                              {formatDisplayDate(voucher.date).split(' ')[1]}
                            </span>
                            <span className="text-sm font-black leading-tight">
                              {formatDisplayDate(voucher.date).split(' ')[0]}
                            </span>
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-black text-dark text-sm">
                                {formatDisplayDate(voucher.date)}
                              </h3>
                              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-900 text-white">
                                {voucher.voucherNo}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  voucher.dueAmount <= 0
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : voucher.paidAmount > 0
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-rose-100 text-rose-700'
                                }`}
                              >
                                {voucher.dueAmount <= 0 ? 'PAID' : voucher.paidAmount > 0 ? 'PARTIAL DUE' : 'UNPAID DUE'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {voucher.itemsCount} Medicine Item(s) • {voucher.totalBoxes} Box(es) Supplied
                            </p>
                          </div>
                        </div>

                        {/* Day Totals + Actions */}
                        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
                          <div className="text-left sm:text-right">
                            <span className="text-[10px] text-slate-400 font-bold uppercase block">Day Total</span>
                            <span className="font-mono font-black text-dark text-sm">
                              ৳{voucher.totalAmount.toFixed(2)}
                            </span>
                          </div>
                          <div className="text-left sm:text-right">
                            <span className="text-[10px] text-emerald-700 font-bold uppercase block">Paid</span>
                            <span className="font-mono font-bold text-emerald-700 text-sm">
                              ৳{voucher.paidAmount.toFixed(2)}
                            </span>
                          </div>
                          <div className="text-left sm:text-right">
                            <span className="text-[10px] text-rose-600 font-bold uppercase block">Due</span>
                            <span
                              className={`font-mono font-black text-sm ${
                                voucher.dueAmount > 0 ? 'text-rose-600' : 'text-emerald-700'
                              }`}
                            >
                              ৳{voucher.dueAmount.toFixed(2)}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {voucher.dueAmount > 0 && (
                              <button
                                type="button"
                                onClick={() => openPayDuePanel(voucher.dueAmount, voucher.date)}
                                className="h-9 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs cursor-pointer transition-colors"
                              >
                                Pay Day Due
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handlePrintDayVoucher(voucher)}
                              className="h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              <span>Print Voucher</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpandedDate(isExpanded ? '__none__' : voucher.date)}
                              className="h-9 w-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                              title={isExpanded ? 'Collapse items' : 'Expand items'}
                            >
                              {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Items Table for this Date */}
                      {isExpanded && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                              <tr>
                                <th className="py-2.5 px-4">#</th>
                                <th className="py-2.5 px-4">Medicine & Batch</th>
                                <th className="py-2.5 px-4">Packaging & Qty</th>
                                <th className="py-2.5 px-4 text-right">Box Cost</th>
                                <th className="py-2.5 px-4 text-right">Total Bill</th>
                                <th className="py-2.5 px-4 text-right">Paid</th>
                                <th className="py-2.5 px-4 text-right">Due</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {voucher.items.map((item, i) => {
                                const dueNum = parseFloat(String(item.dueAmount || 0));
                                return (
                                  <tr key={item.id} className="hover:bg-slate-50/50">
                                    <td className="py-2.5 px-4 font-bold text-slate-400">{i + 1}</td>
                                    <td className="py-2.5 px-4">
                                      <div className="font-bold text-dark">{item.medicineName}</div>
                                      <div className="text-[10px] text-slate-400">
                                        {item.generic || ''}{item.batchNo ? ` • Batch: ${item.batchNo}` : ''}
                                      </div>
                                      {item.createdByName && <div className="text-[10px] text-slate-500">bought by {item.createdByName}</div>}
                                    </td>
                                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600">
                                      <span className="font-bold text-dark">
                                        {item.boxQty} {item.mainPackaging}
                                      </span>{' '}
                                      <span className="text-slate-400">
                                        ({item.totalPieces} {item.smallestUnit})
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-4 text-right font-mono text-slate-600">
                                      ৳{parseFloat(String(item.purchasePricePerBox || 0)).toFixed(2)}
                                    </td>
                                    <td className="py-2.5 px-4 text-right font-mono font-bold text-dark">
                                      ৳{parseFloat(String(item.totalAmount || 0)).toFixed(2)}
                                    </td>
                                    <td className="py-2.5 px-4 text-right font-mono font-semibold text-emerald-700">
                                      ৳{parseFloat(String(item.paidAmount || 0)).toFixed(2)}
                                    </td>
                                    <td
                                      className={`py-2.5 px-4 text-right font-mono font-bold ${
                                        dueNum > 0 ? 'text-rose-600' : 'text-emerald-700'
                                      }`}
                                    >
                                      ৳{dueNum.toFixed(2)}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
                  <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
                    <Pagination
                      currentPage={safeVoucherPage}
                      totalPages={voucherTotalPages}
                      totalItems={filteredVouchers.length}
                      itemsPerPage={voucherLimit}
                      noun="daily vouchers"
                      onPageChange={setVoucherPage}
                      onLimitChange={(lim) => {
                        setVoucherLimit(lim);
                        setVoucherPage(1);
                      }}
                      limits={[5, 10, 20]}
                      alwaysShowPages
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* Tab 2: Payment Transactions */}
          {activeTab === 'payments' && (
            <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden">
              {payments.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <Wallet className="h-10 w-10 text-slate-300 mx-auto" />
                  <p className="font-bold text-dark text-sm">No payment transactions recorded yet</p>
                  <p className="text-xs text-slate-400">
                    Payments made during Medicine Stock-In or via "Pay Due" will appear here.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/70 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      <tr>
                        <th className="py-3 px-4">Receipt No</th>
                        <th className="py-3 px-4">Payment Date</th>
                        <th className="py-3 px-4">Method</th>
                        <th className="py-3 px-4">Note / Reference</th>
                        <th className="py-3 px-4 text-right">Amount Paid</th>
                        <th className="py-3 px-4 text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedPayments.map((pay) => (
                        <tr key={pay.id} className="hover:bg-slate-50/60">
                          <td className="py-3 px-4 font-mono font-bold text-slate-800">{pay.receiptNo}</td>
                          <td className="py-3 px-4 font-medium text-slate-700">
                            {formatDisplayDate(pay.paymentDate)}
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                              {pay.paymentMethod}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-600">{pay.note || '—'}</td>
                          <td className="py-3 px-4 text-right font-mono font-black text-emerald-700">
                            ৳{parseFloat(String(pay.amount || 0)).toFixed(2)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => printSupplierPaymentReceipt(supplier, pay, summary, pharmacy)}
                              className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="h-3 w-3" />
                              <span>Print Receipt</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <Pagination
                currentPage={safePaymentPage}
                totalPages={paymentTotalPages}
                totalItems={payments.length}
                itemsPerPage={paymentLimit}
                noun="payments"
                onPageChange={setPaymentPage}
                onLimitChange={(lim) => {
                  setPaymentLimit(lim);
                  setPaymentPage(1);
                }}
                limits={[5, 10, 20, 50]}
                alwaysShowPages
              />
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default SupplierDetailsPage;
