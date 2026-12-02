import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useCreateMedicineMutation } from '../../store/api/medicineApi';
import { useGetPackagingPresetsQuery } from '../../store/api/packagingPresetApi';
import { useGetSuppliersQuery } from '../../store/api/supplierApi';
import { useAppSelector } from '../../store/hooks';
import {
  ArrowLeft,
  Pill,
  Boxes,
  PlusCircle,
  DollarSign,
  AlertCircle,
  Sparkles,
  Settings as SettingsIcon,
  Calculator,
  ArrowRight,
  Wallet,
} from 'lucide-react';

export const StockInPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialSupplierId = searchParams.get('supplierId') || '';

  const { pharmacy } = useAppSelector((state) => state.auth);
  const pharmacyId = pharmacy?.id || 1001;

  // Presets from Settings
  const { data: presetsResponse } = useGetPackagingPresetsQuery({ pharmacyId });
  const presets = presetsResponse?.data || [];

  // Registered Supplier Depots
  const { data: suppliersResponse } = useGetSuppliersQuery({ pharmacyId, isActive: true });
  const suppliers = suppliersResponse?.data || [];

  const [createMedicine, { isLoading }] = useCreateMedicineMutation();

  // Drug Basics
  const [name, setName] = useState('');
  const [generic, setGeneric] = useState('');
  const [category, setCategory] = useState('Tablet');
  const [supplierId, setSupplierId] = useState(initialSupplierId);
  const [supplier, setSupplier] = useState('');

  // The 4 Core Packaging Fields (As requested by user)
  const [mainPackaging, setMainPackaging] = useState('Box');
  const [subPackaging, setSubPackaging] = useState('Strip');
  const [smallestUnit, setSmallestUnit] = useState('Tablet');
  const [quantityPerBox, setQuantityPerBox] = useState<number>(10);
  const [quantityPerStrip, setQuantityPerStrip] = useState<number>(10);

  // Stock received
  const [cartonQty, setCartonQty] = useState<number>(10); // Number of Boxes received

  // Selling Pricing & Batch
  const [unitSellingPrice, setUnitSellingPrice] = useState<string>('3.50');
  const [stripSellingPrice, setStripSellingPrice] = useState<string>('35.00');
  const [boxSellingPrice, setBoxSellingPrice] = useState<string>('350.00');
  const [batchNo, setBatchNo] = useState(`BATCH-${Date.now().toString().slice(-4)}`);
  const [expiryDate, setExpiryDate] = useState('2027-12-31');
  const [minThresholdPieces, setMinThresholdPieces] = useState<number>(100);

  // Supplier Purchase & Payment Calculation State
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [purchasePricePerBox, setPurchasePricePerBox] = useState<string>('0');
  const [totalPurchaseAmount, setTotalPurchaseAmount] = useState<string>('0');
  const [paidAmount, setPaidAmount] = useState<string>('0');
  const [paymentMethod, setPaymentMethod] = useState<string>('Cash');
  const [purchaseNotes, setPurchaseNotes] = useState<string>('');

  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Sync supplier name when supplierId or suppliers list loads
  useEffect(() => {
    if (suppliers.length > 0 && supplierId) {
      const matched = suppliers.find((s) => s.id === supplierId);
      if (matched) {
        setSupplier(matched.companyName);
      }
    }
  }, [suppliers, supplierId]);

  // Auto-apply default preset on initial load if available
  useEffect(() => {
    if (presets.length > 0) {
      const def = presets.find((p) => p.isDefault) || presets[0];
      if (def) {
        setMainPackaging(def.mainPackaging || 'Box');
        setSubPackaging(def.subPackaging || 'Strip');
        setSmallestUnit(def.smallestUnit || 'Tablet');
        setQuantityPerBox(Number(def.quantityPerBox) || 10);
        setQuantityPerStrip(Number(def.quantityPerStrip) || 10);
      }
    }
  }, [presetsResponse]);

  // Dynamic calculations
  const totalPerBox = quantityPerBox * quantityPerStrip;
  const totalPieces = cartonQty * totalPerBox;

  const totalBillNum = Math.max(0, parseFloat(totalPurchaseAmount || '0') || 0);
  const paidNum = Math.min(totalBillNum, Math.max(0, parseFloat(paidAmount || '0') || 0));
  const dueNum = Math.max(0, Number((totalBillNum - paidNum).toFixed(2)));

  const matchedRegisteredSupplier = suppliers.find(
    (s) => s.id === supplierId || s.companyName.toLowerCase() === supplier.trim().toLowerCase()
  );

  const handleBoxCostChange = (val: string) => {
    setPurchasePricePerBox(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num >= 0) {
      setTotalPurchaseAmount((num * cartonQty).toFixed(2));
    } else if (val === '') {
      setTotalPurchaseAmount('0');
    }
  };

  const handleTotalPurchaseChange = (val: string) => {
    setTotalPurchaseAmount(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num >= 0 && cartonQty > 0) {
      setPurchasePricePerBox((num / cartonQty).toFixed(2));
    }
  };

  const handleBoxQtyChange = (newBoxQty: number) => {
    setCartonQty(newBoxQty);
    const boxCost = parseFloat(purchasePricePerBox);
    if (!isNaN(boxCost) && boxCost > 0) {
      setTotalPurchaseAmount((boxCost * newBoxQty).toFixed(2));
    }
  };

  const applyPreset = (preset: typeof presets[0]) => {
    setMainPackaging(preset.mainPackaging);
    setSubPackaging(preset.subPackaging);
    setSmallestUnit(preset.smallestUnit);
    setQuantityPerBox(Number(preset.quantityPerBox) || 10);
    setQuantityPerStrip(Number(preset.quantityPerStrip) || 10);

    // Recalculate strip & box selling prices based on unit price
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
    setErrorBanner(null);

    if (!name.trim()) return setErrorBanner('Medicine brand name is required.');
    if (!generic.trim()) return setErrorBanner('Generic composition is required.');
    if (!unitSellingPrice) return setErrorBanner('Unit selling price is required.');
    if (quantityPerBox <= 0 || quantityPerStrip <= 0) {
      return setErrorBanner('Quantity Per Box and Quantity Per Strip must be greater than 0.');
    }

    try {
      await createMedicine({
        pharmacyId,
        name: name.trim(),
        generic: generic.trim(),
        category,
        supplierId: matchedRegisteredSupplier?.id || undefined,
        supplier: matchedRegisteredSupplier?.companyName || supplier.trim(),
        // 4 Core Packaging Fields
        mainPackaging,
        subPackaging,
        smallestUnit,
        quantityPerBox,
        quantityPerStrip,
        // Sync with legacy carton/packet fields for existing POS compatibility
        cartonQty,
        packetPerCarton: quantityPerBox,
        piecePerPacket: quantityPerStrip,
        totalPieces,
        // Pricing
        unitSellingPrice,
        stripSellingPrice,
        boxSellingPrice,
        batchNo: batchNo.trim(),
        expiryDate,
        minThresholdPieces,
        // Supplier purchase ledger calculation
        purchasePricePerBox,
        totalPurchaseAmount: totalBillNum,
        paidAmount: paidNum,
        paymentMethod,
        purchaseDate,
        purchaseNotes: purchaseNotes.trim() || undefined,
      }).unwrap();

      navigate(initialSupplierId ? `/suppliers/${initialSupplierId}` : '/inventory');
    } catch (err: any) {
      setErrorBanner(err?.data?.message || 'Failed to record medicine in inventory.');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 select-none font-sans text-xs pb-12">
      {/* Top Breadcrumb & Navigation */}
      <div className="flex items-center justify-between">
        <Link
          to="/inventory"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-dark transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Medicine Stock</span>
        </Link>
        <Link
          to="/settings"
          className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 transition-colors flex items-center gap-1.5"
        >
          <SettingsIcon className="h-3.5 w-3.5 text-slate-500" />
          <span>প্যাকেজিং সেটিংস (Settings)</span>
        </Link>
      </div>

      {/* Main Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-6">
        <div>
          <h1 className="text-xl font-black text-dark tracking-tight flex items-center gap-2">
            <PlusCircle className="h-6 w-6 text-emerald-600" />
            <span>Stock-In New Medicine (নতুন ওষুধ স্টক-ইন)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            ব্র্যান্ডের নাম, ৪-স্টেপ প্যাকেজিং অনুপাত (Packaging Type, Inner Packaging, Qty Per Box, Qty Per Strip), মূল্য এবং মেয়াদ নির্ধারণ করুন।
          </p>
        </div>

        {errorBanner && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 text-xs font-medium animate-in fade-in">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
            <span>{errorBanner}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Brand & Category */}
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold text-dark uppercase tracking-wider flex items-center gap-2">
                <Pill className="h-4 w-4 text-emerald-600" />
                <span>1. Drug Brand & Generic Information</span>
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">
                  Brand Name & Dosage <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Napa Extra 500mg"
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">
                  Generic Formula <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={generic}
                  onChange={(e) => setGeneric(e.target.value)}
                  placeholder="e.g. Paracetamol + Caffeine"
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Drug Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="Tablet">Tablet (Oral)</option>
                  <option value="Capsule">Capsule</option>
                  <option value="Syrup">Syrup / Suspension</option>
                  <option value="Eye Drops">Eye Drops (Ophthalmic)</option>
                  <option value="Injection">Injection (IV/IM)</option>
                  <option value="Ointment">Ointment / Cream</option>
                  <option value="Inhaler">Inhaler / Resp</option>
                  <option value="Sachet">Sachet / Powder</option>
                </select>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700">Manufacturer / Supplier Depot</label>
                  <Link
                    to="/suppliers/new?returnTo=/inventory/stock-in"
                    className="text-[10px] font-bold text-emerald-700 hover:underline"
                  >
                    + Register New Supplier
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={matchedRegisteredSupplier?.id || ''}
                    onChange={(e) => {
                      const selected = suppliers.find((s) => s.id === e.target.value);
                      if (selected) {
                        setSupplierId(selected.id);
                        setSupplier(selected.companyName);
                      } else {
                        setSupplierId('');
                      }
                    }}
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs bg-white font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="">-- Select Registered Supplier --</option>
                    {suppliers.map((sup) => (
                      <option key={sup.id} value={sup.id}>
                        {sup.companyName} {sup.contactPerson ? `(${sup.contactPerson})` : ''}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={supplier}
                    onChange={(e) => {
                      setSupplier(e.target.value);
                      const exact = suppliers.find(
                        (s) => s.companyName.toLowerCase() === e.target.value.trim().toLowerCase()
                      );
                      setSupplierId(exact ? exact.id : '');
                    }}
                    placeholder="Or type supplier name..."
                    className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: 4-Field Simplified Packaging Information */}
          <div className="space-y-4 pt-2">
            <div className="border-b border-slate-100 pb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold text-dark uppercase tracking-wider flex items-center gap-2">
                <Boxes className="h-4 w-4 text-emerald-600" />
                <span>2. Packaging Information (প্যাকেজিং তথ্য)</span>
              </h3>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                স্বয়ংক্রিয় হিসাব (Auto-Calculation)
              </span>
            </div>

            {/* Presets Quick-Selector Row */}
            {presets.length > 0 && (
              <div className="bg-slate-50/80 p-3 rounded-2xl border border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    <span>ফার্মেসির সংরক্ষিত প্রিসেট সিলেক্ট করুন (Quick Apply Preset):</span>
                  </span>
                  <Link
                    to="/settings"
                    className="text-[10px] font-bold text-emerald-700 hover:underline"
                  >
                    + নতুন প্রিসেট যুক্ত করুন
                  </Link>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {presets.map((preset) => {
                    const isSelected =
                      mainPackaging === preset.mainPackaging &&
                      subPackaging === preset.subPackaging &&
                      quantityPerBox === Number(preset.quantityPerBox) &&
                      quantityPerStrip === Number(preset.quantityPerStrip);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`text-[11px] px-3 py-1.5 rounded-xl font-medium border transition-all cursor-pointer flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50'
                        }`}
                      >
                        <span>{preset.name}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-mono ${isSelected ? 'bg-emerald-700 text-emerald-100' : 'bg-slate-100 text-slate-600'}`}>
                          {preset.quantityPerBox}×{preset.quantityPerStrip}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* The 4 Exact Fields Requested by User */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Field 1: Packaging Type */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700">
                  1. Packaging Type <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={mainPackaging}
                  onChange={(e) => setMainPackaging(e.target.value)}
                  placeholder="e.g. Box, Bottle, Tube"
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  required
                />
                <span className="text-[10px] text-slate-400 block">Box / Bottle / Tube / Vial</span>
              </div>

              {/* Field 2: Inner Packaging */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700">
                  2. Inner Packaging <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={subPackaging}
                  onChange={(e) => setSubPackaging(e.target.value)}
                  placeholder="e.g. Strip, Bottle, Tube"
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  required
                />
                <span className="text-[10px] text-slate-400 block">Strip / Sachet / Piece / Bottle</span>
              </div>

              {/* Field 3: Quantity Per Box */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700">
                  3. Quantity Per Box (Strip Per Box) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  value={quantityPerBox}
                  onChange={(e) => {
                    const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                    setQuantityPerBox(val);
                    const stripP = parseFloat(stripSellingPrice) || 0;
                    if (stripP > 0) setBoxSellingPrice((stripP * val).toFixed(2));
                  }}
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  required
                />
                <span className="text-[10px] text-slate-400 block">১ {mainPackaging}-এ কয়টি {subPackaging}</span>
              </div>

              {/* Field 4: Quantity Per Strip */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700">
                  4. Quantity Per Strip (Tablet Per Strip) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  value={quantityPerStrip}
                  onChange={(e) => {
                    const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                    setQuantityPerStrip(val);
                    const unitPrice = parseFloat(unitSellingPrice) || 0;
                    if (unitPrice > 0) {
                      const stripP = unitPrice * val;
                      setStripSellingPrice(stripP.toFixed(2));
                      setBoxSellingPrice((stripP * quantityPerBox).toFixed(2));
                    }
                  }}
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  required
                />
                <span className="text-[10px] text-slate-400 block">১ {subPackaging}-এ কয়টি {smallestUnit}</span>
              </div>
            </div>

            {/* Smallest Unit & Received Box Quantity */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">
                  Smallest Unit Name (সবচেয়ে ছোট একক)
                </label>
                <input
                  type="text"
                  value={smallestUnit}
                  onChange={(e) => setSmallestUnit(e.target.value)}
                  placeholder="Tablet / Capsule / ml / Drops / Piece"
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">
                  Received Quantity in {mainPackaging}s (কতটি {mainPackaging} রিসিভ হলো)
                </label>
                <input
                  type="number"
                  min="0"
                  value={cartonQty}
                  onChange={(e) => handleBoxQtyChange(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Live Auto-Calculation Card matching user's exact specification */}
            <div className="p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
              <div className="flex items-center justify-between border-b border-emerald-200/80 pb-2">
                <div className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-emerald-700" />
                  <span className="font-black text-xs text-emerald-900 uppercase tracking-wider">
                    প্যাকেজিং ও মোট স্টক হিসাব (Live Calculation)
                  </span>
                </div>
                <span className="text-[11px] font-mono font-bold text-emerald-800">
                  {name || 'Napa 500mg'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="bg-white p-2.5 rounded-xl border border-emerald-200 shadow-2xs">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">1 {mainPackaging}</span>
                  <span className="text-sm font-black text-dark font-mono mt-0.5 block">
                    {quantityPerBox} {subPackaging}s
                  </span>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-emerald-200 shadow-2xs">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">1 {subPackaging}</span>
                  <span className="text-sm font-black text-dark font-mono mt-0.5 block">
                    {quantityPerStrip} {smallestUnit}s
                  </span>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-emerald-200 shadow-2xs">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Total per {mainPackaging}</span>
                  <span className="text-sm font-black text-emerald-700 font-mono mt-0.5 block">
                    {totalPerBox.toLocaleString()} {smallestUnit}s
                  </span>
                </div>
                <div className="bg-emerald-600 text-white p-2.5 rounded-xl shadow-sm">
                  <span className="text-[10px] text-emerald-100 font-bold uppercase block">Grand Total Stock</span>
                  <span className="text-sm font-black font-mono mt-0.5 block">
                    {totalPieces.toLocaleString()} {smallestUnit}s
                  </span>
                </div>
              </div>

              <div className="text-[11px] font-mono text-emerald-900 bg-white/70 px-3 py-1.5 rounded-xl border border-emerald-200/60 flex items-center justify-center gap-2">
                <span>{cartonQty} {mainPackaging}s</span>
                <ArrowRight className="h-3 w-3 text-emerald-600" />
                <span>{cartonQty * quantityPerBox} {subPackaging}s</span>
                <ArrowRight className="h-3 w-3 text-emerald-600" />
                <span className="font-bold text-emerald-800">{totalPieces.toLocaleString()} {smallestUnit}s</span>
              </div>
            </div>
          </div>

          {/* Section 3: Pricing & Expiry */}
          <div className="space-y-4 pt-2">
            <div className="border-b border-slate-100 pb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold text-dark uppercase tracking-wider flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-emerald-600" />
                <span>3. Selling Pricing, Batch & Expiry</span>
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">
                  Unit Price (৳ / {smallestUnit}) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={unitSellingPrice}
                  onChange={(e) => handleUnitPriceChange(e.target.value)}
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  required
                />
                <span className="text-[10px] text-slate-400">প্রতি {smallestUnit}-এর বিক্রয়মূল্য</span>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">
                  Strip Price (৳ / {subPackaging})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={stripSellingPrice}
                  onChange={(e) => handleStripPriceChange(e.target.value)}
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
                <span className="text-[10px] text-slate-400">
                  {quantityPerStrip} {smallestUnit}s = ৳{stripSellingPrice}
                </span>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">
                  Box Price (৳ / {mainPackaging})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={boxSellingPrice}
                  onChange={(e) => setBoxSellingPrice(e.target.value)}
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
                <span className="text-[10px] text-slate-400">
                  {quantityPerBox} {subPackaging}s = ৳{boxSellingPrice}
                </span>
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
                <label className="font-bold text-slate-700">Low Stock Alert Level ({smallestUnit}s)</label>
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

          {/* Section 4: Supplier Purchase Billing & Auto Due Calculation */}
          <div className="space-y-4 pt-2">
            <div className="border-b border-slate-100 pb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold text-dark uppercase tracking-wider flex items-center gap-2">
                <Wallet className="h-4 w-4 text-emerald-600" />
                <span>4. Supplier Purchase Billing & Payment (সাপ্লায়ার ক্রয় ও বকেয়া হিসাব)</span>
              </h3>
              {matchedRegisteredSupplier ? (
                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                  Linked: {matchedRegisteredSupplier.companyName}
                </span>
              ) : (
                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                  Select a registered supplier above to save voucher history
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Supply / Purchase Date</label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">
                  Purchase Cost (৳ / {mainPackaging})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={purchasePricePerBox}
                  onChange={(e) => handleBoxCostChange(e.target.value)}
                  placeholder="e.g. 280.00"
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
                <span className="text-[10px] text-slate-400">
                  {cartonQty} {mainPackaging}s × ৳{purchasePricePerBox || 0}
                </span>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Total Purchase Bill (৳)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={totalPurchaseAmount}
                  onChange={(e) => handleTotalPurchaseChange(e.target.value)}
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold text-dark focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
                <span className="text-[10px] text-slate-400">সাপ্লায়ারের মোট বিল</span>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Paid Amount Today (৳)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold text-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
                <div className="flex gap-1 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setPaidAmount(totalBillNum.toFixed(2))}
                    className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold cursor-pointer"
                  >
                    Full Paid
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaidAmount((totalBillNum / 2).toFixed(2))}
                    className="text-[10px] px-2 py-0.5 rounded bg-slate-50 text-slate-600 border border-slate-200 font-bold cursor-pointer"
                  >
                    50%
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaidAmount('0')}
                    className="text-[10px] px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-bold cursor-pointer"
                  >
                    Due (0)
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="bKash">bKash</option>
                  <option value="Nagad">Nagad</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-bold text-slate-700">Voucher / Invoice Note (Optional)</label>
                <input
                  type="text"
                  value={purchaseNotes}
                  onChange={(e) => setPurchaseNotes(e.target.value)}
                  placeholder="e.g. Received from ASM with challan #452"
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>

            {/* Auto-Calculated Supplier Ledger Bar */}
            <div className="p-4 rounded-2xl bg-slate-900 text-white grid grid-cols-3 gap-4 text-center">
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Total Bill</span>
                <span className="text-base font-black font-mono mt-0.5 block">
                  ৳{totalBillNum.toFixed(2)}
                </span>
              </div>
              <div className="border-x border-slate-700">
                <span className="text-[10px] text-emerald-400 font-bold uppercase block">Paid Now</span>
                <span className="text-base font-black font-mono text-emerald-400 mt-0.5 block">
                  ৳{paidNum.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-rose-400 font-bold uppercase block">Auto Due (বকেয়া)</span>
                <span
                  className={`text-base font-black font-mono mt-0.5 block ${
                    dueNum > 0 ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  ৳{dueNum.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* Form Actions */}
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
              disabled={isLoading}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Saving Medicine Stock...</span>
                </>
              ) : (
                <>
                  <PlusCircle className="h-4 w-4" />
                  <span>Confirm & Save Medicine (সংরক্ষণ করুন)</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StockInPage;
