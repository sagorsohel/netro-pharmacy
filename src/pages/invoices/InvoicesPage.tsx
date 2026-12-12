import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGetPharmacyInvoicesQuery, isAppInvoice } from '../../store/api/invoiceApi';
import {
  Receipt,
  Search,
  ShoppingCart,
  Phone,
  Eye,
  UserRound,
  Smartphone,
  Store,
} from 'lucide-react';
import { Pagination } from '../../components/common/Pagination';
import { useGetSellersQuery, roleLabel } from '../../store/api/sellerApi';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';

export const InvoicesPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sellerFilter, setSellerFilter] = useState('all');
  // where the sale came from: counter (POS) or the customer app
  const [sourceFilter, setSourceFilter] = useState<'all' | 'pos' | 'app'>('all');
  const { data: sellersRes } = useGetSellersQuery();
  const sellers = sellersRes?.data || [];
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(12);

  const { data: response, isLoading } = useGetPharmacyInvoicesQuery({
    search: search.trim() || undefined,
    status: statusFilter !== 'all' ? statusFilter : undefined,
    sellerId: sellerFilter !== 'all' ? sellerFilter : undefined,
    source: sourceFilter !== 'all' ? sourceFilter : undefined,
    page,
    limit,
  });

  const invoices = response?.data || [];
  const pagination = response?.pagination || { total: invoices.length, page: 1, limit, totalPages: 1 };

  return (
    <div className="space-y-6 select-none font-sans text-xs">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black tracking-tight text-dark flex items-center gap-2">
              <Receipt className="h-5 w-5 text-emerald-600" />
              <span>Sales & Counter Invoices</span>
            </h1>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              {pagination.total} Invoices Recorded
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit sales receipts, digital WhatsApp / SMS slips, member discounts, and payment methods.
          </p>
        </div>

        <Link
          to="/pos"
          className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm shadow-emerald-600/25 transition-all self-start sm:self-auto cursor-pointer"
        >
          <ShoppingCart className="h-4 w-4" />
          <span>New POS Sale</span>
        </Link>
      </div>

      {/* 2. Search & Filter Bar */}
      <div className="bg-white rounded-3xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search invoice #, customer, phone or seller..."
            className="w-full h-9 pl-9 pr-4 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex p-0.5 rounded-xl bg-slate-100" role="tablist" aria-label="Where the sale came from">
            {([
              { k: 'all', label: 'All sales', icon: null },
              { k: 'pos', label: 'Counter', icon: Store },
              { k: 'app', label: 'App orders', icon: Smartphone },
            ] as const).map((t) => (
              <button
                key={t.k}
                role="tab"
                aria-selected={sourceFilter === t.k}
                onClick={() => {
                  setSourceFilter(t.k);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  sourceFilter === t.k ? 'bg-white text-dark shadow-2xs' : 'text-slate-500 hover:text-dark'
                }`}
              >
                {t.icon && <t.icon className={`h-3.5 w-3.5 ${t.k === 'app' ? 'text-violet-600' : 'text-emerald-600'}`} />}
                {t.label}
              </button>
            ))}
          </div>
          <Select
            value={sellerFilter}
            onValueChange={(v) => {
              setSellerFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-48 h-9 bg-slate-50">
              <SelectValue placeholder="All sellers" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All sellers</SelectItem>
              {sellers.map((sl) => (
                <SelectItem key={sl.id} value={sl.id}>
                  {sl.name} · {roleLabel(sl.role)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {(['all', 'Paid', 'Due'] as const).map((st) => (
            <button
              key={st}
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                statusFilter === st
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st === 'all' ? 'All Payments' : st}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Invoices List Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center text-slate-400">Loading invoices...</div>
        ) : invoices.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <Receipt className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="font-bold text-dark text-sm">No sales invoices found</p>
            <p className="text-slate-400 text-xs">
              Open the POS counter to create your first sales transaction.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Customer Details</th>
                  <th className="py-3 px-4">Seller</th>
                  <th className="py-3 px-4 text-center">Items Sold</th>
                  <th className="py-3 px-4 text-right">Subtotal</th>
                  <th className="py-3 px-4 text-right">Grand Total</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Digital Slip</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/60 transition-colors">
                    {/* Invoice # */}
                    <td className="py-3 px-4 font-mono font-bold text-emerald-700 whitespace-nowrap">
                      {inv.invoiceNo}
                      {isAppInvoice(inv) && (
                        <span
                          title="Delivered order from the customer app"
                          className="ml-1.5 inline-flex items-center gap-0.5 align-middle px-1.5 py-0.5 rounded-md bg-violet-50 text-violet-700 border border-violet-100 font-sans text-[9px] font-black uppercase"
                        >
                          <Smartphone className="h-2.5 w-2.5" /> App
                        </span>
                      )}
                      <div className="text-[10px] text-slate-400 font-normal">
                        {new Date(inv.createdAt).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                    </td>

                    {/* Customer */}
                    <td className="py-3 px-4">
                      {inv.customerId ? (
                        <Link to={`/customers/${inv.customerId}`} className="font-bold text-dark hover:text-emerald-700 hover:underline">
                          {inv.customerName}
                        </Link>
                      ) : (
                        <div className="font-bold text-dark">{inv.customerName}</div>
                      )}
                      <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                        <Phone className="h-3 w-3 text-slate-400" />
                        <span>{inv.phone}</span>
                      </div>
                    </td>

                    {/* Seller */}
                    <td className="py-3 px-4">
                      {inv.sellerName ? (
                        <div className="flex items-center gap-1.5">
                          <span className="h-6 w-6 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center text-[10px] font-black shrink-0">
                            {inv.sellerName.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-dark truncate max-w-[130px]">{inv.sellerName}</div>
                            {inv.sellerRole && <div className="text-[10px] text-slate-400">{roleLabel(inv.sellerRole)}</div>}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-300 inline-flex items-center gap-1">
                          <UserRound className="h-3 w-3" /> —
                        </span>
                      )}
                    </td>

                    {/* Items Sold */}
                    <td className="py-3 px-4 text-center font-semibold text-slate-700">
                      {inv.items?.length || 1} items
                    </td>

                    {/* Subtotal */}
                    <td className="py-3 px-4 text-right font-mono text-slate-500">
                      ৳{Number(inv.subtotal).toFixed(2)}
                    </td>

                    {/* Grand Total */}
                    <td className="py-3 px-4 text-right font-mono font-black text-dark text-xs">
                      ৳{Number(inv.grandTotal).toFixed(2)}
                      {Number(inv.deliveryCharge || 0) > 0 && (
                        <div className="text-[10px] font-semibold text-violet-600">incl. delivery ৳{Number(inv.deliveryCharge).toFixed(2)}</div>
                      )}
                      {Number(inv.dueAmount || 0) > 0 && (
                        <div className="text-[10px] font-bold text-rose-600">due ৳{Number(inv.dueAmount).toFixed(2)}</div>
                      )}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        {inv.status || 'Paid'}
                      </span>
                    </td>

                    {/* Digital Slip Status */}
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        {inv.whatsappSent && (
                          <span
                            title="WhatsApp Bill Sent"
                            className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[9px] border border-emerald-200"
                          >
                            WA
                          </span>
                        )}
                        {inv.smsSent && (
                          <span
                            title="SMS Bill Sent"
                            className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[9px] border border-blue-200"
                          >
                            SMS
                          </span>
                        )}
                        {!inv.whatsappSent && !inv.smsSent && (
                          <span className="text-[10px] text-slate-400">-</span>
                        )}
                      </div>
                    </td>

                    {/* Action */}
                    <td className="py-3 px-4 text-right">
                      <Link
                        to={`/invoices/${inv.id}`}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] transition-colors cursor-pointer"
                      >
                        <Eye className="h-3 w-3" />
                        <span>View Slip</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          itemsPerPage={limit}
          noun="invoices"
          onPageChange={setPage}
          onLimitChange={(lim) => {
            setLimit(lim);
            setPage(1);
          }}
          limits={[12, 20, 50]}
        />
      </div>
    </div>
  );
};

export default InvoicesPage;
