import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../store/hooks';
import {
  useGetSuppliersQuery,
  useUpdateSupplierMutation,
  useDeleteSupplierMutation,
  type PharmacySupplier,
} from '../../store/api/supplierApi';
import {
  Truck,
  PlusCircle,
  Search,
  Phone,
  MapPin,
  UserCheck,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Building2,
  History,
} from 'lucide-react';
import { Pagination } from '../../components/common/Pagination';
import { DeleteConfirmModal } from '../../components/common/DeleteConfirmModal';

export const SuppliersPage: React.FC = () => {
  const { pharmacy } = useAppSelector((state) => state.auth);
  const pharmacyId = pharmacy?.id || 1001;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [deleteTarget, setDeleteTarget] = useState<PharmacySupplier | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const { data: response, isLoading } = useGetSuppliersQuery({
    pharmacyId,
    search: search.trim() || undefined,
    isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
    page,
    limit,
  });

  const [updateSupplier] = useUpdateSupplierMutation();
  const [deleteSupplier, { isLoading: isDeleting }] = useDeleteSupplierMutation();

  const suppliers = response?.data || [];
  const pagination = response?.pagination || { total: suppliers.length, page: 1, limit, totalPages: 1 };

  const handleToggleStatus = async (sup: PharmacySupplier) => {
    try {
      await updateSupplier({
        id: sup.id,
        data: { isActive: !sup.isActive },
      }).unwrap();
      setNotification({
        type: 'success',
        message: `${sup.companyName} is now ${!sup.isActive ? 'Active' : 'Inactive'}.`,
      });
      setTimeout(() => setNotification(null), 3000);
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err?.data?.message || 'Failed to update supplier status.',
      });
    }
  };

  const handleDelete = (sup: PharmacySupplier) => {
    setDeleteTarget(sup);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteSupplier(deleteTarget.id).unwrap();
      setNotification({
        type: 'success',
        message: `${deleteTarget.companyName} has been deleted.`,
      });
      setDeleteTarget(null);
      setTimeout(() => setNotification(null), 3000);
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err?.data?.message || 'Failed to delete supplier depot.',
      });
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6 select-none font-sans text-xs pb-12">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black tracking-tight text-dark flex items-center gap-2">
              <Truck className="h-5 w-5 text-emerald-600" />
              <span>Supplier Depots</span>
            </h1>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              {pagination.total} Depots
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage pharmaceutical companies, manufacturers, ASM/representative contacts, and depot addresses for Pharmacy #{pharmacyId}.
          </p>
        </div>

        <Link
          to="/suppliers/new"
          className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm shadow-emerald-600/25 transition-all self-start sm:self-auto cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Register New Supplier Depot</span>
        </Link>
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

      {/* 2. Search & Status Filters */}
      <div className="bg-white rounded-3xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search company, ASM/representative, phone, or depot address..."
            className="w-full h-9 pl-9 pr-4 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-1.5 py-0.5 self-start md:self-auto">
          {(
            [
              { id: 'all', label: 'All Depots' },
              { id: 'active', label: 'Active' },
              { id: 'inactive', label: 'Inactive' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusFilter(tab.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Suppliers Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center text-slate-400">Loading supplier depots...</div>
        ) : suppliers.length === 0 ? (
          <div className="py-16 text-center space-y-3 px-4">
            <Building2 className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="font-bold text-dark text-sm">No supplier depots registered yet</p>
            <p className="text-slate-400 text-xs max-w-md mx-auto">
              Register pharmaceutical manufacturers and distributors so you can select them quickly during Medicine Stock-In.
            </p>
            <Link
              to="/suppliers/new"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Register New Supplier Depot</span>
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Company / Manufacturer Name</th>
                  <th className="py-3 px-4">Contact Person (ASM / Representative)</th>
                  <th className="py-3 px-4">Phone Number</th>
                  <th className="py-3 px-4">Depot Address</th>
                  <th className="py-3 px-4 text-right">Purchase / Due</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suppliers.map((sup) => (
                  <tr key={sup.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <Link to={`/suppliers/${sup.id}`} className="flex items-center gap-3 group">
                        <div className="h-9 w-9 rounded-2xl bg-emerald-500/10 text-emerald-700 font-bold flex items-center justify-center text-xs ring-1 ring-emerald-500/20 shrink-0">
                          {sup.companyName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-bold text-dark text-xs group-hover:text-emerald-700 transition-colors">
                            {sup.companyName}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">ID: {sup.id}</div>
                        </div>
                      </Link>
                    </td>

                    <td className="py-3.5 px-4">
                      {sup.contactPerson ? (
                        <div className="flex items-center gap-1.5 font-medium text-slate-700">
                          <UserCheck className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>{sup.contactPerson}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Not specified</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 font-mono font-semibold text-dark">
                        <Phone className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span>{sup.phone}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 max-w-xs">
                      {sup.address ? (
                        <div className="flex items-start gap-1.5 text-slate-600">
                          <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span className="line-clamp-2">{sup.address}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">No address</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono">
                      <div className="font-bold text-dark">
                        ৳{Number(sup.totalBilled || 0).toLocaleString()}
                      </div>
                      <div
                        className={`text-[10px] font-bold ${
                          Number(sup.totalDue || 0) > 0 ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {Number(sup.totalDue || 0) > 0
                          ? `Due: ৳${Number(sup.totalDue || 0).toLocaleString()}`
                          : 'Paid / No Due'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(sup)}
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-full cursor-pointer transition-colors ${
                          sup.isActive
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {sup.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/suppliers/${sup.id}`}
                          className="h-8 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer"
                          title="View Supplier History, Vouchers & Payments"
                        >
                          <History className="h-3.5 w-3.5" />
                          <span>History</span>
                        </Link>
                        <Link
                          to={`/suppliers/edit/${sup.id}`}
                          className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-emerald-700 transition-colors cursor-pointer"
                          title="Edit Supplier Depot"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(sup)}
                          className="p-2 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-600 transition-colors cursor-pointer"
                          title="Delete Supplier Depot"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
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
          noun="supplier depots"
          onPageChange={setPage}
          onLimitChange={(lim) => {
            setLimit(lim);
            setPage(1);
          }}
          limits={[5, 10, 20, 50]}
          alwaysShowPages
        />
      </div>

      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Supplier Depot"
        itemName={deleteTarget?.companyName}
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default SuppliersPage;
