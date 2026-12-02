import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../store/hooks';
import {
  useGetUnitsQuery,
  useSeedDefaultUnitsMutation,
  useCreateUnitMutation,
  useUpdateUnitMutation,
  useDeleteUnitMutation,
  type PharmacyUnit,
} from '../../store/api/unitApi';
import {
  useGetPackagingPresetsQuery,
  useCreatePackagingPresetMutation,
  useUpdatePackagingPresetMutation,
  useDeletePackagingPresetMutation,
  type PackagingPreset,
} from '../../store/api/packagingPresetApi';
import {
  useGetCategoriesQuery,
  useSeedDefaultCategoriesMutation,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
  useGetGenericsQuery,
  useSeedDefaultGenericsMutation,
  useCreateGenericMutation,
  useUpdateGenericMutation,
  useDeleteGenericMutation,
  useGetRacksQuery,
  useSeedDefaultRacksMutation,
  useCreateRackMutation,
  useUpdateRackMutation,
  useDeleteRackMutation,
  useGetDosageRulesQuery,
  useSeedDefaultDosageRulesMutation,
  useCreateDosageRuleMutation,
  useUpdateDosageRuleMutation,
  useDeleteDosageRuleMutation,
} from '../../store/api/productCatalogApi';
import {
  SlidersHorizontal,
  Ruler,
  Boxes,
  Plus,
  Search,
  Edit2,
  Trash2,
  Check,
  X,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Sparkles,
  PlusCircle,
  Tag,
  FlaskConical,
  MapPin,
  Utensils,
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
import { CatalogManagerTab } from './components/CatalogManagerTab';

const UNIT_TYPE_SUGGESTIONS = [
  'Base Unit',
  'Strip / Pata',
  'Box',
  'Carton',
  'Liquid / Syrup',
  'Injection / Vial',
  'Tube / Cream',
];

const PACKING_TYPE_SUGGESTIONS = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Eye Drops',
  'Injection',
  'Ointment',
  'Sachet',
  'Inhaler',
];

