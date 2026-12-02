import React, { useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Check,
  X,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { Pagination } from '../../../components/common/Pagination';
import { DeleteConfirmModal } from '../../../components/common/DeleteConfirmModal';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select';

export interface CatalogItem {
  id: string;
  name: string;
  secondaryValue?: string | null;
  zone?: string | null;
  isActive: boolean;
}

interface CatalogManagerTabProps {
  icon: LucideIcon;
  nounPlural: string;
  nounSingular: string;
  primaryLabel: string;
  primaryPlaceholder: string;
  secondaryLabel: string;
  secondaryPlaceholder: string;
  zoneOptions?: string[];
  items: CatalogItem[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
  isLoading: boolean;
  isSaving: boolean;
  isSeeding: boolean;
  isDeleting: boolean;
  search: string;
  onSearchChange: (val: string) => void;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  onSeedDefaults: () => Promise<any>;
  onCreate: (payload: { name: string; secondaryValue?: string; zone?: string }) => Promise<any>;
  onUpdate: (id: string, payload: { name?: string; secondaryValue?: string; zone?: string; isActive?: boolean }) => Promise<any>;
  onDelete: (id: string) => Promise<any>;
}

export const CatalogManagerTab: React.FC<CatalogManagerTabProps> = ({
  icon: Icon,
  nounPlural,
  nounSingular,
  primaryLabel,
  primaryPlaceholder,
  secondaryLabel,
  secondaryPlaceholder,
  zoneOptions,
  items,
  pagination,
  isLoading,
  isSaving,
  isSeeding,
  isDeleting,
  search,
  onSearchChange,
  onPageChange,
  onLimitChange,
  onSeedDefaults,
  onCreate,
  onUpdate,
  onDelete,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [secondaryValue, setSecondaryValue] = useState('');
  const [zone, setZone] = useState(zoneOptions?.[0] || '');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CatalogItem | null>(null);

  const openAdd = () => {
    setEditingId(null);
    setName('');
    setSecondaryValue('');
    setZone(zoneOptions?.[0] || '');
    setShowForm(true);
    setNotice(null);
  };

  const openEdit = (item: CatalogItem) => {
    setEditingId(item.id);
    setName(item.name);
    setSecondaryValue(item.secondaryValue || '');
    setZone(item.zone || zoneOptions?.[0] || '');
    setShowForm(true);
    setNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    if (!name.trim()) {
      return setNotice({ type: 'error', message: `${primaryLabel} is required.` });
    }

    try {
      const payload = {
        name: name.trim(),
        secondaryValue: secondaryValue.trim() || undefined,
        zone: zoneOptions ? zone : undefined,
      };

      if (editingId) {
        const res = await onUpdate(editingId, payload);
        setNotice({ type: 'success', message: res?.message || `${nounSingular} updated.` });
      } else {
        const res = await onCreate(payload);
        setNotice({ type: 'success', message: res?.message || `${nounSingular} created.` });
      }
      setShowForm(false);
      setEditingId(null);
    } catch (err: any) {
      setNotice({ type: 'error', message: err?.data?.message || `Failed to save ${nounSingular.toLowerCase()}.` });
    }
  };

  const handleToggleStatus = async (item: CatalogItem) => {
    try {
      await onUpdate(item.id, { isActive: !item.isActive });
    } catch (err: any) {
      setNotice({ type: 'error', message: err?.data?.message || 'Failed to update status.' });
    }
  };

  const handleSeed = async () => {
    try {
      const res = await onSeedDefaults();
      setNotice({ type: 'success', message: res?.message || `Default ${nounPlural.toLowerCase()} loaded.` });
    } catch (err: any) {
      setNotice({ type: 'error', message: err?.data?.message || 'Failed to load defaults.' });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await onDelete(deleteTarget.id);
      setNotice({ type: 'success', message: `${nounSingular} "${deleteTarget.name}" deleted.` });
      setDeleteTarget(null);
    } catch (err: any) {
      setNotice({ type: 'error', message: err?.data?.message || `Failed to delete ${nounSingular.toLowerCase()}.` });
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {notice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-medium flex items-center justify-between gap-2 ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{notice.message}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search + Actions Bar */}
      <div className="bg-white rounded-3xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              onSearchChange(e.target.value);
              onPageChange(1);
            }}
            placeholder={`Search ${nounPlural.toLowerCase()}...`}
            className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleSeed}
            disabled={isSeeding}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span>{isSeeding ? 'Loading...' : `Load Default ${nounPlural}`}</span>
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-emerald-600/20 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>+ Add {nounSingular}</span>
          </button>
        </div>
      </div>

      {/* Inline Add / Edit Card (NO MODAL) */}
      {showForm && (
        <div className="bg-white rounded-3xl p-6 border-2 border-emerald-500/30 shadow-xl shadow-emerald-500/5 space-y-4 animate-in slide-in-from-top-3 duration-150">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-bold text-dark text-sm flex items-center gap-2">
              <Icon className="h-4 w-4 text-emerald-600" />
              <span>{editingId ? `Edit ${nounSingular}` : `Add New ${nounSingular}`}</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className={`grid grid-cols-1 ${zoneOptions ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-4`}>
              <div className="space-y-1">
                <label className="font-bold text-slate-700">
                  {primaryLabel} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={primaryPlaceholder}
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  required
                />
              </div>

              {zoneOptions && (
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Storage Zone</label>
                  <Select value={zone} onValueChange={setZone}>
                    <SelectTrigger className="h-9.5 bg-white">
                      <SelectValue placeholder="Select storage zone" />
                    </SelectTrigger>
                    <SelectContent>
                      {zoneOptions.map((z) => (
                        <SelectItem key={z} value={z}>
                          {z}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1">
                <label className="font-bold text-slate-700">{secondaryLabel}</label>
                <input
                  type="text"
                  value={secondaryValue}
                  onChange={(e) => setSecondaryValue(e.target.value)}
                  placeholder={secondaryPlaceholder}
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="h-9 px-4 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="h-9 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                <span>{editingId ? `Update ${nounSingular}` : `Save ${nounSingular}`}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Paginated Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center text-slate-400">Loading {nounPlural.toLowerCase()}...</div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <Icon className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="font-bold text-dark text-sm">No {nounPlural.toLowerCase()} found</p>
            <p className="text-xs text-slate-400">
              Click "+ Add {nounSingular}" or "Load Default {nounPlural}" to populate your list.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 w-12 text-center">#</th>
                  <th className="py-3 px-4">{primaryLabel}</th>
                  {zoneOptions && <th className="py-3 px-4">Storage Zone</th>}
                  <th className="py-3 px-4">{secondaryLabel}</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4 text-center font-mono text-slate-400 font-bold">
                      {(pagination.page - 1) * pagination.limit + idx + 1}
                    </td>
                    <td className="py-3 px-4 font-bold text-dark">{item.name}</td>
                    {zoneOptions && (
                      <td className="py-3 px-4">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                            item.zone?.includes('Cold')
                              ? 'bg-cyan-50 text-cyan-800 border-cyan-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {item.zone || 'Room Temp'}
                        </span>
                      </td>
                    )}
                    <td className="py-3 px-4 text-slate-600">
                      {item.secondaryValue || <span className="text-slate-400 italic">—</span>}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(item)}
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full cursor-pointer ${
                          item.isActive
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {item.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-emerald-700 cursor-pointer"
                          title={`Edit ${nounSingular}`}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="p-2 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                          title={`Delete ${nounSingular}`}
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
          itemsPerPage={pagination.limit}
          noun={nounPlural.toLowerCase()}
          onPageChange={onPageChange}
          onLimitChange={(lim) => {
            onLimitChange(lim);
            onPageChange(1);
          }}
          limits={[5, 10, 20, 50]}
        />
      </div>

      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={`Delete ${nounSingular}`}
        itemName={deleteTarget?.name}
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default CatalogManagerTab;
