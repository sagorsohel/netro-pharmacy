import React, { useState } from 'react';
import { useAppSelector } from '../../store/hooks';
import { useChangePasswordMutation } from '../../store/api/authApi';
import {
  useGetPackagingPresetsQuery,
  useCreatePackagingPresetMutation,
  useUpdatePackagingPresetMutation,
  useDeletePackagingPresetMutation,
  type PackagingPreset,
} from '../../store/api/packagingPresetApi';
import {
  Settings,
  Store,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Phone,
  Mail,
  MapPin,
  FileBadge,
  Boxes,
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  Sparkles,
  Layers,
  ArrowRight,
  Package,
  Coins,
} from 'lucide-react';
import { DeleteConfirmModal } from '../../components/common/DeleteConfirmModal';
import { StartFreshCard } from '../../components/settings/StartFreshCard';
import { MembershipRulesCard } from '../../components/settings/MembershipRulesCard';

export const SettingsPage: React.FC = () => {
  const { user, pharmacy } = useAppSelector((state) => state.auth);
  const pharmacyId = pharmacy?.id || 1001;

  // Active Tab: 'profile' | 'packaging' | 'membership' (membership is main branch, read-only)
  const [activeTab, setActiveTab] = useState<'profile' | 'packaging' | 'membership'>(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t === 'profile') return 'profile';
    if (t === 'membership' && pharmacy?.isMainBranch) return 'membership';
    return 'packaging';
  });

  // Change Password State
  const [changePassword, { isLoading: isChangingPass }] = useChangePasswordMutation();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [passNotification, setPassNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Packaging Presets RTK Query
  const { data: presetsResponse, isLoading: isLoadingPresets } = useGetPackagingPresetsQuery({ pharmacyId });
  const [createPreset, { isLoading: isCreatingPreset }] = useCreatePackagingPresetMutation();
  const [updatePreset, { isLoading: isUpdatingPreset }] = useUpdatePackagingPresetMutation();
  const [deletePreset, { isLoading: isDeletingPreset }] = useDeletePackagingPresetMutation();

  // New / Edit Preset Form State
  const [showPresetForm, setShowPresetForm] = useState(false);
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [presetName, setPresetName] = useState('');
  const [mainPackaging, setMainPackaging] = useState('Box');
  const [subPackaging, setSubPackaging] = useState('Strip');
  const [smallestUnit, setSmallestUnit] = useState('Tablet');
  const [quantityPerBox, setQuantityPerBox] = useState<number>(10);
  const [quantityPerStrip, setQuantityPerStrip] = useState<number>(10);
  const [isDefault, setIsDefault] = useState(false);
  const [presetNotification, setPresetNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const presets = presetsResponse?.data || [];

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassNotification(null);

    if (!currentPassword) {
      return setPassNotification({ type: 'error', message: 'Current password is required.' });
    }
    if (newPassword.length < 6) {
      return setPassNotification({ type: 'error', message: 'New password must be at least 6 characters.' });
    }
    if (newPassword !== confirmPassword) {
      return setPassNotification({ type: 'error', message: 'New passwords do not match.' });
    }

    try {
      const res = await changePassword({
        currentPassword,
        newPassword,
      }).unwrap();

      setPassNotification({
        type: 'success',
        message: res.message || 'Password changed successfully!',
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPassNotification({
        type: 'error',
        message: err?.data?.message || 'Failed to change password. Verify your current password.',
      });
    }
  };

  const handleOpenAddPreset = () => {
    setEditingPresetId(null);
    setPresetName('');
    setMainPackaging('Box');
    setSubPackaging('Strip');
    setSmallestUnit('Tablet');
    setQuantityPerBox(10);
    setQuantityPerStrip(10);
    setIsDefault(presets.length === 0);
    setShowPresetForm(true);
    setPresetNotification(null);
  };

  const handleOpenEditPreset = (p: PackagingPreset) => {
    setEditingPresetId(p.id);
    setPresetName(p.name);
    setMainPackaging(p.mainPackaging || 'Box');
    setSubPackaging(p.subPackaging || 'Strip');
    setSmallestUnit(p.smallestUnit || 'Tablet');
    setQuantityPerBox(Number(p.quantityPerBox) || 10);
    setQuantityPerStrip(Number(p.quantityPerStrip) || 10);
    setIsDefault(Boolean(p.isDefault));
    setShowPresetForm(true);
    setPresetNotification(null);
  };

  const handleSavePreset = async (e: React.FormEvent) => {
    e.preventDefault();
    setPresetNotification(null);

    const nameToSave = presetName.trim() || `${mainPackaging} (${quantityPerBox}×${quantityPerStrip} ${smallestUnit})`;

    if (quantityPerBox <= 0 || quantityPerStrip <= 0) {
      return setPresetNotification({ type: 'error', message: 'Quantities must be greater than zero.' });
    }

    try {
      if (editingPresetId) {
        await updatePreset({
          id: editingPresetId,
          data: {
            name: nameToSave,
            mainPackaging,
            subPackaging,
            smallestUnit,
            quantityPerBox,
            quantityPerStrip,
            isDefault,
          },
        }).unwrap();
        setPresetNotification({ type: 'success', message: 'Packaging preset updated successfully.' });
      } else {
        await createPreset({
          name: nameToSave,
          mainPackaging,
          subPackaging,
          smallestUnit,
          quantityPerBox,
          quantityPerStrip,
          isDefault,
        }).unwrap();
        setPresetNotification({ type: 'success', message: 'Packaging preset created and stored successfully.' });
      }

      setShowPresetForm(false);
      setEditingPresetId(null);
    } catch (err: any) {
      setPresetNotification({
        type: 'error',
        message: err?.data?.message || 'Failed to save packaging preset.',
      });
    }
  };

  const handleDeletePreset = (id: string, name: string) => {
    setDeleteTarget({ id, name });
  };

  const confirmDeletePreset = async () => {
    if (!deleteTarget) return;
    try {
      await deletePreset(deleteTarget.id).unwrap();
      setPresetNotification({ type: 'success', message: `Preset "${deleteTarget.name}" deleted.` });
      setDeleteTarget(null);
    } catch (err: any) {
      setPresetNotification({ type: 'error', message: err?.data?.message || 'Failed to delete preset.' });
      setDeleteTarget(null);
    }
  };

  const handleSetDefault = async (p: PackagingPreset) => {
    try {
      await updatePreset({
        id: p.id,
        data: { isDefault: true },
      }).unwrap();
      setPresetNotification({ type: 'success', message: `"${p.name}" is now default packaging preset.` });
    } catch (err: any) {
      setPresetNotification({ type: 'error', message: err?.data?.message || 'Failed to set default preset.' });
    }
  };

  // Preset calculation
  const totalUnitsPerBox = quantityPerBox * quantityPerStrip;

  return (
    <div className="max-w-5xl mx-auto space-y-6 select-none font-sans text-xs pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-dark tracking-tight flex items-center gap-2">
            <Settings className="h-5 w-5 text-emerald-600" />
            <span>Pharmacy Settings & Packaging System</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure medicine packaging presets, manage outlet profile, and change account passwords.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-2xl border border-slate-200/80 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('packaging')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'packaging'
                ? 'bg-white text-emerald-700 shadow-sm shadow-slate-200'
                : 'text-slate-600 hover:text-dark'
            }`}
          >
            <Boxes className="h-4 w-4" />
            <span>Packaging Settings (প্যাকেজিং প্রিসেট)</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 font-mono">
              {presets.length}
            </span>
          </button>
          {pharmacy?.isMainBranch && (
            <button
              type="button"
              onClick={() => setActiveTab('membership')}
              className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'membership'
                  ? 'bg-white text-emerald-700 shadow-sm shadow-slate-200'
                  : 'text-slate-600 hover:text-dark'
              }`}
            >
              <Coins className="h-4 w-4" />
              <span>Membership &amp; Points</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-white text-emerald-700 shadow-sm shadow-slate-200'
                : 'text-slate-600 hover:text-dark'
            }`}
          >
            <Store className="h-4 w-4" />
            <span>Profile & Security (প্রোফাইল)</span>
          </button>
        </div>
      </div>

      {/* Packaging Presets Tab */}
      {activeTab === 'packaging' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          {presetNotification && (
            <div
              className={`p-3.5 rounded-2xl border text-xs font-medium flex items-center justify-between gap-2 ${
                presetNotification.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              <div className="flex items-center gap-2">
                {presetNotification.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{presetNotification.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setPresetNotification(null)}
                className="text-slate-400 hover:text-dark cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Banner Explanation Card */}
          <div className="bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white rounded-3xl p-6 sm:p-7 shadow-lg shadow-emerald-900/10 relative overflow-hidden">
            <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-bold">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  <span>4-Step Simplified Packaging System</span>
                </div>
                <h2 className="text-lg font-black tracking-tight text-white">
                  ওষুধের প্যাকেজিং প্রিসেট কনফিগারেশন
                </h2>
                <p className="text-xs text-emerald-100/90 leading-relaxed">
                  এখানে আপনার ফার্মেসির ওষুধের প্যাকেজিং রুলস আগে থেকেই সেভ করে রাখুন। Medicine Add বা Stock-In করার সময় শুধু
                  প্রিসেট বেছে নিলেই সিস্টেম নিজে <strong className="text-white">Packaging Type</strong>, <strong className="text-white">Inner Packaging</strong>, <strong className="text-white">Qty Per Box</strong> ও <strong className="text-white">Qty Per Strip</strong> দিয়ে সর্বমোট ইউনিট হিসাব করে নিবে।
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-2 text-[11px] font-mono">
                  <span className="px-2.5 py-1 rounded-xl bg-black/20 backdrop-blur-sm text-emerald-100 border border-white/10">
                    1 Box = 10 Strips
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-emerald-300" />
                  <span className="px-2.5 py-1 rounded-xl bg-black/20 backdrop-blur-sm text-emerald-100 border border-white/10">
                    1 Strip = 10 Tablets
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-emerald-300" />
                  <span className="px-2.5 py-1 rounded-xl bg-amber-400 text-slate-900 font-bold">
                    Total = 100 Tablets
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleOpenAddPreset}
                className="self-start md:self-center px-5 py-3 rounded-2xl bg-white text-emerald-800 hover:bg-emerald-50 font-bold text-xs flex items-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer shrink-0"
              >
                <Plus className="h-4 w-4 text-emerald-600" />
                <span>+ নতুন প্রিসেট যোগ করুন</span>
              </button>
            </div>
          </div>

          {/* Form Modal / Collapsible Section */}
          {showPresetForm && (
            <div className="bg-white rounded-3xl p-6 sm:p-7 border-2 border-emerald-500/30 shadow-xl shadow-emerald-500/5 space-y-5 animate-in slide-in-from-top-4 duration-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Layers className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-dark text-sm">
                      {editingPresetId ? 'প্রিসেট সম্পাদনা করুন (Edit Packaging Preset)' : 'নতুন প্যাকেজিং প্রিসেট তৈরি করুন (Add New Preset)'}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      নিচের ৪টি মান পূরণ করুন, সিস্টেম স্বয়ংক্রিয়ভাবে মোট ট্যাবলেট/ইউনিট হিসাব করবে
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPresetForm(false)}
                  className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-dark cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSavePreset} className="space-y-5">
                {/* Preset Name */}
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 flex items-center justify-between">
                    <span>প্রিসেটের নাম (Preset Display Name)</span>
                    <span className="text-[11px] text-slate-400 font-normal">যেমন: Tablet Standard 10x10, Syrup Bottle 100ml</span>
                  </label>
                  <input
                    type="text"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder="e.g. Napa Standard (10 Strips × 10 Tabs = 100 Tabs)"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>

                {/* 4 Core Fields Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Field 1: Packaging Type */}
                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700">
                      1. Packaging Type (বক্স / বোতল ইত্যাদি) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={mainPackaging}
                      onChange={(e) => setMainPackaging(e.target.value)}
                      placeholder="Box / Bottle / Tube"
                      className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      required
                    />
                    <div className="flex flex-wrap gap-1 pt-1">
                      {['Box', 'Bottle', 'Tube', 'Vial', 'Packet'].map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setMainPackaging(item)}
                          className={`text-[10px] px-2 py-0.5 rounded-lg border cursor-pointer font-medium ${
                            mainPackaging === item
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Field 2: Inner Packaging */}
                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700">
                      2. Inner Packaging (স্ট্রিপ / পাতা ইত্যাদি) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={subPackaging}
                      onChange={(e) => setSubPackaging(e.target.value)}
                      placeholder="Strip / Bottle / Tube"
                      className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      required
                    />
                    <div className="flex flex-wrap gap-1 pt-1">
                      {['Strip', 'Sachet', 'Piece', 'Bottle', 'Tube', 'Vial'].map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setSubPackaging(item)}
                          className={`text-[10px] px-2 py-0.5 rounded-lg border cursor-pointer font-medium ${
                            subPackaging === item
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Smallest Unit */}
                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700">
                      Smallest Unit (ট্যাবলেট / ml / পিস) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={smallestUnit}
                      onChange={(e) => setSmallestUnit(e.target.value)}
                      placeholder="Tablet / Capsule / ml"
                      className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      required
                    />
                    <div className="flex flex-wrap gap-1 pt-1">
                      {['Tablet', 'Capsule', 'ml', 'Drops', 'gm', 'Piece'].map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setSmallestUnit(item)}
                          className={`text-[10px] px-2 py-0.5 rounded-lg border cursor-pointer font-medium ${
                            smallestUnit === item
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Field 3: Quantity Per Box */}
                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700">
                      3. Qty Per Box (বক্সে কয়টি {subPackaging}) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={quantityPerBox}
                      onChange={(e) => setQuantityPerBox(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      required
                    />
                    <span className="text-[10px] text-slate-400 block">
                      ১ {mainPackaging}-এ কয়টি {subPackaging} থাকে
                    </span>
                  </div>

                  {/* Field 4: Quantity Per Strip */}
                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700">
                      4. Qty Per Strip (স্ট্রিপে কয়টি {smallestUnit}) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={quantityPerStrip}
                      onChange={(e) => setQuantityPerStrip(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      required
                    />
                    <span className="text-[10px] text-slate-400 block">
                      ১ {subPackaging}-এ কয়টি {smallestUnit} থাকে
                    </span>
                  </div>
                </div>

                {/* Live Visual Calculation Card matching user spec */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-cyan-50 border border-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-black">
                      =
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                        লাইভ কনভার্শন হিসাব (Live Auto Calculation)
                      </span>
                      <div className="text-xs font-bold text-slate-800 mt-0.5 flex items-center gap-2">
                        <span>1 {mainPackaging} = {quantityPerBox} {subPackaging}s</span>
                        <span className="text-slate-300">•</span>
                        <span>1 {subPackaging} = {quantityPerStrip} {smallestUnit}s</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-center sm:text-right bg-white px-4 py-2 rounded-2xl border border-emerald-200 shadow-sm">
                    <span className="text-[10px] text-slate-400 font-bold block uppercase">
                      Total per 1 {mainPackaging}
                    </span>
                    <span className="text-base font-black text-emerald-700 font-mono">
                      {totalUnitsPerBox.toLocaleString()} {smallestUnit}s
                    </span>
                  </div>
                </div>

                {/* Default switch */}
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isDefaultPreset"
                    checked={isDefault}
                    onChange={(e) => setIsDefault(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <label htmlFor="isDefaultPreset" className="font-bold text-slate-700 cursor-pointer text-xs">
                    ফার্মেসির ডিফল্ট প্রিসেট হিসেবে সেট করুন (Set as Primary Default Preset)
                  </label>
                </div>

                {/* Form Buttons */}
                <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowPresetForm(false)}
                    className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-xs cursor-pointer"
                  >
                    Cancel (বাতিল)
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingPreset || isUpdatingPreset}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm shadow-emerald-600/25 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isCreatingPreset || isUpdatingPreset ? (
                      <>
                        <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" />
                        <span>{editingPresetId ? 'Update Preset' : 'Save Preset (সংরক্ষণ করুন)'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Stored Presets List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-dark text-sm flex items-center gap-2">
                <Package className="h-4 w-4 text-emerald-600" />
                <span>ফার্মেসিতে সংরক্ষিত প্রিসেটসমূহ (Configured Packaging Presets)</span>
              </h3>
              <span className="text-[11px] text-slate-500 font-medium">
                {presets.length} Presets Available
              </span>
            </div>

            {isLoadingPresets ? (
              <div className="py-12 text-center text-slate-400">Loading saved presets...</div>
            ) : presets.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 border border-slate-100 text-center space-y-3">
                <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  <Boxes className="h-6 w-6" />
                </div>
                <h4 className="font-bold text-dark text-sm">কোনো প্রিসেট পাওয়া যায়নি</h4>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  আপনার ফার্মেসির জন্য ওষুধ প্যাকেজিং রুলস সেট করতে উপরের "নতুন প্রিসেট যোগ করুন" বাটনে ক্লিক করুন।
                </p>
                <button
                  type="button"
                  onClick={handleOpenAddPreset}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs cursor-pointer inline-flex items-center gap-2"
                >
                  <Plus className="h-4 w-4" />
                  <span>প্রিসেট তৈরি করুন</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {presets.map((preset) => {
                  const total = (Number(preset.quantityPerBox) || 1) * (Number(preset.quantityPerStrip) || 1);
                  return (
                    <div
                      key={preset.id}
                      className={`bg-white rounded-3xl p-5 border transition-all space-y-4 hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] relative group ${
                        preset.isDefault
                          ? 'border-emerald-300 ring-2 ring-emerald-500/10 shadow-sm'
                          : 'border-slate-100'
                      }`}
                    >
                      {/* Top Row: Name and default badge */}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="font-black text-dark text-xs">{preset.name}</h4>
                            {preset.isDefault && (
                              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1">
                                <Check className="h-2.5 w-2.5" /> Primary Default
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 mt-0.5 block">
                            {preset.mainPackaging} → {preset.subPackaging} → {preset.smallestUnit}
                          </span>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title="Edit Preset"
                            onClick={() => handleOpenEditPreset(preset)}
                            className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-emerald-700 transition-colors cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete Preset"
                            disabled={isDeletingPreset}
                            onClick={() => handleDeletePreset(preset.id, preset.name)}
                            className="p-1.5 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Visual 4-Step Breakdown Table */}
                      <div className="bg-slate-50/80 rounded-2xl p-3 border border-slate-100 space-y-2">
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <span className="text-[10px] text-slate-400 block font-medium">1. Packaging Type</span>
                            <span className="font-bold text-dark">{preset.mainPackaging}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block font-medium">2. Inner Packaging</span>
                            <span className="font-bold text-dark">{preset.subPackaging}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block font-medium">3. Qty Per {preset.mainPackaging}</span>
                            <span className="font-mono font-bold text-emerald-700">{preset.quantityPerBox} {preset.subPackaging}s</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block font-medium">4. Qty Per {preset.subPackaging}</span>
                            <span className="font-mono font-bold text-emerald-700">{preset.quantityPerStrip} {preset.smallestUnit}s</span>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                            Total Yield / {preset.mainPackaging}:
                          </span>
                          <span className="text-xs font-black font-mono text-emerald-800 bg-emerald-100/70 px-2 py-0.5 rounded-lg">
                            {total.toLocaleString()} {preset.smallestUnit}s
                          </span>
                        </div>
                      </div>

                      {/* Bottom action: Set as Default if not already */}
                      {!preset.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(preset)}
                          className="w-full py-1.5 rounded-xl bg-slate-50 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 font-bold text-[11px] border border-slate-200/70 hover:border-emerald-200 transition-all cursor-pointer"
                        >
                          Make Default for Medicine Add
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Profile & Security Tab */}
      {activeTab === 'profile' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          {passNotification && (
            <div
              className={`p-3.5 rounded-2xl border text-xs font-medium flex items-center gap-2 ${
                passNotification.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {passNotification.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{passNotification.message}</span>
            </div>
          )}

          {/* Grid: 2 Columns */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Column: Branch & Profile Cards */}
            <div className="space-y-6">
              {/* Branch Outlet Info Card */}
              <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-4">
                <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                  {pharmacy?.logoUrl ? (
                    <img
                      src={pharmacy.logoUrl}
                      alt={pharmacy.name || 'Pharmacy Logo'}
                      className="h-12 w-12 rounded-2xl object-cover border border-slate-200 bg-white shrink-0"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center ring-1 ring-emerald-500/20 shrink-0">
                      <Store className="h-5 w-5" />
                    </div>
                  )}
                  <div>
                    <h3 className="font-bold text-dark text-sm">
                      {pharmacy?.name || 'Netro Care Pharmacy'}
                    </h3>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      Branch Code #{pharmacy?.id || '1001'}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 text-slate-600">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">
                        Physical Address
                      </span>
                      <span className="font-medium text-dark">{pharmacy?.address || 'Not specified'}</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Phone className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">
                        Outlet Phone
                      </span>
                      <span className="font-medium text-dark">{pharmacy?.phone || 'Not specified'}</span>
                    </div>
                  </div>

                  {pharmacy?.licenseNo && (
                    <div className="flex items-start gap-2.5">
                      <FileBadge className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">
                          Drug License No
                        </span>
                        <span className="font-mono font-bold text-dark">{pharmacy.licenseNo}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* User Account Profile Card */}
              <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-4">
                <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                  <div className="h-10 w-10 rounded-full bg-emerald-500/10 text-emerald-700 font-bold flex items-center justify-center text-sm ring-1 ring-emerald-500/20">
                    {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div>
                    <h3 className="font-bold text-dark text-sm">{user?.name || 'Staff User'}</h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 capitalize">
                      {user?.role || 'Staff'}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 text-slate-600">
                  <div className="flex items-center gap-2.5">
                    <Phone className="h-4 w-4 text-slate-400" />
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">
                        Login Phone Number
                      </span>
                      <span className="font-mono font-bold text-dark">{user?.phone || 'None'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 text-slate-400" />
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">
                        Email Address
                      </span>
                      <span className="font-medium text-dark">{user?.email || 'None'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Change Password Card */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="h-10 w-10 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center ring-1 ring-amber-500/20">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-dark text-sm">Change Account Password</h3>
                  <p className="text-[11px] text-slate-400">Update your individual login password</p>
                </div>
              </div>

              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Current Password</label>
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">New Password</label>
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password (min 6 chars)"
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Confirm New Password</label>
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-type new password"
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="text-[11px] font-bold text-slate-500 hover:text-dark flex items-center gap-1 cursor-pointer"
                  >
                    {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{showPass ? 'Hide Passwords' : 'Show Passwords'}</span>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isChangingPass}
                  className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/25 transition-all disabled:opacity-50 cursor-pointer mt-4"
                >
                  {isChangingPass ? (
                    <>
                      <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Updating Password...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4" />
                      <span>Update Password</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
          {user?.role === 'owner' && <StartFreshCard />}
        </div>
      )}

      {/* Membership & Points Tab (Main Branch, Read-Only) */}
      {activeTab === 'membership' && pharmacy?.isMainBranch && (
        <div className="animate-in fade-in duration-150">
          <MembershipRulesCard />
        </div>
      )}

      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Packaging Preset"
        itemName={deleteTarget?.name}
        isLoading={isDeletingPreset}
        onConfirm={confirmDeletePreset}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default SettingsPage;
