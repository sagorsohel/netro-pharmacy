import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  useGetMedicineByIdQuery,
  useUpdateMedicineMutation,
} from '../../store/api/medicineApi';
import { useGetPackagingPresetsQuery } from '../../store/api/packagingPresetApi';
import { useGetSuppliersQuery } from '../../store/api/supplierApi';
import {
  useGetCategoriesQuery,
  useGetGenericsQuery,
  useGetRacksQuery,
  useGetDosageRulesQuery,
} from '../../store/api/productCatalogApi';
import { isValidEan13 } from '../../lib/ean13';
import { MedicineMediaFields } from '../../components/inventory/MedicineMediaFields';
import type { UploadedFile } from '../../store/api/uploadApi';
import { useAppSelector } from '../../store/hooks';
import {
  ArrowLeft,
  AlertCircle,
  Edit2,
  Boxes,
  Pill,
  DollarSign,
  Calculator,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';

export const EditMedicinePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { pharmacy } = useAppSelector((state) => state.auth);
  const pharmacyId = pharmacy?.id || 1001;

  const { data: response, isLoading: isFetching } = useGetMedicineByIdQuery(id!, {
    skip: !id,
  });
  const [updateMedicine, { isLoading: isUpdating }] = useUpdateMedicineMutation();
  const { data: presetsResponse } = useGetPackagingPresetsQuery({ pharmacyId, limit: 50 });
  const presets = presetsResponse?.data || [];
  const { data: suppliersResponse } = useGetSuppliersQuery({ pharmacyId, isActive: true });
  const suppliers = suppliersResponse?.data || [];
  const { data: categoriesRes } = useGetCategoriesQuery({ pharmacyId, isActive: true, limit: 100 });
  const { data: genericsRes } = useGetGenericsQuery({ pharmacyId, isActive: true, limit: 200 });
  const { data: racksRes } = useGetRacksQuery({ pharmacyId, isActive: true, limit: 100 });
  const categories = categoriesRes?.data || [];
  const genericsList = genericsRes?.data || [];
  const racksList = racksRes?.data || [];
  const { data: dosageRes } = useGetDosageRulesQuery({ pharmacyId, isActive: true, limit: 100 });
  const dosageRules = dosageRes?.data || [];
  const [sku, setSku] = useState('');
  const [dosageRuleId, setDosageRuleId] = useState('');
  const [dosageNote, setDosageNote] = useState('');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [documents, setDocuments] = useState<UploadedFile[]>([]);
  const [filesUploading, setFilesUploading] = useState(false);

  const [name, setName] = useState('');
  const [generic, setGeneric] = useState('');
  const [category, setCategory] = useState('');
  const [rackLocation, setRackLocation] = useState('');
  const [supplier, setSupplier] = useState('');

  // 4 Core Packaging Fields
  const [mainPackaging, setMainPackaging] = useState('Box');
  const [subPackaging, setSubPackaging] = useState('Strip');
  const [smallestUnit, setSmallestUnit] = useState('Tablet');
  const [quantityPerBox, setQuantityPerBox] = useState<number>(10);
  const [quantityPerStrip, setQuantityPerStrip] = useState<number>(10);
  const [cartonQty, setCartonQty] = useState<number>(0);

  const [unitSellingPrice, setUnitSellingPrice] = useState<string>('0');
  const [stripSellingPrice, setStripSellingPrice] = useState<string>('0');
  const [boxSellingPrice, setBoxSellingPrice] = useState<string>('0');
  const [batchNo, setBatchNo] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [minThresholdPieces, setMinThresholdPieces] = useState<number>(100);

  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (response?.data) {
      const med = response.data;
      setName(med.name || '');
      setGeneric(med.generic || '');
      setCategory(med.category || 'Tablet');
      setRackLocation(med.rackLocation || '');
      setSupplier(med.supplier || '');

      setMainPackaging(med.mainPackaging || 'Box');
      setSubPackaging(med.subPackaging || 'Strip');
      setSmallestUnit(med.smallestUnit || 'Tablet');

      const qBox = Number(med.quantityPerBox) || Number(med.packetPerCarton) || 10;
      const qStrip = Number(med.quantityPerStrip) || Number(med.piecePerPacket) || 10;
      setQuantityPerBox(qBox);
      setQuantityPerStrip(qStrip);
      setCartonQty(Number(med.cartonQty) || 0);

      setUnitSellingPrice(String(med.unitSellingPrice || '0'));
      setStripSellingPrice(String(med.stripSellingPrice || '0'));
      setBoxSellingPrice(String(med.boxSellingPrice || (Number(med.stripSellingPrice || 0) * qBox).toFixed(2)));
      setBatchNo(med.batchNo || '');
      setExpiryDate(med.expiryDate || '');
      setMinThresholdPieces(Number(med.minThresholdPieces) || 100);
      setSku(med.sku || '');
      setPresetId(med.packingSystemId || '');
      setDosageRuleId(med.dosageRuleId || '');
      setDosageNote(med.dosageNote || '');
      setImageUrl(med.imageUrl || '');
      setDocuments(Array.isArray(med.documents) ? med.documents : []);
      setMaxDiscount(med.maxDiscountPercent === null || med.maxDiscountPercent === undefined ? '' : String(Number(med.maxDiscountPercent)));
    }
  }, [response]);

  const totalPerBox = quantityPerBox * quantityPerStrip;
  const totalPieces = cartonQty * totalPerBox;

  const [presetId, setPresetId] = useState('');
  const applyPreset = (preset: typeof presets[0]) => {
    setPresetId(preset.id);
    setMainPackaging(preset.mainPackaging);
    setSubPackaging(preset.subPackaging);
    setSmallestUnit(preset.smallestUnit);
    if (preset.packingType) setCategory(preset.packingType);
    setQuantityPerBox(Number(preset.quantityPerBox) || 10);
    setQuantityPerStrip(Number(preset.quantityPerStrip) || 10);

    const unitPriceNum = parseFloat(unitSellingPrice) || 0;
    if (unitPriceNum > 0) {
      const stripP = unitPriceNum * Number(preset.quantityPerStrip);
      setStripSellingPrice(stripP.toFixed(2));
      setBoxSellingPrice((stripP * Number(preset.quantityPerBox)).toFixed(2));
    }
  };

  const handleUnitPriceChange = (val: string) => {
    setUnitSellingPrice(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      const stripP = num * quantityPerStrip;
      setStripSellingPrice(stripP.toFixed(2));
      setBoxSellingPrice((stripP * quantityPerBox).toFixed(2));
    }
  };

  const handleStripPriceChange = (val: string) => {
    setStripSellingPrice(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0 && quantityPerStrip > 0) {
      setUnitSellingPrice((num / quantityPerStrip).toFixed(2));
      setBoxSellingPrice((num * quantityPerBox).toFixed(2));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setErrorBanner(null);
    if (filesUploading) {
      setErrorBanner('Please wait — files are still uploading.');
      return;
    }
    if (sku.trim() && !isValidEan13(sku.trim())) {
      setErrorBanner('SKU / barcode must be a valid 13-digit EAN-13 code (or leave it empty for an automatic one).');
      return;
    }
    const maxDiscNum = maxDiscount.trim() === '' ? null : Number(maxDiscount);
    if (maxDiscNum !== null && (!Number.isFinite(maxDiscNum) || maxDiscNum < 0 || maxDiscNum > 100)) {
      setErrorBanner('Max discount must be between 0 and 100 %.');
      return;
    }
    const rule = dosageRules.find((r) => r.id === dosageRuleId);

    try {
      await updateMedicine({
        id,
        data: {
          pharmacyId,
          name: name.trim(),
          generic: generic.trim(),
          category,
          rackLocation: rackLocation.trim() || undefined,
          supplier: supplier.trim(),
          mainPackaging,
          subPackaging,
          smallestUnit,
          quantityPerBox,
          quantityPerStrip,
          cartonQty,
          packetPerCarton: quantityPerBox,
          piecePerPacket: quantityPerStrip,
          totalPieces,
          unitSellingPrice,
          stripSellingPrice,
          boxSellingPrice,
          batchNo: batchNo.trim(),
          expiryDate,
          minThresholdPieces,
          packingSystemId: presetId || undefined,
          sku: sku.trim() || undefined,
          dosageRuleId: rule ? rule.id : '',
          dosageRule: rule ? rule.name : '',
          dosageInstruction: rule ? rule.instruction || '' : '',
          dosageNote: dosageNote.trim(),
          maxDiscountPercent: maxDiscNum,
          imageUrl: imageUrl || null,
          documents,
        },
      }).unwrap();

      navigate(`/inventory/${id}`);
    } catch (err: any) {
      setErrorBanner(err?.data?.message || 'Failed to update medicine details.');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 select-none font-sans text-xs pb-12">
      <div className="flex items-center justify-between">
        <Link
          to="/inventory"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-dark transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Medicine Stock</span>
        </Link>
        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
          Edit Item #{id}
        </span>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-6">
        <div>
          <h1 className="text-xl font-black text-dark tracking-tight flex items-center gap-2">
            <Edit2 className="h-5 w-5 text-emerald-600" />
            <span>Edit Medicine Details & Packaging</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Update medicine identity, 4-step packaging ratios, pricing tiers, and stock count.
          </p>
        </div>

        {errorBanner && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 text-xs font-medium animate-in fade-in">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
            <span>{errorBanner}</span>
          </div>
        )}

        {isFetching ? (
          <div className="py-16 text-center text-slate-400">Loading medicine data...</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* 1. Identity */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-xs font-bold text-dark uppercase tracking-wider flex items-center gap-2">
                  <Pill className="h-4 w-4 text-emerald-600" />
                  <span>1. Drug Brand & Generic Composition</span>
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Brand Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Generic Formula</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Select
                      value={
                        genericsList.some((g) => g.name.toLowerCase() === generic.trim().toLowerCase())
                          ? genericsList.find((g) => g.name.toLowerCase() === generic.trim().toLowerCase())!.name
                          : '__manual__'
                      }
                      onValueChange={(val) => {
                        if (val !== '__manual__') setGeneric(val);
                      }}
                    >
                      <SelectTrigger className="h-9.5 bg-white">
                        <SelectValue placeholder="Pick Saved Generic" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__manual__">-- Custom / Type Below --</SelectItem>
                        {genericsList.map((g) => (
                          <SelectItem key={g.id} value={g.name}>
                            {g.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <input
                      type="text"
                      value={generic}
                      onChange={(e) => setGeneric(e.target.value)}
                      className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Category / Dosage Form</label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger className="h-9.5 bg-white">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from(new Set([...categories.map((c) => c.name), category].filter(Boolean))).map((catName) => (
                        <SelectItem key={catName} value={catName}>
                          {catName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Rack / Shelf Location</label>
                  <Select
                    value={rackLocation || '__none__'}
                    onValueChange={(val) => setRackLocation(val === '__none__' ? '' : val)}
                  >
                    <SelectTrigger className="h-9.5 bg-white">
                      <SelectValue placeholder="Select Rack / Shelf" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">-- No Rack Selected --</SelectItem>
                      {Array.from(new Set([...racksList.map((r) => r.name), rackLocation].filter(Boolean))).map((rName) => (
                        <SelectItem key={rName} value={rName}>
                          {rName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700">Supplier / Manufacturer</label>
                    <Link
                      to="/suppliers/new"
                      className="text-[10px] font-bold text-emerald-700 hover:underline"
                    >
                      + Register New Supplier
                    </Link>
                  </div>
                  <input
                    type="text"
                    list="edit-registered-suppliers-list"
                    value={supplier}
                    onChange={(e) => setSupplier(e.target.value)}
                    placeholder="Select registered depot or type company name..."
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <datalist id="edit-registered-suppliers-list">
                    {suppliers.map((sup) => (
                      <option key={sup.id} value={sup.companyName}>
                        {sup.contactPerson ? `${sup.companyName} (${sup.contactPerson} - ${sup.phone})` : sup.phone}
                      </option>
                    ))}
                  </datalist>
                </div>
              </div>
            </div>

            {/* 2. Packaging Information */}
            <div className="space-y-4 pt-2">
              <div className="border-b border-slate-100 pb-2 flex items-center justify-between">
                <h3 className="text-xs font-bold text-dark uppercase tracking-wider flex items-center gap-2">
                  <Boxes className="h-4 w-4 text-emerald-600" />
                  <span>2. Packaging Information (প্যাকেজিং তথ্য)</span>
                </h3>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  Auto-Calculated Ratios
                </span>
              </div>

              {presets.length > 0 && (
                <div className="bg-slate-50/80 p-3 rounded-2xl border border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                      <span>Quick Apply Packing System:</span>
                    </span>
                    <Link
                      to="/product-settings"
                      className="text-[10px] font-bold text-emerald-700 hover:underline"
                    >
                      Manage in Product Settings →
                    </Link>
                  </div>
                  <Select
                    value={presetId || '__custom__'}
                    onValueChange={(v) => {
                      const preset = presets.find((p) => p.id === v);
                      if (preset) applyPreset(preset);
                      else setPresetId('');
                    }}
                  >
                    <SelectTrigger className="h-10 bg-white">
                      <SelectValue placeholder="Choose packing system" />
                    </SelectTrigger>
                    <SelectContent>
                      {presets.map((preset) => (
                        <SelectItem key={preset.id} value={preset.id}>
                          {preset.name} · {preset.boxesPerCarton || 1}×{preset.quantityPerBox}×{preset.quantityPerStrip}
                        </SelectItem>
                      ))}
                      <SelectItem value="__custom__">Custom — keep current sizes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700">1. Packaging Type</label>
                  <input
                    type="text"
                    value={mainPackaging}
                    onChange={(e) => setMainPackaging(e.target.value)}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    required
                  />
                  <span className="text-[10px] text-slate-400 block">Box / Bottle / Tube</span>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700">2. Inner Packaging</label>
                  <input
                    type="text"
                    value={subPackaging}
                    onChange={(e) => setSubPackaging(e.target.value)}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    required
                  />
                  <span className="text-[10px] text-slate-400 block">Strip / Sachet / Piece</span>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700">3. Qty Per {mainPackaging}</label>
                  <input
                    type="number"
                    min="1"
                    value={quantityPerBox}
                    onChange={(e) => setQuantityPerBox(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    required
                  />
                  <span className="text-[10px] text-slate-400 block">Strip Per Box</span>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700">4. Qty Per {subPackaging}</label>
                  <input
                    type="number"
                    min="1"
                    value={quantityPerStrip}
                    onChange={(e) => setQuantityPerStrip(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    required
                  />
                  <span className="text-[10px] text-slate-400 block">Tablet Per Strip</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Smallest Unit Name</label>
                  <input
                    type="text"
                    value={smallestUnit}
                    onChange={(e) => setSmallestUnit(e.target.value)}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Stock Count in {mainPackaging}s</label>
                  <input
                    type="number"
                    min="0"
                    value={cartonQty}
                    onChange={(e) => setCartonQty(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Live Calculation */}
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <div className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-emerald-700" />
                  <span className="font-bold text-xs text-emerald-900">
                    Live Total Breakdown: 1 {mainPackaging} = {quantityPerBox} {subPackaging}s × {quantityPerStrip} {smallestUnit}s = {totalPerBox} {smallestUnit}s
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-800">
                  <span>Current Stock: {cartonQty} {mainPackaging}s</span>
                  <ArrowRight className="h-3 w-3" />
                  <span>Grand Total: {totalPieces.toLocaleString()} {smallestUnit}s</span>
                </div>
              </div>
            </div>

            {/* 3. Pricing */}
            <div className="space-y-4 pt-2">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-xs font-bold text-dark uppercase tracking-wider flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-emerald-600" />
                  <span>3. Pricing, Batch & Expiry</span>
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Unit Price (৳ / {smallestUnit})</label>
                  <input
                    type="number"
                    step="0.01"
                    value={unitSellingPrice}
                    onChange={(e) => handleUnitPriceChange(e.target.value)}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Strip Price (৳ / {subPackaging})</label>
                  <input
                    type="number"
                    step="0.01"
                    value={stripSellingPrice}
                    onChange={(e) => handleStripPriceChange(e.target.value)}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Box Price (৳ / {mainPackaging})</label>
                  <input
                    type="number"
                    step="0.01"
                    value={boxSellingPrice}
                    onChange={(e) => setBoxSellingPrice(e.target.value)}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Batch Number</label>
                  <input
                    type="text"
                    value={batchNo}
                    onChange={(e) => setBatchNo(e.target.value)}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Expiry Date</label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Low Stock Alert ({smallestUnit}s)</label>
                  <input
                    type="number"
                    min="0"
                    value={minThresholdPieces}
                    onChange={(e) => setMinThresholdPieces(parseInt(e.target.value, 10) || 0)}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Photo & documents */}
            <div className="space-y-4 pt-2">
              <h3 className="text-xs font-black text-dark uppercase tracking-wider">Photo & documents (optional)</h3>
              <MedicineMediaFields
                imageUrl={imageUrl}
                onImageChange={setImageUrl}
                documents={documents}
                onDocumentsChange={setDocuments}
                onUploadingChange={setFilesUploading}
              />
            </div>

            {/* Barcode & dosage rule */}
            <div className="space-y-4 pt-2">
              <h3 className="text-xs font-black text-dark uppercase tracking-wider">Discount limit, barcode & how to take (খাওয়ার নিয়ম)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Max discount at sale (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={maxDiscount}
                    onChange={(e) => setMaxDiscount(e.target.value)}
                    placeholder="No limit"
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">SKU / Barcode (13 digits)</label>
                  <input
                    value={sku}
                    onChange={(e) => setSku(e.target.value.replace(/\D/g, '').slice(0, 13))}
                    inputMode="numeric"
                    placeholder="Auto if empty"
                    className={`w-full h-9.5 px-3 rounded-xl border text-xs font-mono tracking-widest ${
                      sku && !isValidEan13(sku) ? 'border-rose-300' : 'border-slate-200'
                    }`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Dosage rule</label>
                  <Select value={dosageRuleId || '__none__'} onValueChange={(v) => setDosageRuleId(v === '__none__' ? '' : v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {dosageRules.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}
                          {r.instruction ? ` — ${r.instruction}` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Extra note</label>
                  <input
                    value={dosageNote}
                    onChange={(e) => setDosageNote(e.target.value)}
                    maxLength={500}
                    placeholder="e.g. ভরা পেটে খাবেন"
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => navigate('/inventory')}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUpdating || filesUploading}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isUpdating ? (
                  <>
                    <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Updating Details...</span>
                  </>
                ) : (
                  <>
                    <Edit2 className="h-4 w-4" />
                    <span>Save Changes (আপডেট করুন)</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default EditMedicinePage;