export const ProductSettingsPage: React.FC = () => {
  const { pharmacy } = useAppSelector((state) => state.auth);
  const pharmacyId = pharmacy?.id || 1001;

  type SettingsTab = 'units' | 'packing' | 'categories' | 'generics' | 'racks' | 'dosage';
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab') as SettingsTab | null;
  const [activeTab, setActiveTabState] = useState<SettingsTab>(
    tabFromUrl && ['units', 'packing', 'categories', 'generics', 'racks', 'dosage'].includes(tabFromUrl) ? tabFromUrl : 'units'
  );
  const setActiveTab = (t: SettingsTab) => {
    setActiveTabState(t);
    setSearchParams(t === 'units' ? {} : { tab: t }, { replace: true });
  };

  // =========================================================================
  // TABS 3, 4, 5: CATEGORIES, GENERICS & RACKS STATE
  // =========================================================================
  const [catSearch, setCatSearch] = useState('');
  const [catPage, setCatPage] = useState(1);
  const [catLimit, setCatLimit] = useState(10);
  const { data: catResponse, isLoading: isLoadingCats } = useGetCategoriesQuery({
    pharmacyId,
    search: catSearch.trim() || undefined,
    page: catPage,
    limit: catLimit,
  });
  const [seedCats, { isLoading: isSeedingCats }] = useSeedDefaultCategoriesMutation();
  const [createCat, { isLoading: isCreatingCat }] = useCreateCategoryMutation();
  const [updateCat, { isLoading: isUpdatingCat }] = useUpdateCategoryMutation();
  const [deleteCat, { isLoading: isDeletingCat }] = useDeleteCategoryMutation();
  const categories = catResponse?.data || [];
  const catPagination = catResponse?.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 };

  const [genSearch, setGenSearch] = useState('');
  const [genPage, setGenPage] = useState(1);
  const [genLimit, setGenLimit] = useState(10);
  const { data: genResponse, isLoading: isLoadingGens } = useGetGenericsQuery({
    pharmacyId,
    search: genSearch.trim() || undefined,
    page: genPage,
    limit: genLimit,
  });
  const [seedGens, { isLoading: isSeedingGens }] = useSeedDefaultGenericsMutation();
  const [createGen, { isLoading: isCreatingGen }] = useCreateGenericMutation();
  const [updateGen, { isLoading: isUpdatingGen }] = useUpdateGenericMutation();
  const [deleteGen, { isLoading: isDeletingGen }] = useDeleteGenericMutation();
  const generics = genResponse?.data || [];
  const genPagination = genResponse?.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 };

  const [rackSearch, setRackSearch] = useState('');
  const [rackPage, setRackPage] = useState(1);
  const [rackLimit, setRackLimit] = useState(10);
  const { data: rackResponse, isLoading: isLoadingRacks } = useGetRacksQuery({
    pharmacyId,
    search: rackSearch.trim() || undefined,
    page: rackPage,
    limit: rackLimit,
  });
  const [seedRacks, { isLoading: isSeedingRacks }] = useSeedDefaultRacksMutation();
  const [createRack, { isLoading: isCreatingRack }] = useCreateRackMutation();
  const [updateRack, { isLoading: isUpdatingRack }] = useUpdateRackMutation();
  const [deleteRack, { isLoading: isDeletingRack }] = useDeleteRackMutation();
  const racks = rackResponse?.data || [];
  const rackPagination = rackResponse?.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 };

  // Dosage rules (খাওয়ার নিয়ম)
  const [doseSearch, setDoseSearch] = useState('');
  const [dosePage, setDosePage] = useState(1);
  const [doseLimit, setDoseLimit] = useState(10);
  const { data: doseResponse, isLoading: isLoadingDoses } = useGetDosageRulesQuery({
    pharmacyId,
    search: doseSearch.trim() || undefined,
    page: dosePage,
    limit: doseLimit,
  });
  const [seedDoses, { isLoading: isSeedingDoses }] = useSeedDefaultDosageRulesMutation();
  const [createDose, { isLoading: isCreatingDose }] = useCreateDosageRuleMutation();
  const [updateDose, { isLoading: isUpdatingDose }] = useUpdateDosageRuleMutation();
  const [deleteDose, { isLoading: isDeletingDose }] = useDeleteDosageRuleMutation();
  const doses = doseResponse?.data || [];
  const dosePagination = doseResponse?.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 };

  // =========================================================================
  // TAB 1: UNITS CRUD + PAGINATION STATE
  // =========================================================================
  const [unitSearch, setUnitSearch] = useState('');
  const [unitTypeFilter, setUnitTypeFilter] = useState('all');
  const [unitPage, setUnitPage] = useState(1);
  const [unitLimit, setUnitLimit] = useState(10);

  const { data: unitsResponse, isLoading: isLoadingUnits } = useGetUnitsQuery({
    pharmacyId,
    search: unitSearch.trim() || undefined,
    type: unitTypeFilter !== 'all' ? unitTypeFilter : undefined,
    page: unitPage,
    limit: unitLimit,
  });

  // Fetch all active units for dropdowns in Packing System tab
  const { data: allUnitsResponse } = useGetUnitsQuery({
    pharmacyId,
    isActive: true,
    page: 1,
    limit: 100,
  });

  const [seedDefaults, { isLoading: isSeeding }] = useSeedDefaultUnitsMutation();
  const [createUnit, { isLoading: isCreatingUnit }] = useCreateUnitMutation();
  const [updateUnit, { isLoading: isUpdatingUnit }] = useUpdateUnitMutation();
  const [deleteUnit, { isLoading: isDeletingUnit }] = useDeleteUnitMutation();

  const [deleteUnitTarget, setDeleteUnitTarget] = useState<PharmacyUnit | null>(null);
  const [deletePackTarget, setDeletePackTarget] = useState<PackagingPreset | null>(null);

  const [showUnitForm, setShowUnitForm] = useState(false);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [unitNameEn, setUnitNameEn] = useState('');
  const [unitNameBn, setUnitNameBn] = useState('');
  const [unitType, setUnitType] = useState('Base Unit');
  const [unitNotice, setUnitNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const units = unitsResponse?.data || [];
  const unitPagination = unitsResponse?.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 };
  const allActiveUnits = allUnitsResponse?.data || [];

  // =========================================================================
  // TAB 2: PACKING SYSTEM CRUD + PAGINATION STATE
  // =========================================================================
  const [packSearch, setPackSearch] = useState('');
  const [packTypeFilter, setPackTypeFilter] = useState('all');
  const [packPage, setPackPage] = useState(1);
  const packLimit = 6;

  const { data: packResponse, isLoading: isLoadingPacks } = useGetPackagingPresetsQuery({
    pharmacyId,
    search: packSearch.trim() || undefined,
    type: packTypeFilter !== 'all' ? packTypeFilter : undefined,
    page: packPage,
    limit: packLimit,
  });

  const [createPack, { isLoading: isCreatingPack }] = useCreatePackagingPresetMutation();
  const [updatePack, { isLoading: isUpdatingPack }] = useUpdatePackagingPresetMutation();
  const [deletePack, { isLoading: isDeletingPack }] = useDeletePackagingPresetMutation();

  const [showPackForm, setShowPackForm] = useState(false);
  const [editingPackId, setEditingPackId] = useState<string | null>(null);
  const [packName, setPackName] = useState('');
  const [packingType, setPackingType] = useState('Tablet');
  const [cartonUnit, setCartonUnit] = useState('Carton');
  const [mainPackaging, setMainPackaging] = useState('Box');
  const [subPackaging, setSubPackaging] = useState('Strip');
  const [smallestUnit, setSmallestUnit] = useState('Tablet');
  const [boxesPerCarton, setBoxesPerCarton] = useState<number>(10);
  const [quantityPerBox, setQuantityPerBox] = useState<number>(10);
  const [quantityPerStrip, setQuantityPerStrip] = useState<number>(10);
  const [isDefaultPack, setIsDefaultPack] = useState(false);
  const [packNotice, setPackNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const packingSystems = packResponse?.data || [];
  const packPagination = packResponse?.pagination || {
    total: packingSystems.length,
    page: 1,
    limit: packLimit,
    totalPages: 1,
  };

  // =========================================================================
  // HANDLERS: UNITS
  // =========================================================================
  const handleOpenAddUnit = () => {
    setEditingUnitId(null);
    setUnitNameEn('');
    setUnitNameBn('');
    setUnitType('Base Unit');
    setShowUnitForm(true);
    setUnitNotice(null);
  };

  const handleOpenEditUnit = (u: PharmacyUnit) => {
    setEditingUnitId(u.id);
    setUnitNameEn(u.nameEn);
    setUnitNameBn(u.nameBn || '');
    setUnitType(u.type);
    setShowUnitForm(true);
    setUnitNotice(null);
  };

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnitNotice(null);

    if (!unitNameEn.trim()) {
      return setUnitNotice({ type: 'error', message: 'Unit Name (English) is required.' });
    }
    if (!unitType.trim()) {
      return setUnitNotice({ type: 'error', message: 'Unit Type is required.' });
    }

    try {
      if (editingUnitId) {
        const res = await updateUnit({
          id: editingUnitId,
          data: {
            nameEn: unitNameEn.trim(),
            nameBn: unitNameBn.trim(),
            type: unitType.trim(),
          },
        }).unwrap();
        setUnitNotice({ type: 'success', message: res.message || 'Unit updated.' });
      } else {
        const res = await createUnit({
          nameEn: unitNameEn.trim(),
          nameBn: unitNameBn.trim(),
          type: unitType.trim(),
        }).unwrap();
        setUnitNotice({ type: 'success', message: res.message || 'Unit created.' });
      }
      setShowUnitForm(false);
      setEditingUnitId(null);
    } catch (err: any) {
      setUnitNotice({ type: 'error', message: err?.data?.message || 'Failed to save unit.' });
    }
  };

  const handleToggleUnitStatus = async (u: PharmacyUnit) => {
    try {
      await updateUnit({ id: u.id, data: { isActive: !u.isActive } }).unwrap();
    } catch (err: any) {
      setUnitNotice({ type: 'error', message: err?.data?.message || 'Failed to toggle unit status.' });
    }
  };

  const handleDeleteUnit = (u: PharmacyUnit) => {
    setDeleteUnitTarget(u);
  };

  const confirmDeleteUnit = async () => {
    if (!deleteUnitTarget) return;
    try {
      await deleteUnit(deleteUnitTarget.id).unwrap();
      setUnitNotice({ type: 'success', message: `Unit "${deleteUnitTarget.nameEn}" deleted.` });
      setDeleteUnitTarget(null);
    } catch (err: any) {
      setUnitNotice({ type: 'error', message: err?.data?.message || 'Failed to delete unit.' });
      setDeleteUnitTarget(null);
    }
  };

  const handleLoadDefaultUnits = async () => {
    try {
      const res = await seedDefaults().unwrap();
      setUnitNotice({ type: 'success', message: res.message });
    } catch (err: any) {
      setUnitNotice({ type: 'error', message: err?.data?.message || 'Failed to load defaults.' });
    }
  };

  // =========================================================================
  // HANDLERS: PACKING SYSTEM
  // =========================================================================
  const handleOpenAddPack = () => {
    setEditingPackId(null);
    setPackName('');
    setPackingType('Tablet');
    setCartonUnit('Carton');
    setMainPackaging('Box');
    setSubPackaging('Strip');
    setSmallestUnit('Tablet');
    setBoxesPerCarton(10);
    setQuantityPerBox(10);
    setQuantityPerStrip(10);
    setIsDefaultPack(false);
    setShowPackForm(true);
    setPackNotice(null);
  };

  const handleOpenEditPack = (p: PackagingPreset) => {
    setEditingPackId(p.id);
    setPackName(p.name);
    setPackingType(p.packingType || 'Tablet');
    setCartonUnit(p.cartonUnit || 'Carton');
    setMainPackaging(p.mainPackaging || 'Box');
    setSubPackaging(p.subPackaging || 'Strip');
    setSmallestUnit(p.smallestUnit || 'Tablet');
    setBoxesPerCarton(Number(p.boxesPerCarton) || 1);
    setQuantityPerBox(Number(p.quantityPerBox) || 10);
    setQuantityPerStrip(Number(p.quantityPerStrip) || 10);
    setIsDefaultPack(Boolean(p.isDefault));
    setShowPackForm(true);
    setPackNotice(null);
  };

  const handlePackingTypeQuickSelect = (t: string) => {
    setPackingType(t);
    if (t === 'Tablet') {
      setSmallestUnit('Tablet');
      setSubPackaging('Strip');
      setMainPackaging('Box');
      setCartonUnit('Carton');
      if (quantityPerStrip === 1) setQuantityPerStrip(10);
      if (quantityPerBox === 1) setQuantityPerBox(10);
    } else if (t === 'Capsule') {
      setSmallestUnit('Capsule');
      setSubPackaging('Strip');
      setMainPackaging('Box');
      setCartonUnit('Carton');
      if (quantityPerStrip === 1) setQuantityPerStrip(10);
    } else if (t === 'Syrup') {
      setSmallestUnit('Bottle');
      setSubPackaging('Bottle');
      setMainPackaging('Pack');
      setCartonUnit('Carton');
      setQuantityPerStrip(1);
      setQuantityPerBox(1);
      setBoxesPerCarton(24);
    } else if (t === 'Eye Drops') {
      setSmallestUnit('Drops');
      setSubPackaging('Vial');
      setMainPackaging('Box');
      setCartonUnit('Carton');
      setQuantityPerStrip(1);
      setQuantityPerBox(10);
    } else if (t === 'Ointment') {
      setSmallestUnit('Tube');
      setSubPackaging('Tube');
      setMainPackaging('Box');
      setCartonUnit('Carton');
      setQuantityPerStrip(1);
      setQuantityPerBox(10);
    } else if (t === 'Injection') {
      setSmallestUnit('Vial');
      setSubPackaging('Vial');
      setMainPackaging('Box');
      setCartonUnit('Carton');
      setQuantityPerStrip(1);
      setQuantityPerBox(5);
    }
  };

  const handleSavePack = async (e: React.FormEvent) => {
    e.preventDefault();
    setPackNotice(null);

    const totalBasePerCarton = boxesPerCarton * quantityPerBox * quantityPerStrip;
    const finalName =
      packName.trim() ||
      `${packingType} (${boxesPerCarton}×${quantityPerBox}×${quantityPerStrip} = ${totalBasePerCarton} ${smallestUnit}s)`;

    if (!packingType.trim()) {
      return setPackNotice({ type: 'error', message: 'Packing System Type is required.' });
    }

    try {
      const payload = {
        name: finalName,
        packingType: packingType.trim(),
        cartonUnit: cartonUnit.trim() || 'Carton',
        mainPackaging: mainPackaging.trim() || 'Box',
        subPackaging: subPackaging.trim() || 'Strip',
        smallestUnit: smallestUnit.trim() || 'Tablet',
        boxesPerCarton,
        quantityPerBox,
        quantityPerStrip,
        isDefault: isDefaultPack,
      };

      if (editingPackId) {
        const res = await updatePack({ id: editingPackId, data: payload }).unwrap();
        setPackNotice({ type: 'success', message: res.message || 'Packing System updated.' });
      } else {
        const res = await createPack(payload).unwrap();
        setPackNotice({ type: 'success', message: res.message || 'Packing System created.' });
      }
      setShowPackForm(false);
      setEditingPackId(null);
    } catch (err: any) {
      setPackNotice({ type: 'error', message: err?.data?.message || 'Failed to save Packing System.' });
    }
  };

  const handleDeletePack = (p: PackagingPreset) => {
    setDeletePackTarget(p);
  };

  const confirmDeletePack = async () => {
    if (!deletePackTarget) return;
    try {
      await deletePack(deletePackTarget.id).unwrap();
      setPackNotice({ type: 'success', message: `Packing System "${deletePackTarget.name}" deleted.` });
      setDeletePackTarget(null);
    } catch (err: any) {
      setPackNotice({ type: 'error', message: err?.data?.message || 'Failed to delete Packing System.' });
      setDeletePackTarget(null);
    }
  };

  const handleSetDefaultPack = async (p: PackagingPreset) => {
    try {
      await updatePack({ id: p.id, data: { isDefault: true } }).unwrap();
      setPackNotice({ type: 'success', message: `"${p.name}" set as default Packing System.` });
    } catch (err: any) {
      setPackNotice({ type: 'error', message: err?.data?.message || 'Failed to set default.' });
    }
  };

  // Preview math inside Packing System form
  const stripsPerCarton = boxesPerCarton * quantityPerBox;
  const basePerBox = quantityPerBox * quantityPerStrip;
  const basePerCarton = boxesPerCarton * basePerBox;

  // Build deduplicated shadcn Select options from active Units + fallback current value
  const buildUnitOptions = (currentValue: string) => {
    const map = new Map<string, { value: string; label: string }>();
    for (const u of allActiveUnits) {
      map.set(u.nameEn, {
        value: u.nameEn,
        label: u.nameBn ? `${u.nameEn} (${u.nameBn})` : u.nameEn,
      });
    }
    if (currentValue && !map.has(currentValue)) {
      map.set(currentValue, { value: currentValue, label: currentValue });
    }
    return Array.from(map.values());
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 select-none font-sans text-xs pb-12">
      {/* Header Row: Title on Top Left, Stock-In Action on Top Right */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-black text-dark tracking-tight flex items-center gap-2">
              <SlidersHorizontal className="h-5 w-5 text-emerald-600" />
              <span>Product Settings (প্রোডাক্ট সেটিংস)</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure medicine units (Eng / বাংলা / Type) and multi-level Packing Systems (Per Pata, Per Box, Per Carton).
            </p>
          </div>

          <Link
            to="/inventory/stock-in"
            className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm shadow-emerald-600/25 transition-colors self-start sm:self-auto shrink-0 cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Stock-In Medicine</span>
          </Link>
        </div>

        {/* Clean Tab Switcher Row Directly Below Title */}
        <div className="bg-white p-1.5 rounded-2xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] inline-flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('units')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'units'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                : 'text-slate-600 hover:text-dark hover:bg-slate-50'
            }`}
          >
            <Ruler className="h-4 w-4" />
            <span>Units (ইউনিট)</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                activeTab === 'units'
                  ? 'bg-emerald-700 text-emerald-100'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {unitPagination.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('packing')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'packing'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                : 'text-slate-600 hover:text-dark hover:bg-slate-50'
            }`}
          >
            <Boxes className="h-4 w-4" />
            <span>Packing System (প্যাকিং সিস্টেম)</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                activeTab === 'packing'
                  ? 'bg-emerald-700 text-emerald-100'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {packPagination.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'categories'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                : 'text-slate-600 hover:text-dark hover:bg-slate-50'
            }`}
          >
            <Tag className="h-4 w-4" />
            <span>Categories / Forms</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                activeTab === 'categories'
                  ? 'bg-emerald-700 text-emerald-100'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {catPagination.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('generics')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'generics'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                : 'text-slate-600 hover:text-dark hover:bg-slate-50'
            }`}
          >
            <FlaskConical className="h-4 w-4" />
            <span>Generic Names</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                activeTab === 'generics'
                  ? 'bg-emerald-700 text-emerald-100'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {genPagination.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('racks')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'racks'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                : 'text-slate-600 hover:text-dark hover:bg-slate-50'
            }`}
          >
            <MapPin className="h-4 w-4" />
            <span>Rack / Shelf Locations</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                activeTab === 'racks'
                  ? 'bg-emerald-700 text-emerald-100'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {rackPagination.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('dosage')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'dosage'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                : 'text-slate-600 hover:text-dark hover:bg-slate-50'
            }`}
          >
            <Utensils className="h-4 w-4" />
            <span>Dosage Rules</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                activeTab === 'dosage'
                  ? 'bg-emerald-700 text-emerald-100'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {dosePagination.total}
            </span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: UNITS CRUD WITH PAGINATION                                     */}
      {/* ===================================================================== */}
      {activeTab === 'units' && (
        <div className="space-y-5 animate-in fade-in duration-150">
          {unitNotice && (
            <div
              className={`p-3.5 rounded-2xl border text-xs font-medium flex items-center justify-between gap-2 ${
                unitNotice.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              <div className="flex items-center gap-2">
                {unitNotice.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{unitNotice.message}</span>
              </div>
              <button type="button" onClick={() => setUnitNotice(null)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Top Action & Filter Bar */}
          <div className="bg-white rounded-3xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              <div className="relative flex-1 max-w-xs">
                <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={unitSearch}
                  onChange={(e) => {
                    setUnitSearch(e.target.value);
                    setUnitPage(1);
                  }}
                  placeholder="Search Eng, বাংলা, or Type..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
                />
              </div>

              <Select
                value={unitTypeFilter}
                onValueChange={(val) => {
                  setUnitTypeFilter(val);
                  setUnitPage(1);
                }}
              >
                <SelectTrigger className="w-full sm:w-48 h-9 bg-slate-50">
                  <SelectValue placeholder="All Unit Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Unit Types</SelectItem>
                  {UNIT_TYPE_SUGGESTIONS.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleLoadDefaultUnits}
                disabled={isSeeding}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                <span>{isSeeding ? 'Loading...' : 'Load Default Units'}</span>
              </button>
              <button
                type="button"
                onClick={handleOpenAddUnit}
                className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-emerald-600/20 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>+ Add Unit</span>
              </button>
            </div>
          </div>

          {/* Inline Add / Edit Unit Form (NO MODAL) */}
          {showUnitForm && (
            <div className="bg-white rounded-3xl p-6 border-2 border-emerald-500/30 shadow-xl shadow-emerald-500/5 space-y-4 animate-in slide-in-from-top-3 duration-150">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="font-bold text-dark text-sm flex items-center gap-2">
                  <Ruler className="h-4 w-4 text-emerald-600" />
                  <span>{editingUnitId ? 'Edit Unit (ইউনিট সম্পাদনা)' : 'Add New Unit (নতুন ইউনিট যোগ করুন)'}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowUnitForm(false)}
                  className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveUnit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">
                      Unit Name (English) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={unitNameEn}
                      onChange={(e) => setUnitNameEn(e.target.value)}
                      placeholder="e.g. Tablet, Capsule, Strip, Carton"
                      className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">
                      Unit Name (বাংলা / Bn)
                    </label>
                    <input
                      type="text"
                      value={unitNameBn}
                      onChange={(e) => setUnitNameBn(e.target.value)}
                      placeholder="e.g. ট্যাবলেট, ক্যাপসুল, পাতা, কার্টুন"
                      className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">
                      Type <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={unitType}
                      onChange={(e) => setUnitType(e.target.value)}
                      placeholder="e.g. Base Unit, Strip / Pata, Box, Carton"
                      className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      required
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-400 mr-1">Quick Types:</span>
                  {UNIT_TYPE_SUGGESTIONS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setUnitType(t)}
                      className={`text-[10px] px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition-colors ${
                        unitType === t
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowUnitForm(false)}
                    className="h-9 px-4 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingUnit || isUpdatingUnit}
                    className="h-9 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    <span>{editingUnitId ? 'Update Unit' : 'Save Unit'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Paginated Units Table */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden">
            {isLoadingUnits ? (
              <div className="py-16 text-center text-slate-400">Loading units...</div>
            ) : units.length === 0 ? (
              <div className="py-16 text-center space-y-3">
                <Ruler className="h-10 w-10 text-slate-300 mx-auto" />
                <p className="font-bold text-dark text-sm">No units found</p>
                <p className="text-xs text-slate-400">
                  Add units like Tablet, Capsule, Syrup, Strip (পাতা), Box, Carton or click "Load Default Units".
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/70 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      <tr>
                        <th className="py-3 px-4 w-12 text-center">#</th>
                        <th className="py-3 px-4">Unit Name (Eng)</th>
                        <th className="py-3 px-4">Unit Name (বাংলা)</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4 text-center">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {units.map((u, idx) => (
                        <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3 px-4 text-center font-mono text-slate-400 font-bold">
                            {(unitPagination.page - 1) * unitPagination.limit + idx + 1}
                          </td>
                          <td className="py-3 px-4 font-bold text-dark">{u.nameEn}</td>
                          <td className="py-3 px-4 font-semibold text-slate-700">
                            {u.nameBn || <span className="text-slate-400 italic">—</span>}
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                              {u.type}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleUnitStatus(u)}
                              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full cursor-pointer ${
                                u.isActive
                                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                  : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                              }`}
                            >
                              {u.isActive ? 'Active' : 'Inactive'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEditUnit(u)}
                                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-emerald-700 cursor-pointer"
                                title="Edit Unit"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteUnit(u)}
                                className="p-2 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                                title="Delete Unit"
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

                {/* Global Pagination Bar */}
                <Pagination
                  currentPage={unitPagination.page}
                  totalPages={unitPagination.totalPages}
                  totalItems={unitPagination.total}
                  itemsPerPage={unitLimit}
                  noun="units"
                  onPageChange={setUnitPage}
                  onLimitChange={(lim) => {
                    setUnitLimit(lim);
                    setUnitPage(1);
                  }}
                  limits={[5, 10, 20, 50]}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: PACKING SYSTEM (Per Pata, Per Box, Per Carton + Type)          */}
      {/* ===================================================================== */}
      {activeTab === 'packing' && (
        <div className="space-y-5 animate-in fade-in duration-150">
          {packNotice && (
            <div
              className={`p-3.5 rounded-2xl border text-xs font-medium flex items-center justify-between gap-2 ${
                packNotice.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              <div className="flex items-center gap-2">
                {packNotice.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{packNotice.message}</span>
              </div>
              <button type="button" onClick={() => setPackNotice(null)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Top Bar */}
          <div className="bg-white rounded-3xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              <div className="relative flex-1 max-w-xs">
                <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={packSearch}
                  onChange={(e) => {
                    setPackSearch(e.target.value);
                    setPackPage(1);
                  }}
                  placeholder="Search packing name, type or unit..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
                />
              </div>

              <Select
                value={packTypeFilter}
                onValueChange={(val) => {
                  setPackTypeFilter(val);
                  setPackPage(1);
                }}
              >
                <SelectTrigger className="w-full sm:w-48 h-9 bg-slate-50">
                  <SelectValue placeholder="All Packing Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Packing Types</SelectItem>
                  {PACKING_TYPE_SUGGESTIONS.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <button
              type="button"
              onClick={handleOpenAddPack}
              className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-emerald-600/20 cursor-pointer self-start lg:self-auto"
            >
              <Plus className="h-4 w-4" />
              <span>+ Add Packing System</span>
            </button>
          </div>

          {/* Inline Add / Edit Packing System Form (NO MODAL) */}
          {showPackForm && (
            <div className="bg-white rounded-3xl p-6 border-2 border-emerald-500/30 shadow-xl shadow-emerald-500/5 space-y-5 animate-in slide-in-from-top-3 duration-150">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-dark text-sm flex items-center gap-2">
                    <Boxes className="h-4 w-4 text-emerald-600" />
                    <span>
                      {editingPackId
                        ? 'Edit Packing System (প্যাকিং সিস্টেম সম্পাদনা)'
                        : 'Create New Packing System (নতুন প্যাকিং সিস্টেম তৈরি করুন)'}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Tablet / Capsule / Syrup প্রতি পাতায় কয়টি থাকে, বক্সে কয় পাতা থাকে এবং কার্টুনে কয় বক্স থাকে সেট করুন।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPackForm(false)}
                  className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSavePack} className="space-y-5">
                {/* Row 1: Name & Type */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700">
                      Packing System Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={packName}
                      onChange={(e) => setPackName(e.target.value)}
                      placeholder="e.g. Tablet Standard (10×10×10 = 1,000)"
                      className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    <span className="text-[10px] text-slate-400 block">
                      খালি রাখলে হিসাব অনুযায়ী অটো নাম তৈরি হবে
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700">
                      Type (ওষুধের ধরন) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={packingType}
                      onChange={(e) => setPackingType(e.target.value)}
                      placeholder="Tablet / Capsule / Syrup / Eye Drops"
                      className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      required
                    />
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {PACKING_TYPE_SUGGESTIONS.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => handlePackingTypeQuickSelect(t)}
                          className={`text-[10px] px-2 py-0.5 rounded-lg border font-semibold cursor-pointer ${
                            packingType === t
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Row 2: Unit Names (Shadcn Select populated from Units Tab) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-slate-50/70 p-4 rounded-2xl border border-slate-100">
                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700 text-[11px] block">
                      Base Unit (ছোট একক)
                    </label>
                    <Select value={smallestUnit} onValueChange={setSmallestUnit}>
                      <SelectTrigger className="h-9.5 bg-white">
                        <SelectValue placeholder="Select Base Unit" />
                      </SelectTrigger>
                      <SelectContent>
                        {buildUnitOptions(smallestUnit).map((opt) => (
                          <SelectItem key={`base-${opt.value}`} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700 text-[11px] block">
                      Pata / Inner Unit (পাতা)
                    </label>
                    <Select value={subPackaging} onValueChange={setSubPackaging}>
                      <SelectTrigger className="h-9.5 bg-white">
                        <SelectValue placeholder="Select Pata / Strip" />
                      </SelectTrigger>
                      <SelectContent>
                        {buildUnitOptions(subPackaging).map((opt) => (
                          <SelectItem key={`sub-${opt.value}`} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700 text-[11px] block">
                      Box / Pack Unit (বক্স)
                    </label>
                    <Select value={mainPackaging} onValueChange={setMainPackaging}>
                      <SelectTrigger className="h-9.5 bg-white">
                        <SelectValue placeholder="Select Box / Pack" />
                      </SelectTrigger>
                      <SelectContent>
                        {buildUnitOptions(mainPackaging).map((opt) => (
                          <SelectItem key={`main-${opt.value}`} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700 text-[11px] block">
                      Carton Unit (কার্টুন)
                    </label>
                    <Select value={cartonUnit} onValueChange={setCartonUnit}>
                      <SelectTrigger className="h-9.5 bg-white">
                        <SelectValue placeholder="Select Carton Unit" />
                      </SelectTrigger>
                      <SelectContent>
                        {buildUnitOptions(cartonUnit).map((opt) => (
                          <SelectItem key={`ctn-${opt.value}`} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Row 3: Quantity Hierarchy Multipliers */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700">
                      1. Per {subPackaging} (প্রতি পাতায় কয়টি {smallestUnit}) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={quantityPerStrip}
                      onChange={(e) => setQuantityPerStrip(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      required
                    />
                    <span className="text-[10px] text-slate-400 block">
                      Tablet/Capsule হলে পাতায় কয়টি (যেমন 10); Syrup হলে 1
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700">
                      2. {subPackaging} Per {mainPackaging} (প্রতি বক্সে কয় {subPackaging}) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={quantityPerBox}
                      onChange={(e) => setQuantityPerBox(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      required
                    />
                    <span className="text-[10px] text-slate-400 block">
                      ১ বক্সে কয়টি পাতা (যেমন 10 পাতা)
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700">
                      3. {mainPackaging} Per {cartonUnit} (কার্টুনে কয়টি {mainPackaging}) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={boxesPerCarton}
                      onChange={(e) => setBoxesPerCarton(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      required
                    />
                    <span className="text-[10px] text-slate-400 block">
                      ১ কার্টুনে কয়টি বক্স (অথবা Syrup হলে ২৪ বোতল)
                    </span>
                  </div>
                </div>

                {/* Live Calculation Card */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-cyan-50 border border-emerald-200 flex flex-col md:flex-row items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                      সম্পূর্ণ কনভার্শন হিসাব (Live Hierarchy Breakdown)
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-800 font-mono">
                      <span className="px-2 py-0.5 rounded-lg bg-white border border-emerald-200">
                        1 {cartonUnit} = {boxesPerCarton} {mainPackaging}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="px-2 py-0.5 rounded-lg bg-white border border-emerald-200">
                        {stripsPerCarton} {subPackaging}s
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white">
                        {basePerCarton.toLocaleString()} {smallestUnit}s
                      </span>
                    </div>
                  </div>

                  <div className="text-right bg-white px-4 py-2 rounded-2xl border border-emerald-200 shrink-0">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">
                      Per {mainPackaging} / Per {cartonUnit}
                    </span>
                    <span className="font-mono font-black text-emerald-800 text-sm">
                      {basePerBox.toLocaleString()} / {basePerCarton.toLocaleString()} {smallestUnit}s
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isDefaultPackingSystem"
                    checked={isDefaultPack}
                    onChange={(e) => setIsDefaultPack(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 cursor-pointer"
                  />
                  <label htmlFor="isDefaultPackingSystem" className="font-bold text-slate-700 cursor-pointer text-xs">
                    Set as Default Packing System for Stock-In
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowPackForm(false)}
                    className="h-9 px-4 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingPack || isUpdatingPack}
                    className="h-9 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    <span>{editingPackId ? 'Update Packing System' : 'Save Packing System'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Packing Systems Grid + Pagination */}
          {isLoadingPacks ? (
            <div className="bg-white rounded-3xl py-16 text-center text-slate-400 border border-slate-100">
              Loading packing systems...
            </div>
          ) : packingSystems.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 border border-slate-100 text-center space-y-3">
              <Boxes className="h-10 w-10 text-slate-300 mx-auto" />
              <p className="font-bold text-dark text-sm">No Packing Systems found</p>
              <p className="text-xs text-slate-400">
                Create packing templates for Tablet, Capsule, Syrup, or Eye Drops to automate Carton/Box/Pata calculations.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {packingSystems.map((pack) => {
                  const bPerC = Number(pack.boxesPerCarton) || 1;
                  const qBox = Number(pack.quantityPerBox) || 10;
                  const qStrip = Number(pack.quantityPerStrip) || 10;
                  const totalBox = qBox * qStrip;
                  const totalCarton = bPerC * totalBox;

                  return (
                    <div
                      key={pack.id}
                      className={`bg-white rounded-3xl p-5 border space-y-4 transition-all hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] ${
                        pack.isDefault
                          ? 'border-emerald-300 ring-2 ring-emerald-500/10'
                          : 'border-slate-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-white">
                              {pack.packingType || 'Tablet'}
                            </span>
                            {pack.isDefault && (
                              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                ★ Default
                              </span>
                            )}
                          </div>
                          <h4 className="font-black text-dark text-xs mt-1.5">{pack.name}</h4>
                          <span className="text-[10px] text-slate-400 block">
                            {pack.cartonUnit || 'Carton'} → {pack.mainPackaging} → {pack.subPackaging} → {pack.smallestUnit}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEditPack(pack)}
                            className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-emerald-700 cursor-pointer"
                            title="Edit Packing System"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePack(pack)}
                            className="p-1.5 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Delete Packing System"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="bg-slate-50/80 rounded-2xl p-3 border border-slate-100 space-y-2">
                        <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                          <div className="bg-white p-2 rounded-xl border border-slate-100">
                            <span className="text-[9px] text-slate-400 block font-bold uppercase">Per {pack.subPackaging}</span>
                            <span className="font-mono font-black text-dark">{qStrip} {pack.smallestUnit}</span>
                          </div>
                          <div className="bg-white p-2 rounded-xl border border-slate-100">
                            <span className="text-[9px] text-slate-400 block font-bold uppercase">Per {pack.mainPackaging}</span>
                            <span className="font-mono font-black text-dark">{qBox} {pack.subPackaging}</span>
                          </div>
                          <div className="bg-white p-2 rounded-xl border border-slate-100">
                            <span className="text-[9px] text-slate-400 block font-bold uppercase">Per {pack.cartonUnit || 'Ctn'}</span>
                            <span className="font-mono font-black text-dark">{bPerC} {pack.mainPackaging}</span>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                          <span className="text-slate-500 font-bold">
                            1 {pack.mainPackaging} = {totalBox.toLocaleString()} {pack.smallestUnit}s
                          </span>
                          <span className="font-mono font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-lg">
                            1 {pack.cartonUnit || 'Ctn'} = {totalCarton.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {!pack.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultPack(pack)}
                          className="w-full py-1.5 rounded-xl bg-slate-50 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 font-bold text-[11px] border border-slate-200/70 hover:border-emerald-200 transition-all cursor-pointer"
                        >
                          Make Default for Stock-In
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Global Packing System Pagination Bar */}
              <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
                <Pagination
                  currentPage={packPagination.page}
                  totalPages={packPagination.totalPages}
                  totalItems={packPagination.total}
                  itemsPerPage={packLimit}
                  noun="packing systems"
                  onPageChange={setPackPage}
                />
              </div>
            </>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: CATEGORIES / DOSAGE FORMS                                      */}
      {/* ===================================================================== */}
      {activeTab === 'categories' && (
        <CatalogManagerTab
          icon={Tag}
          nounPlural="Categories"
          nounSingular="Category"
          primaryLabel="Category / Dosage Form Name"
          primaryPlaceholder="e.g. Suspension, Suppository, Surgical, Nebulizer, Contact Lens"
          secondaryLabel="Description"
          secondaryPlaceholder="e.g. Ophthalmic sterile drops & solutions"
          items={categories.map((c) => ({
            id: c.id,
            name: c.name,
            secondaryValue: c.description,
            isActive: c.isActive,
          }))}
          pagination={catPagination}
          isLoading={isLoadingCats}
          isSaving={isCreatingCat || isUpdatingCat}
          isSeeding={isSeedingCats}
          isDeleting={isDeletingCat}
          search={catSearch}
          onSearchChange={setCatSearch}
          onPageChange={setCatPage}
          onLimitChange={setCatLimit}
          onSeedDefaults={() => seedCats().unwrap()}
          onCreate={(p) => createCat({ name: p.name, description: p.secondaryValue }).unwrap()}
          onUpdate={(id, p) => updateCat({ id, data: { name: p.name, description: p.secondaryValue, isActive: p.isActive } }).unwrap()}
          onDelete={(id) => deleteCat(id).unwrap()}
        />
      )}

      {/* ===================================================================== */}
      {/* TAB 4: GENERIC NAMES / FORMULAS                                       */}
      {/* ===================================================================== */}
      {activeTab === 'generics' && (
        <CatalogManagerTab
          icon={FlaskConical}
          nounPlural="Generic Names"
          nounSingular="Generic Formula"
          primaryLabel="Generic Name / Formula"
          primaryPlaceholder="e.g. Moxifloxacin 0.5%, Paracetamol + Caffeine"
          secondaryLabel="Therapeutic Class"
          secondaryPlaceholder="e.g. Ophthalmic Antibiotic, Analgesic, PPI"
          items={generics.map((g) => ({
            id: g.id,
            name: g.name,
            secondaryValue: g.therapeuticClass,
            isActive: g.isActive,
          }))}
          pagination={genPagination}
          isLoading={isLoadingGens}
          isSaving={isCreatingGen || isUpdatingGen}
          isSeeding={isSeedingGens}
          isDeleting={isDeletingGen}
          search={genSearch}
          onSearchChange={setGenSearch}
          onPageChange={setGenPage}
          onLimitChange={setGenLimit}
          onSeedDefaults={() => seedGens().unwrap()}
          onCreate={(p) => createGen({ name: p.name, therapeuticClass: p.secondaryValue }).unwrap()}
          onUpdate={(id, p) => updateGen({ id, data: { name: p.name, therapeuticClass: p.secondaryValue, isActive: p.isActive } }).unwrap()}
          onDelete={(id) => deleteGen(id).unwrap()}
        />
      )}

      {/* ===================================================================== */}
      {/* TAB 5: RACK / SHELF LOCATIONS                                         */}
      {/* ===================================================================== */}
      {activeTab === 'racks' && (
        <CatalogManagerTab
          icon={MapPin}
          nounPlural="Rack Locations"
          nounSingular="Rack / Shelf"
          primaryLabel="Rack / Shelf Name"
          primaryPlaceholder="e.g. Rack A-1, Eye Drop Shelf B-1, Fridge Zone 1"
          secondaryLabel="Location Notes"
          secondaryPlaceholder="e.g. Ophthalmic drops & ointments"
          zoneOptions={['Room Temp', 'Cold Storage (2-8°C)', 'Counter / OTC', 'Narcotic Vault']}
          items={racks.map((r) => ({
            id: r.id,
            name: r.name,
            zone: r.zone,
            secondaryValue: r.description,
            isActive: r.isActive,
          }))}
          pagination={rackPagination}
          isLoading={isLoadingRacks}
          isSaving={isCreatingRack || isUpdatingRack}
          isSeeding={isSeedingRacks}
          isDeleting={isDeletingRack}
          search={rackSearch}
          onSearchChange={setRackSearch}
          onPageChange={setRackPage}
          onLimitChange={setRackLimit}
          onSeedDefaults={() => seedRacks().unwrap()}
          onCreate={(p) => createRack({ name: p.name, zone: p.zone, description: p.secondaryValue }).unwrap()}
          onUpdate={(id, p) => updateRack({ id, data: { name: p.name, zone: p.zone, description: p.secondaryValue, isActive: p.isActive } }).unwrap()}
          onDelete={(id) => deleteRack(id).unwrap()}
        />
      )}

      {/* ===================================================================== */}
      {/* TAB 6: DOSAGE RULES (খাওয়ার নিয়ম)                                       */}
      {/* ===================================================================== */}
      {activeTab === 'dosage' && (
        <CatalogManagerTab
          icon={Utensils}
          nounPlural="Dosage Rules"
          nounSingular="Dosage Rule"
          primaryLabel="Rule (short)"
          primaryPlaceholder="e.g. 1+0+1, SOS, 2 tsp × 3"
          secondaryLabel="Instruction"
          secondaryPlaceholder="e.g. After meal, morning & night / খাবারের পরে"
          items={doses.map((d) => ({
            id: d.id,
            name: d.name,
            secondaryValue: d.instruction,
            isActive: d.isActive,
          }))}
          pagination={dosePagination}
          isLoading={isLoadingDoses}
          isSaving={isCreatingDose || isUpdatingDose}
          isSeeding={isSeedingDoses}
          isDeleting={isDeletingDose}
          search={doseSearch}
          onSearchChange={setDoseSearch}
          onPageChange={setDosePage}
          onLimitChange={setDoseLimit}
          onSeedDefaults={() => seedDoses().unwrap()}
          onCreate={(p) => createDose({ name: p.name, instruction: p.secondaryValue }).unwrap()}
          onUpdate={(id, p) => updateDose({ id, data: { name: p.name, instruction: p.secondaryValue, isActive: p.isActive } }).unwrap()}
          onDelete={(id) => deleteDose(id).unwrap()}
        />
      )}

      {/* Global Delete Confirmation Modals */}
      <DeleteConfirmModal
        isOpen={Boolean(deleteUnitTarget)}
        title="Delete Unit"
        itemName={deleteUnitTarget?.nameEn}
        isLoading={isDeletingUnit}
        onConfirm={confirmDeleteUnit}
        onCancel={() => setDeleteUnitTarget(null)}
      />

      <DeleteConfirmModal
        isOpen={Boolean(deletePackTarget)}
        title="Delete Packing System"
        itemName={deletePackTarget?.name}
        isLoading={isDeletingPack}
        onConfirm={confirmDeletePack}
        onCancel={() => setDeletePackTarget(null)}
      />
    </div>
  );
};

export default ProductSettingsPage;
