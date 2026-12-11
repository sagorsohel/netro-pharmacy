import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ChevronRight, Loader2, Phone, Search, UserRound, Users, Wallet, ShoppingBag } from 'lucide-react';
import { useGetPharmacyCustomersQuery } from '../../store/api/customerApi';
import { Pagination } from '../../components/common/Pagination';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const tk = (v: unknown) => `৳${n(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

type Sort = 'due' | 'recent' | 'bought' | 'name' | 'newest';

export const CustomersPage: React.FC = () => {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [dueOnly, setDueOnly] = useState(false);
  const [sort, setSort] = useState<Sort>('recent');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => clearTimeout(t);
  }, [searchInput]);
  useEffect(() => setPage(1), [search, dueOnly, sort, limit]);

  const { data, isLoading, isFetching, isError } = useGetPharmacyCustomersQuery({
    search: search || undefined,
    hasDue: dueOnly || undefined,
    sort,
    page,
    limit,
  });
  const customers = data?.data || [];
  const summary = data?.summary;
  const pagination = data?.pagination || { total: 0, page: 1, limit, totalPages: 1 };

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-16 text-dark">
      <div className="flex items-center gap-3">
        <span className="h-10 w-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <Users className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-xl font-black tracking-tight">Customers</h1>
          <p className="text-xs text-slate-500">কাস্টমার — what each customer bought, and who still owes you (বাকি).</p>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-3xl border border-slate-100 p-5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <Users className="h-4 w-4 text-primary" /> Customers
          </div>
          <div className="text-2xl font-black font-mono mt-1">{(summary?.customers ?? 0).toLocaleString()}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">bought {tk(summary?.totalBought)} in total</div>
        </div>
        <button
          type="button"
          onClick={() => {
            setDueOnly(true);
            setSort('due');
          }}
          className="text-left bg-rose-50/70 rounded-3xl border border-rose-100 p-5 hover:border-rose-200 cursor-pointer"
        >
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <Wallet className="h-4 w-4 text-rose-500" /> Total due (বাকি)
          </div>
          <div className="text-2xl font-black font-mono mt-1 text-rose-600">{tk(summary?.totalDue)}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{summary?.withDue ?? 0} customers owe money — click to see them</div>
        </button>
        <div className="bg-white rounded-3xl border border-slate-100 p-5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <ShoppingBag className="h-4 w-4 text-amber-500" /> Collected
          </div>
          <div className="text-2xl font-black font-mono mt-1">{tk(n(summary?.totalBought) - n(summary?.totalDue))}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">paid at the counter + dues settled</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-3xl border border-slate-100 p-4 grid grid-cols-1 md:grid-cols-[1fr_auto_200px] gap-2 items-center">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search name, phone or customer ID"
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 text-xs focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-hidden"
          />
        </div>
        <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setDueOnly(false)}
            className={`px-3.5 py-2 rounded-lg cursor-pointer ${!dueOnly ? 'bg-white text-primary shadow-xs' : 'text-slate-500'}`}
          >
            All customers
          </button>
          <button
            type="button"
            onClick={() => setDueOnly(true)}
            className={`px-3.5 py-2 rounded-lg cursor-pointer ${dueOnly ? 'bg-white text-rose-600 shadow-xs' : 'text-slate-500'}`}
          >
            Has due
          </button>
        </div>
        <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
          <SelectTrigger className="h-10">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="recent">Last purchase first</SelectItem>
            <SelectItem value="due">Biggest due first</SelectItem>
            <SelectItem value="bought">Bought the most</SelectItem>
            <SelectItem value="name">Name A–Z</SelectItem>
            <SelectItem value="newest">Newest customers</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[760px]">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="text-left font-semibold px-5 py-3">Customer</th>
                <th className="text-right font-semibold px-3 py-3">Invoices</th>
                <th className="text-right font-semibold px-3 py-3">Bought</th>
                <th className="text-right font-semibold px-3 py-3">Paid</th>
                <th className="text-right font-semibold px-3 py-3">Due</th>
                <th className="text-left font-semibold px-3 py-3">Last purchase</th>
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
                    <AlertCircle className="h-5 w-5 inline mr-1" /> Could not load customers.
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center">
                    <UserRound className="h-6 w-6 text-slate-300 mx-auto mb-2" />
                    <div className="text-sm font-semibold">{dueOnly ? 'Nobody owes you money 🎉' : 'No customers yet'}</div>
                    <div className="text-xs text-slate-500 mt-1">Customers are added from the POS (New Patient).</div>
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                    <td className="px-5 py-3">
                      <Link to={`/customers/${c.id}`} className="flex items-center gap-2.5 group">
                        <span className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-black shrink-0">
                          {c.name.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5 font-semibold group-hover:text-primary truncate">
                            <span className="truncate">{c.name}</span>
                            {c.appMember && (
                              <span className="shrink-0 text-[9px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800" title="Can log in to the customer app">
                                App member
                              </span>
                            )}
                          </span>
                          <span className="block text-[10.5px] text-slate-400 font-mono">
                            <Phone className="h-3 w-3 inline -mt-0.5" /> {c.phone} · {c.customerCode}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-right font-mono">{c.invoices ?? 0}</td>
                    <td className="px-3 py-3 text-right font-mono">{tk(c.bought)}</td>
                    <td className="px-3 py-3 text-right font-mono text-emerald-700">{tk(c.paid)}</td>
                    <td className="px-3 py-3 text-right">
                      {n(c.due) > 0 ? (
                        <span className="inline-block px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 font-mono font-bold text-rose-600">{tk(c.due)}</span>
                      ) : (
                        <span className="font-mono text-slate-300">{tk(0)}</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-slate-600">{fmtDate(c.lastPurchaseAt)}</td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        to={`/customers/${c.id}`}
                        className={`inline-flex items-center gap-1 px-3 h-8 rounded-xl text-[11px] font-bold ${
                          n(c.due) > 0 ? 'bg-rose-600 text-white hover:bg-rose-700' : 'border border-slate-200 text-slate-600 hover:text-primary'
                        }`}
                      >
                        {n(c.due) > 0 ? 'Settle due' : 'History'} <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          itemsPerPage={limit}
          noun="customers"
          onPageChange={setPage}
          onLimitChange={setLimit}
          limits={[10, 20, 50]}
        />
      </div>
    </div>
  );
};

export default CustomersPage;
