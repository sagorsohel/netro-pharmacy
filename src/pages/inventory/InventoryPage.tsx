import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useGetMedicinesQuery,
  useDeleteMedicineMutation,
} from '../../store/api/medicineApi';
import { useGetCategoriesQuery } from '../../store/api/productCatalogApi';
import { useAppSelector } from '../../store/hooks';
import {
  Pill,
  Search,
  PlusCircle,
  AlertTriangle,
  Edit2,
  Trash2,
  Calendar,
  MapPin,
  Eye,
  Barcode,
  PackagePlus,
  CheckCircle2,
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import { Pagination } from '../../components/common/Pagination';
import { DeleteConfirmModal } from '../../components/common/DeleteConfirmModal';
import { RestockModal } from '../../components/inventory/RestockModal';
import type { Medicine } from '../../store/api/medicineApi';
import { canAccess } from '../../lib/permissions';

type ExpiryTab = 'all' | 'alert' | 'soon' | 'expired';

const localToday = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};
/** days until the expiry date (negative = already expired), null if no valid date */
const daysLeft = (ymd?: string | null) => {
  const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return Math.round((new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() - localToday()) / 86400000);
};
const fmtExp = (ymd?: string | null) => {
  const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return ymd || '—';
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const InventoryPage: React.FC = () => {
  const { pharmacy, user } = useAppSelector((state) => state.auth);
  const pharmacyId = pharmacy?.id || 1001;

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [expiryTab, setExpiryTab] = useState<ExpiryTab>(() => {
    const q = new URLSearchParams(window.location.search).get('expiry');
    return q === 'expired' || q === 'soon' || q === 'alert' ? q : 'all';
  });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(12);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [restockTarget, setRestockTarget] = useState<Medicine | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  };

  const { data: categoriesRes } = useGetCategoriesQuery({ pharmacyId, isActive: true, limit: 100 });
  const categories = categoriesRes?.data || [];

  const { data: response, isLoading } = useGetMedicinesQuery({
    search: search.trim() || undefined,
    category: categoryFilter !== 'all' ? categoryFilter : undefined,
    lowStock: lowStockOnly ? true : undefined,
    expiry: expiryTab !== 'all' ? expiryTab : undefined,
    page,
    limit,
  });

  const [deleteMedicine, { isLoading: isDeleting }] = useDeleteMedicineMutation();
  const medicines = response?.data || [];
  const pagination = response?.pagination || { total: medicines.length, page: 1, limit, totalPages: 1 };
  const counts = response?.expiryCounts;

  const handleDelete = (id: string, name: string) => {
    setDeleteTarget({ id, name });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMedicine(deleteTarget.id).unwrap();
      setDeleteTarget(null);
    } catch (err: any) {
      alert(err?.data?.message || 'Failed to delete medicine.');
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6 select-none font-sans text-xs">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black tracking-tight text-dark flex items-center gap-2">
              <Pill className="h-5 w-5 text-emerald-600" />
              <span>Medicine Inventory & Stock</span>
            </h1>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              {pagination.total} Items Listed
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Multi-unit packaging (Cartons ➔ Strips ➔ Pieces), FEFO expiry tracking, and threshold alerts.
          </p>
        </div>

        {canAccess(user, 'stock_in') && (
        <Link
          to="/inventory/stock-in"
          className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm shadow-emerald-600/25 transition-all self-start sm:self-auto cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Stock-In New Medicine</span>
        </Link>
        )}
      </div>

      {/* 2. Search & Filters Bar */}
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
            placeholder="Search brand, generic, batch, supplier or scan barcode..."
            className="w-full h-9 pl-9 pr-4 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* Category Filter (shadcn Select) */}
          <Select
            value={categoryFilter}
            onValueChange={(val) => {
              setCategoryFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-48 h-9 bg-slate-50">
              <SelectValue placeholder="All Formats / Dosage" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Formats / Dosage</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.name}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Low Stock Toggle */}
          <button
            type="button"
            onClick={() => {
              setLowStockOnly(!lowStockOnly);
              setPage(1);
            }}
            className={`h-9 px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              lowStockOnly
                ? 'bg-amber-500 text-white border-amber-500 shadow-2xs'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Low Stock Only</span>
          </button>
        </div>
      </div>

      {/* Expiry tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: 'All medicines', n: counts?.all, cls: 'bg-emerald-600 text-white border-emerald-600', dot: '' },
            { id: 'alert', label: 'Expiry alert (expired + 90 days)', n: counts ? counts.expired + counts.soon : undefined, cls: 'bg-amber-500 text-white border-amber-500', dot: 'bg-amber-400' },
            { id: 'soon', label: 'Expiring within 90 days', n: counts?.soon, cls: 'bg-amber-500 text-white border-amber-500', dot: 'bg-amber-400' },
            { id: 'expired', label: 'Expired', n: counts?.expired, cls: 'bg-rose-600 text-white border-rose-600', dot: 'bg-rose-500' },
          ] as { id: ExpiryTab; label: string; n?: number; cls: string; dot: string }[]
        ).map((t) => {
          const active = expiryTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setExpiryTab(t.id);
                setPage(1);
              }}
              className={`h-9 px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                active ? t.cls : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.dot && !active && <span className={`h-2 w-2 rounded-full ${t.dot}`} />}
              {t.label}
              {t.n !== undefined && (
                <span className={`px-1.5 rounded-md text-[10px] font-mono ${active ? 'bg-white/25' : 'bg-slate-100'}`}>{t.n}</span>
              )}
            </button>
          );
        })}
      </div>

      {counts && counts.expired > 0 && expiryTab === 'all' && (
        <button
          type="button"
          onClick={() => {
            setExpiryTab('expired');
            setPage(1);
          }}
          className="w-full text-left rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 font-semibold flex items-center gap-2 cursor-pointer hover:bg-rose-100/70"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {counts.expired} medicine(s) have expired — remove them from the shelf. Click to see the list.
        </button>
      )}

      {/* 3. Medicines Inventory Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center text-slate-400">Loading stock inventory...</div>
        ) : medicines.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <Pill className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="font-bold text-dark text-sm">No medicines found</p>
            <p className="text-slate-400 text-xs">
              Click "Stock-In New Medicine" above to record a new medicine batch.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Medicine & Generic</th>
                  <th className="py-3 px-4">Packaging Breakdown</th>
                  <th className="py-3 px-4 text-center">Total Pieces</th>
                  <th className="py-3 px-4">Selling Prices</th>
                  <th className="py-3 px-4">Batch & Expiry</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {medicines.map((med) => {
                  const isLowStock = med.totalPieces <= med.minThresholdPieces;
                  const isOut = med.totalPieces <= 0;
                  const dl = daysLeft(med.expiryDate);
                  const isExpired = dl !== null && dl < 0;
                  const isSoon = dl !== null && dl >= 0 && dl <= 90;

                  return (
                    <tr
                      key={med.id}
                      className={`transition-colors ${
                        isExpired
                          ? 'bg-rose-50/80 hover:bg-rose-50 shadow-[inset_3px_0_0_#e11d48]'
                          : isSoon
                          ? 'bg-amber-50/70 hover:bg-amber-50 shadow-[inset_3px_0_0_#f59e0b]'
                          : 'hover:bg-slate-50/60'
                      }`}
                    >
                      {/* Name & Generic */}
                      <td className="py-3 px-4">
                        <Link to={`/inventory/${med.id}`} className="font-bold text-dark text-xs hover:text-primary hover:underline inline-flex items-center gap-2">
                          {med.imageUrl && <img src={med.imageUrl} alt="" className="h-7 w-7 rounded-lg object-cover border border-slate-100 shrink-0" />}
                          {med.name}
                        </Link>
                        <div className="text-[11px] text-slate-400">{med.generic}</div>
                        {med.sku && (
                          <div className="text-[10px] text-slate-400 font-mono inline-flex items-center gap-1 mt-0.5">
                            <Barcode className="h-3 w-3" />
                            {med.sku}
                          </div>
                        )}
                        <div className="flex items-center gap-1.5 flex-wrap mt-1">
                          <span className="text-[9px] font-semibold px-2 py-0.2 rounded-full bg-slate-100 text-slate-600 border border-slate-200 inline-block">
                            {med.category}
                          </span>
                          {med.rackLocation && (
                            <span className="text-[9px] font-bold px-2 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-0.5">
                              <MapPin className="h-2.5 w-2.5" />
                              {med.rackLocation}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Multi-unit breakdown */}
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                        <div>
                          <span className="font-bold text-dark">{med.cartonQty}</span> {med.mainPackaging || 'Boxes'}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {med.quantityPerBox || med.packetPerCarton} {med.subPackaging || 'strips'}/{med.mainPackaging || 'box'} • {med.quantityPerStrip || med.piecePerPacket} {med.smallestUnit || 'pcs'}/{med.subPackaging || 'strip'}
                        </div>
                      </td>

                      {/* Total Pieces In Stock */}
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`text-xs font-black px-2.5 py-1 rounded-xl font-mono ${
                            isOut
                              ? 'bg-rose-100 text-rose-700'
                              : isLowStock
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {Number(med.totalPieces).toLocaleString()} {med.smallestUnit || 'pcs'}
                        </span>
                      </td>

                      {/* Prices */}
                      <td className="py-3 px-4 font-mono">
                        <div className="font-bold text-dark text-xs">
                          ৳{Number(med.unitSellingPrice).toFixed(1)}{' '}
                          <span className="text-[10px] font-normal text-slate-400">/pc</span>
                        </div>
                        <div className="text-[10px] text-slate-500">
                          ৳{Number(med.stripSellingPrice).toFixed(1)}{' '}
                          <span className="text-[9px] text-slate-400">/strip</span>
                        </div>
                      </td>

                      {/* Batch & Expiry */}
                      <td className="py-3 px-4 text-[11px]">
                        <div className="font-mono text-slate-700 font-semibold">{med.batchNo}</div>
                        <div
                          className={`font-mono text-[10.5px] flex items-center gap-1 mt-0.5 ${
                            isExpired ? 'text-rose-700 font-bold' : isSoon ? 'text-amber-700 font-bold' : 'text-slate-500'
                          }`}
                        >
                          <Calendar className={`h-3 w-3 ${isExpired ? 'text-rose-500' : isSoon ? 'text-amber-500' : 'text-slate-300'}`} />
                          <span>Exp: {fmtExp(med.expiryDate)}</span>
                        </div>
                        {dl !== null && (isExpired || isSoon) && (
                          <span
                            className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[9.5px] font-black whitespace-nowrap ${
                              isExpired ? 'bg-rose-600 text-white' : 'bg-amber-100 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {isExpired ? `EXPIRED ${Math.abs(dl)} day${Math.abs(dl) === 1 ? '' : 's'} ago` : dl === 0 ? 'Expires today' : `${dl} day${dl === 1 ? '' : 's'} left`}
                          </span>
                        )}
                      </td>

                      {/* Stock Status */}
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isOut
                              ? 'bg-rose-100 text-rose-700'
                              : isLowStock
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {isOut ? 'Out of Stock' : isLowStock ? 'Low Stock' : 'In Stock'}
                        </span>
                        {isExpired && (
                          <div className="mt-1">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white">Expired</span>
                          </div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setRestockTarget(med)}
                            title="Add stock"
                            className="h-8 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                          >
                            <PackagePlus className="h-3.5 w-3.5" /> Add stock
                          </button>
                          <Link
                            to={`/inventory/${med.id}`}
                            title="Details"
                            className="h-8 px-2.5 rounded-xl border border-slate-200 hover:bg-white text-slate-600 hover:text-emerald-700 inline-flex items-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" /> Details
                          </Link>
                          <Link
                            to={`/inventory/edit/${med.id}`}
                            title="Edit Stock & Pricing"
                            className="h-8 w-8 rounded-xl border border-slate-200 hover:bg-white text-slate-600 hover:text-emerald-700 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Link>

                          <button
                            type="button"
                            onClick={() => handleDelete(med.id, med.name)}
                            title="Remove Medicine"
                            className="h-8 w-8 rounded-xl border border-slate-200 hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          itemsPerPage={limit}
          noun="medicines"
          onPageChange={setPage}
          onLimitChange={(lim) => {
            setLimit(lim);
            setPage(1);
          }}
          limits={[12, 20, 50]}
          alwaysShowPages
        />
      </div>

      <RestockModal medicine={restockTarget} onClose={() => setRestockTarget(null)} onDone={showToast} />

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl bg-dark text-white text-xs font-semibold shadow-xl flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {toast}
        </div>
      )}

      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Remove Medicine from Stock"
        itemName={deleteTarget?.name}
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default InventoryPage;
