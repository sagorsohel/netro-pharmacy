import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Barcode,
  Boxes,
  Check,
  ClipboardList,
  Loader2,
  Pill,
  Plus,
  RefreshCw,
  Save,
  ScanLine,
  Settings as SettingsIcon,
  Tag,
  Truck,
  Utensils,
  Paperclip,
} from 'lucide-react';
import { useCreateMedicineMutation, useGetNextSkuQuery } from '../../store/api/medicineApi';
import { useGetPackagingPresetsQuery, type PackagingPreset } from '../../store/api/packagingPresetApi';
import { useGetSuppliersQuery } from '../../store/api/supplierApi';
import {
  useGetCategoriesQuery,
  useGetDosageRulesQuery,
  useGetGenericsQuery,
  useGetRacksQuery,
} from '../../store/api/productCatalogApi';
import { useAppSelector } from '../../store/hooks';
import { ean13Svg, isValidEan13 } from '../../lib/ean13';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { MedicineMediaFields } from '../../components/inventory/MedicineMediaFields';
import type { UploadedFile } from '../../store/api/uploadApi';

// local (Dhaka) date, not UTC — otherwise after midnight it shows yesterday
const localYmd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => localYmd(new Date());
const tk = (n: number) => `৳${(Number.isFinite(n) ? n : 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (v: string) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};
const inMonths = (m: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() + m);
  return localYmd(d);
};
const daysUntil = (ymd: string) => Math.ceil((new Date(`${ymd}T00:00:00`).getTime() - new Date(`${today()}T00:00:00`).getTime()) / 86400000);

// ---------- small UI pieces ----------
const inputCls =
  'w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-[13px] text-dark placeholder:text-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-hidden transition disabled:bg-slate-50';

const triggerCls = 'h-10 text-[13px] font-medium';
const NONE = '__none__';
const CUSTOM = '__custom__';

const Field: React.FC<{ label: string; required?: boolean; hint?: React.ReactNode; className?: string; children: React.ReactNode }> = ({
  label,
  required,
  hint,
  className,
  children,
}) => (
  <label className={`block space-y-1.5 ${className || ''}`}>
    <span className="text-[11px] font-semibold text-slate-600">
      {label} {required && <span className="text-rose-500">*</span>}
    </span>
    {children}
    {hint && <span className="block text-[10.5px] text-slate-400">{hint}</span>}
  </label>
);

const Card: React.FC<{
  n: number;
  icon: React.ElementType;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}> = ({ n, icon: Icon, title, subtitle, right, children }) => (
  <section className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
    <header className="flex items-center justify-between gap-3 px-5 sm:px-6 pt-5 pb-4">
      <div className="flex items-center gap-3">
        <span className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
          <Icon className="h-4.5 w-4.5" />
        </span>
        <div>
          <h2 className="text-sm font-black text-dark">
            <span className="text-primary mr-1">{n}.</span>
            {title}
          </h2>
          {subtitle && <p className="text-[11px] text-slate-400">{subtitle}</p>}
        </div>
      </div>
      {right}
    </header>
    <div className="px-5 sm:px-6 pb-6">{children}</div>
  </section>
);

const SettingsLink: React.FC<{ tab: string; label: string }> = ({ tab, label }) => (
  <Link to={`/product-settings?tab=${tab}`} className="text-[11px] font-semibold text-primary hover:underline whitespace-nowrap">
    {label}
  </Link>
);

// ---------- page ----------
export const StockInPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialSupplierId = searchParams.get('supplierId') || '';

  const { pharmacy } = useAppSelector((state) => state.auth);
  const pharmacyId = pharmacy?.id || 1001;

  // Everything below comes from Product Settings / Suppliers
  const { data: presetsRes } = useGetPackagingPresetsQuery({ pharmacyId, limit: 50 });
  const { data: suppliersRes } = useGetSuppliersQuery({ pharmacyId, isActive: true });
  const { data: categoriesRes } = useGetCategoriesQuery({ pharmacyId, isActive: true, limit: 100 });
  const { data: genericsRes } = useGetGenericsQuery({ pharmacyId, isActive: true, limit: 300 });
  const { data: racksRes } = useGetRacksQuery({ pharmacyId, isActive: true, limit: 100 });
  const { data: dosageRes } = useGetDosageRulesQuery({ pharmacyId, isActive: true, limit: 100 });
  const { data: nextSkuRes, refetch: refetchSku, isFetching: skuLoading } = useGetNextSkuQuery();
  const presets = presetsRes?.data || [];
  const suppliers = suppliersRes?.data || [];
  const categories = categoriesRes?.data || [];
  const generics = genericsRes?.data || [];
  const racks = racksRes?.data || [];
  const dosageRules = dosageRes?.data || [];

  const [createMedicine, { isLoading: saving }] = useCreateMedicineMutation();

  // 1. Medicine
  const [name, setName] = useState('');
  const [generic, setGeneric] = useState('');
  const [category, setCategory] = useState('');
  const [rackLocation, setRackLocation] = useState('');
  const [skuMode, setSkuMode] = useState<'auto' | 'scan'>('auto');
  const [scannedSku, setScannedSku] = useState('');

  // 2. Packaging & quantity
  const [presetId, setPresetId] = useState('');
  const [cartonUnit, setCartonUnit] = useState('Carton');
  const [mainPackaging, setMainPackaging] = useState('Box');
  const [subPackaging, setSubPackaging] = useState('Strip');
  const [smallestUnit, setSmallestUnit] = useState('Tablet');
  const [boxesPerCarton, setBoxesPerCarton] = useState(1);
  const [perBox, setPerBox] = useState(10); // strips per box
  const [perStrip, setPerStrip] = useState(10); // tablets per strip
  const [cartons, setCartons] = useState(0);
  const [looseBoxes, setLooseBoxes] = useState(1);

  // 3. Prices
  const [buyPerBox, setBuyPerBox] = useState('');
  const [sellUnit, setSellUnit] = useState('');
  const [sellStrip, setSellStrip] = useState('');
  const [sellBox, setSellBox] = useState('');
  const [batchNo, setBatchNo] = useState(`B-${Date.now().toString().slice(-6)}`);
  const [expiryDate, setExpiryDate] = useState('');
  const [minAlert, setMinAlert] = useState(100);
  const [maxDiscount, setMaxDiscount] = useState(''); // % — empty = no limit

  // 4. Dosage rule
  const [dosageRuleId, setDosageRuleId] = useState('');
  const [dosageNote, setDosageNote] = useState('');

  // 5. Supplier & payment
  const [supplierId, setSupplierId] = useState(initialSupplierId);
  const [purchaseDate, setPurchaseDate] = useState(today());
  const [totalBill, setTotalBill] = useState('');
  const [totalTouched, setTotalTouched] = useState(false);
  const [paid, setPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [purchaseNote, setPurchaseNote] = useState('');

  // 6. Photo & documents (optional)
  const [imageUrl, setImageUrl] = useState('');
  const [documents, setDocuments] = useState<UploadedFile[]>([]);
  const [filesUploading, setFilesUploading] = useState(false);

  const [error, setError] = useState<string | null>(null);

  // ---------- derived ----------
  const totalBoxes = cartons * boxesPerCarton + looseBoxes;
  const unitsPerBox = perBox * perStrip;
  const totalUnits = totalBoxes * unitsPerBox;
  const hasStripLevel = perStrip > 1; // e.g. syrup bottles have no strip level

  const buyBox = num(buyPerBox);
  const buyUnit = unitsPerBox > 0 ? buyBox / unitsPerBox : 0;
  const sellBoxNum = num(sellBox);
  const marginBox = sellBoxNum - buyBox;
  const marginPct = buyBox > 0 ? (marginBox / buyBox) * 100 : 0;
  const maxDiscNum = maxDiscount === '' ? null : num(maxDiscount);
  const lowestBoxPrice = maxDiscNum === null ? null : sellBoxNum * (1 - maxDiscNum / 100);
  const discountBelowCost = lowestBoxPrice !== null && buyBox > 0 && sellBoxNum > 0 && lowestBoxPrice < buyBox;

  const autoTotal = Number((totalBoxes * buyBox).toFixed(2));
  const bill = totalTouched ? num(totalBill) : autoTotal;
  const paidNum = Math.min(bill, Math.max(0, num(paid)));
  const due = Math.max(0, Number((bill - paidNum).toFixed(2)));

  const selectedSupplier = suppliers.find((s) => s.id === supplierId);
  const selectedRule = dosageRules.find((r) => r.id === dosageRuleId);
  const autoSku = nextSkuRes?.data?.sku || '';
  const skuForPreview = skuMode === 'auto' ? autoSku : scannedSku.trim();
  const scannedValid = isValidEan13(scannedSku.trim());

  const barcodeSvg = useMemo(() => {
    try {
      return skuForPreview && isValidEan13(skuForPreview) ? ean13Svg(skuForPreview, { moduleWidth: 1.6, height: 46 }) : '';
    } catch {
      return '';
    }
  }, [skuForPreview]);

  // ---------- packaging presets (from Product Settings) ----------
  const applyPreset = (p: PackagingPreset) => {
    setPresetId(p.id);
    setCartonUnit(p.cartonUnit || 'Carton');
    setMainPackaging(p.mainPackaging || 'Box');
    setSubPackaging(p.subPackaging || 'Strip');
    setSmallestUnit(p.smallestUnit || 'Tablet');
    setBoxesPerCarton(Math.max(1, Number(p.boxesPerCarton) || 1));
    setPerBox(Math.max(1, Number(p.quantityPerBox) || 1));
    setPerStrip(Math.max(1, Number(p.quantityPerStrip) || 1));
  };

  // default preset once settings load
  useEffect(() => {
    if (!presetId && presets.length) applyPreset(presets.find((p) => p.isDefault) || presets[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presets.length]);

  // default category once settings load
  useEffect(() => {
    if (!category && categories.length) setCategory(categories[0].name);
  }, [categories, category]);

  // choosing a category picks the matching packing system (Tablet -> tablet preset, Syrup -> bottle ...)
  const chooseCategory = (c: string) => {
    setCategory(c);
    const match = presets.find((p) => (p.packingType || '').toLowerCase() === c.toLowerCase());
    if (match) applyPreset(match);
  };

  // keep the three selling prices in step (unit -> strip -> box)
  const fromUnit = (v: string) => {
    setSellUnit(v);
    const u = parseFloat(v);
    if (Number.isFinite(u)) {
      setSellStrip((u * perStrip).toFixed(2));
      setSellBox((u * unitsPerBox).toFixed(2));
    }
  };
  const fromStrip = (v: string) => {
    setSellStrip(v);
    const s = parseFloat(v);
    if (Number.isFinite(s) && perStrip > 0) {
      setSellUnit((s / perStrip).toFixed(2));
      setSellBox((s * perBox).toFixed(2));
    }
  };
  const fromBox = (v: string) => {
    setSellBox(v);
    const b = parseFloat(v);
    if (Number.isFinite(b) && unitsPerBox > 0) {
      setSellUnit((b / unitsPerBox).toFixed(2));
      setSellStrip((b / perBox).toFixed(2));
    }
  };
  // when the pack size changes, re-derive strip/box price from the unit price
  useEffect(() => {
    if (sellUnit) fromUnit(sellUnit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perBox, perStrip]);

  // ---------- submit ----------
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const fail = (m: string) => {
      setError(m);
      document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (filesUploading) return fail('Please wait — files are still uploading.');
    if (!name.trim()) return fail('Medicine (brand) name is required.');
    if (!generic.trim()) return fail('Generic name is required.');
    if (!category) return fail('Choose a category.');
    if (skuMode === 'scan' && !scannedValid) return fail('The scanned barcode must be a valid 13-digit EAN-13 code.');
    if (totalBoxes <= 0) return fail(`Enter how many ${mainPackaging.toLowerCase()}es you bought.`);
    if (num(sellUnit) <= 0) return fail('Enter the selling price.');
    if (!expiryDate) return fail('Enter the expiry date (মেয়াদ শেষের তারিখ) printed on the box.');
    if (expiryDate < today()) return fail('This expiry date has already passed — check the date on the box.');
    if (buyBox <= 0 && bill <= 0) return fail('Enter the buying price (কেনা দাম) — without it profit cannot be worked out.');
    if (!supplierId) return fail('Choose the supplier you bought from (needed for the due ledger).');
    if (num(paid) > bill + 0.001) return fail('Paid amount cannot be more than the total bill.');
    if (maxDiscNum !== null && (maxDiscNum < 0 || maxDiscNum > 100)) return fail('Max discount must be between 0 and 100 %.');

    try {
      const res = await createMedicine({
        pharmacyId,
        name: name.trim(),
        generic: generic.trim(),
        category,
        rackLocation: rackLocation || undefined,
        sku: skuMode === 'scan' ? scannedSku.trim() : undefined, // empty = auto 13-digit code
        // packaging
        packingSystemId: presetId || undefined,
        packingType: category,
        mainPackaging,
        subPackaging,
        smallestUnit,
        boxesPerCarton,
        quantityPerBox: perBox,
        quantityPerStrip: perStrip,
        cartonQty: totalBoxes,
        packetPerCarton: perBox,
        piecePerPacket: perStrip,
        totalPieces: totalUnits,
        // prices
        // only the total bill typed? then price per box = bill ÷ boxes
        purchasePricePerBox: (buyBox > 0 ? buyBox : totalBoxes > 0 ? bill / totalBoxes : 0).toFixed(2),
        unitSellingPrice: num(sellUnit).toFixed(2),
        stripSellingPrice: num(sellStrip).toFixed(2),
        boxSellingPrice: sellBoxNum.toFixed(2),
        batchNo: batchNo.trim(),
        expiryDate,
        minThresholdPieces: minAlert,
        maxDiscountPercent: maxDiscNum,
        imageUrl: imageUrl || null,
        documents,
        // dosage rule
        dosageRuleId: selectedRule?.id,
        dosageRule: selectedRule?.name,
        dosageInstruction: selectedRule?.instruction || undefined,
        dosageNote: dosageNote.trim() || undefined,
        // supplier ledger
        supplierId,
        supplier: selectedSupplier?.companyName,
        totalPurchaseAmount: bill,
        paidAmount: paidNum,
        paymentMethod,
        purchaseDate,
        purchaseNotes: purchaseNote.trim() || undefined,
      }).unwrap();
      navigate(`/inventory/${res.data.id}?added=1`);
    } catch (err: any) {
      refetchSku();
      fail(err?.data?.message || 'Could not save the medicine.');
    }
  };

  const unitLabel = smallestUnit || 'Unit';

  return (
    <form onSubmit={handleSubmit} className="max-w-6xl mx-auto space-y-5 pb-16 font-sans text-dark">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/inventory" className="h-10 w-10 rounded-2xl bg-white border border-slate-100 text-slate-500 hover:text-dark flex items-center justify-center shadow-xs">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-black tracking-tight">Add Medicine</h1>
            <p className="text-xs text-slate-500">নতুন ওষুধ যোগ করুন — dropdowns come from Product Settings.</p>
          </div>
        </div>
        <Link
          to="/product-settings"
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-100 text-xs font-semibold text-slate-600 hover:text-primary shadow-xs"
        >
          <SettingsIcon className="h-3.5 w-3.5" /> Product Settings
        </Link>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 text-xs font-medium">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          {/* 1. Medicine */}
          <Card n={1} icon={Pill} title="Medicine" subtitle="Name, generic, category and shelf">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Brand name" required>
                <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Napa Extra" autoFocus />
              </Field>
              <Field label="Generic name" required hint={<SettingsLink tab="generics" label="+ Manage generics" />}>
                <input
                  className={inputCls}
                  list="generic-options"
                  value={generic}
                  onChange={(e) => setGeneric(e.target.value)}
                  placeholder="Type or pick, e.g. Paracetamol 500mg"
                />
                <datalist id="generic-options">
                  {generics.map((g) => (
                    <option key={g.id} value={g.name}>
                      {g.therapeuticClass || ''}
                    </option>
                  ))}
                </datalist>
              </Field>
              <Field label="Category" required hint={<SettingsLink tab="categories" label="+ Manage categories" />}>
                <Select value={category || undefined} onValueChange={chooseCategory}>
                  <SelectTrigger className={triggerCls}>
                    <SelectValue placeholder={categories.length ? 'Choose category' : 'No categories — add in Product Settings'} />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.name}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Rack / shelf" hint={<SettingsLink tab="racks" label="+ Manage racks" />}>
                <Select value={rackLocation || NONE} onValueChange={(v) => setRackLocation(v === NONE ? '' : v)}>
                  <SelectTrigger className={triggerCls}>
                    <SelectValue placeholder="Not set" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Not set</SelectItem>
                    {racks.map((r) => (
                      <SelectItem key={r.id} value={r.name}>
                        {r.name}
                        {r.zone ? ` — ${r.zone}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            {/* SKU / barcode */}
            <div className="mt-5 rounded-2xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
                  <Barcode className="h-3.5 w-3.5 text-primary" /> SKU / Barcode (13 digits)
                </span>
                <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold">
                  <button type="button" onClick={() => setSkuMode('auto')} className={`px-3 py-1.5 rounded-lg cursor-pointer ${skuMode === 'auto' ? 'bg-white text-primary shadow-xs' : 'text-slate-500'}`}>
                    Auto-generate
                  </button>
                  <button type="button" onClick={() => setSkuMode('scan')} className={`px-3 py-1.5 rounded-lg cursor-pointer ${skuMode === 'scan' ? 'bg-white text-primary shadow-xs' : 'text-slate-500'}`}>
                    Use box barcode
                  </button>
                </div>
              </div>
              {skuMode === 'auto' ? (
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono text-sm font-bold tracking-widest text-dark">{autoSku || '— — —'}</span>
                  <button type="button" onClick={() => refetchSku()} title="Refresh" className="p-1 rounded-md text-slate-400 hover:text-primary cursor-pointer">
                    <RefreshCw className={`h-3.5 w-3.5 ${skuLoading ? 'animate-spin' : ''}`} />
                  </button>
                  <span className="text-[11px] text-slate-400">Unique code is locked in when you save.</span>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="relative flex-1">
                    <ScanLine className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      className={`${inputCls} pl-9 font-mono tracking-widest`}
                      value={scannedSku}
                      onChange={(e) => setScannedSku(e.target.value.replace(/\D/g, '').slice(0, 13))}
                      placeholder="Scan or type the 13-digit barcode on the box"
                      inputMode="numeric"
                    />
                  </div>
                  {scannedSku && (
                    <span className={`text-[11px] font-semibold ${scannedValid ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {scannedValid ? '✓ Valid barcode' : scannedSku.length < 13 ? `${13 - scannedSku.length} digits left` : 'Check digit is wrong'}
                    </span>
                  )}
                </div>
              )}
            </div>
          </Card>

          {/* 2. Packaging & quantity */}
          <Card
            n={2}
            icon={Boxes}
            title="Packaging & quantity bought"
            subtitle="Pick a packing system from Product Settings"
            right={<SettingsLink tab="packing" label="+ Packing systems" />}
          >
            <Field
              label="Packing system"
              className="mb-4"
              hint={presets.length ? 'Fills the pack sizes below — you can still change them.' : 'No packing systems yet — add one in Product Settings.'}
            >
              <Select
                value={presetId || CUSTOM}
                onValueChange={(v) => {
                  const p = presets.find((x) => x.id === v);
                  if (p) applyPreset(p);
                  else setPresetId('');
                }}
              >
                <SelectTrigger className={triggerCls}>
                  <SelectValue placeholder="Choose packing system" />
                </SelectTrigger>
                <SelectContent>
                  {presets.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} · {p.boxesPerCarton || 1}×{p.quantityPerBox}×{p.quantityPerStrip}
                      {p.isDefault ? ' (default)' : ''}
                    </SelectItem>
                  ))}
                  <SelectItem value={CUSTOM}>Custom — type sizes myself</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label={`${mainPackaging}es per ${cartonUnit}`}>
                  <input type="number" min={1} className={inputCls} value={boxesPerCarton} onChange={(e) => { setBoxesPerCarton(Math.max(1, Number(e.target.value) || 1)); setPresetId(''); }} />
                </Field>
                <Field label={`${subPackaging}s per ${mainPackaging}`}>
                  <input type="number" min={1} className={inputCls} value={perBox} onChange={(e) => { setPerBox(Math.max(1, Number(e.target.value) || 1)); setPresetId(''); }} />
                </Field>
                <Field label={`${unitLabel}s per ${subPackaging}`}>
                  <input type="number" min={1} className={inputCls} value={perStrip} onChange={(e) => { setPerStrip(Math.max(1, Number(e.target.value) || 1)); setPresetId(''); }} />
                </Field>
              </div>
              <p className="mt-3 text-[11px] text-slate-500">
                1 {cartonUnit} = {boxesPerCarton} {mainPackaging} · 1 {mainPackaging} = {perBox} {subPackaging}
                {hasStripLevel && ` · 1 ${subPackaging} = ${perStrip} ${unitLabel}`} → <strong className="text-dark">{unitsPerBox} {unitLabel} per {mainPackaging}</strong>
              </p>
            </div>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3 items-end">
              <Field label={`${cartonUnit}s bought`}>
                <input type="number" min={0} className={inputCls} value={cartons} onChange={(e) => setCartons(Math.max(0, Number(e.target.value) || 0))} />
              </Field>
              <Field label={`+ loose ${mainPackaging}es`}>
                <input type="number" min={0} className={inputCls} value={looseBoxes} onChange={(e) => setLooseBoxes(Math.max(0, Number(e.target.value) || 0))} />
              </Field>
              <div className="col-span-2 sm:col-span-1 h-10 rounded-xl bg-primary/10 text-primary font-bold text-xs flex items-center justify-center">
                {totalBoxes} {mainPackaging} = {totalUnits.toLocaleString()} {unitLabel}
              </div>
            </div>
          </Card>

          {/* 3. Prices */}
          <Card n={3} icon={Tag} title="Buying & selling price" subtitle="Change any selling price — the others follow">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_2fr] gap-4">
              <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 space-y-2">
                <Field label={`Buying price per ${mainPackaging} (কেনা দাম)`}>
                  <input type="number" min={0} step="0.01" className={`${inputCls} font-mono`} value={buyPerBox} onChange={(e) => setBuyPerBox(e.target.value)} placeholder="0.00" />
                </Field>
                <p className="text-[11px] text-amber-800">
                  = {tk(buyUnit)} per {unitLabel}
                  {hasStripLevel && ` · ${tk(buyUnit * perStrip)} per ${subPackaging}`}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
                <span className="text-[11px] font-semibold text-slate-600">Selling price (বিক্রয় দাম)</span>
                <div className={`mt-1.5 grid gap-2 ${hasStripLevel ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  <Field label={`per ${unitLabel}`} required>
                    <input type="number" min={0} step="0.01" className={`${inputCls} font-mono`} value={sellUnit} onChange={(e) => fromUnit(e.target.value)} placeholder="0.00" />
                  </Field>
                  {hasStripLevel && (
                    <Field label={`per ${subPackaging}`}>
                      <input type="number" min={0} step="0.01" className={`${inputCls} font-mono`} value={sellStrip} onChange={(e) => fromStrip(e.target.value)} placeholder="0.00" />
                    </Field>
                  )}
                  <Field label={`per ${mainPackaging}`}>
                    <input type="number" min={0} step="0.01" className={`${inputCls} font-mono`} value={sellBox} onChange={(e) => fromBox(e.target.value)} placeholder="0.00" />
                  </Field>
                </div>
                {buyBox > 0 && sellBoxNum > 0 && (
                  <p className={`mt-2 text-[11px] font-semibold ${marginBox >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {marginBox >= 0 ? 'Profit' : 'Loss'} {tk(Math.abs(marginBox))} per {mainPackaging} ({marginPct.toFixed(1)}%)
                  </p>
                )}
              </div>
            </div>
            <div className="mt-4 rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-4 items-start">
              <Field label="Max discount at sale (%)" hint="Empty = no limit · 0 = no discount">
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    className={`${inputCls} pr-8 font-mono`}
                    value={maxDiscount}
                    onChange={(e) => setMaxDiscount(e.target.value)}
                    placeholder="No limit"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400">%</span>
                </div>
              </Field>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5 pt-5">
                  {['', '0', '5', '10', '15', '20'].map((v) => (
                    <button
                      key={v || 'none'}
                      type="button"
                      onClick={() => setMaxDiscount(v)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        maxDiscount === v ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-200 hover:border-primary/50'
                      }`}
                    >
                      {v === '' ? 'No limit' : `${v}%`}
                    </button>
                  ))}
                </div>
                {lowestBoxPrice !== null && sellBoxNum > 0 && (
                  <p className={`text-[11px] font-semibold ${discountBelowCost ? 'text-rose-600' : 'text-slate-500'}`}>
                    POS can go down to {tk(lowestBoxPrice)} per {mainPackaging} ({tk(num(sellUnit) * (1 - (maxDiscNum || 0) / 100))} per {unitLabel})
                    {discountBelowCost && ' — below your buying price!'}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
                <Field label="Expiry date (মেয়াদ শেষ)" required hint="Copy the EXP date printed on the box">
                  <input
                    type="date"
                    className={`${inputCls} ${expiryDate ? '' : 'border-amber-300'}`}
                    value={expiryDate}
                    min={today()}
                    onChange={(e) => setExpiryDate(e.target.value)}
                  />
                </Field>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { l: '6 months', m: 6 },
                    { l: '1 year', m: 12 },
                    { l: '2 years', m: 24 },
                    { l: '3 years', m: 36 },
                  ].map((o) => (
                    <button
                      key={o.m}
                      type="button"
                      onClick={() => setExpiryDate(inMonths(o.m))}
                      className="px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white text-[11px] font-semibold text-slate-600 hover:border-amber-400 cursor-pointer"
                    >
                      +{o.l}
                    </button>
                  ))}
                </div>
              </div>
              {expiryDate && (
                <p className={`text-[11px] font-semibold mt-2 ${daysUntil(expiryDate) <= 90 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {daysUntil(expiryDate) < 0
                    ? 'Already expired!'
                    : daysUntil(expiryDate) <= 90
                    ? `Expires in ${daysUntil(expiryDate)} days — it will be highlighted in Medicine Stock.`
                    : `Good for ${daysUntil(expiryDate)} days (${Math.floor(daysUntil(expiryDate) / 30)} months).`}
                </p>
              )}
            </div>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Batch no.">
                <input className={`${inputCls} font-mono`} value={batchNo} onChange={(e) => setBatchNo(e.target.value)} />
              </Field>
              <Field label={`Low-stock alert (${unitLabel}s)`}>
                <input type="number" min={0} className={inputCls} value={minAlert} onChange={(e) => setMinAlert(Math.max(0, Number(e.target.value) || 0))} />
              </Field>
            </div>
          </Card>

          {/* 4. Dosage rule */}
          <Card
            n={4}
            icon={Utensils}
            title="How to take (খাওয়ার নিয়ম)"
            subtitle="Optional — printed for the patient"
            right={<SettingsLink tab="dosage" label="+ Manage rules" />}
          >
            {dosageRules.length === 0 ? (
              <p className="text-xs text-slate-500">
                No dosage rules yet. <SettingsLink tab="dosage" label="Add them in Product Settings" /> (one click loads 10 common rules).
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setDosageRuleId('')}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${!dosageRuleId ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-500 border-slate-200'}`}
                >
                  None
                </button>
                {dosageRules.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setDosageRuleId(r.id)}
                    title={r.instruction || ''}
                    className={`px-3 py-2 rounded-xl border text-left cursor-pointer transition ${
                      dosageRuleId === r.id ? 'bg-primary text-white border-primary' : 'bg-white text-dark border-slate-200 hover:border-primary/50'
                    }`}
                  >
                    <span className="block text-xs font-bold font-mono">{r.name}</span>
                    {r.instruction && (
                      <span className={`block text-[10px] ${dosageRuleId === r.id ? 'text-white/80' : 'text-slate-400'}`}>{r.instruction}</span>
                    )}
                  </button>
                ))}
              </div>
            )}
            <Field label="Extra note (optional)" className="mt-4">
              <input
                className={inputCls}
                value={dosageNote}
                onChange={(e) => setDosageNote(e.target.value)}
                placeholder="e.g. ভরা পেটে খাবেন / Do not take with milk"
                maxLength={500}
              />
            </Field>
          </Card>

          {/* 5. Supplier & payment */}
          <Card
            n={5}
            icon={Truck}
            title="Supplier & payment"
            subtitle="Due is calculated and added to the supplier ledger automatically"
            right={
              <Link to="/suppliers/new" className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-1">
                <Plus className="h-3 w-3" /> New supplier
              </Link>
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Supplier" required>
                <Select value={supplierId || undefined} onValueChange={setSupplierId}>
                  <SelectTrigger className={triggerCls}>
                    <SelectValue placeholder={suppliers.length ? 'Choose supplier…' : 'No suppliers — add one first'} />
                  </SelectTrigger>
                  <SelectContent>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.companyName}
                        {Number(s.totalDue || 0) > 0 ? ` (due ${tk(Number(s.totalDue))})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Purchase date">
                <input type="date" className={inputCls} value={purchaseDate} max={today()} onChange={(e) => setPurchaseDate(e.target.value)} />
              </Field>
              <Field
                label="Total bill (৳)"
                hint={
                  totalTouched ? (
                    <button
                      type="button"
                      className="text-primary font-semibold cursor-pointer"
                      onClick={() => {
                        setTotalTouched(false);
                        setTotalBill('');
                      }}
                    >
                      Use calculated {tk(autoTotal)}
                    </button>
                  ) : (
                    `${totalBoxes} ${mainPackaging} × ${tk(buyBox)}`
                  )
                }
              >
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className={`${inputCls} font-mono`}
                  value={totalTouched ? totalBill : autoTotal ? autoTotal.toFixed(2) : ''}
                  onChange={(e) => {
                    setTotalTouched(true);
                    setTotalBill(e.target.value);
                  }}
                  placeholder="0.00"
                />
              </Field>
              <Field
                label="Paid now (৳)"
                hint={
                  <span className="flex gap-3">
                    <button type="button" className="text-primary font-semibold cursor-pointer" onClick={() => setPaid(bill.toFixed(2))}>
                      Paid in full
                    </button>
                    <button type="button" className="text-slate-500 font-semibold cursor-pointer" onClick={() => setPaid('0')}>
                      Nothing paid
                    </button>
                  </span>
                }
              >
                <input type="number" min={0} step="0.01" className={`${inputCls} font-mono`} value={paid} onChange={(e) => setPaid(e.target.value)} placeholder="0.00" />
              </Field>
              <Field label="Payment method">
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger className={triggerCls}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {['Cash', 'bKash', 'Nagad', 'Bank Transfer', 'Cheque'].map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Voucher note (optional)">
                <input className={inputCls} value={purchaseNote} onChange={(e) => setPurchaseNote(e.target.value)} placeholder="Supplier invoice no., remarks…" />
              </Field>
            </div>
            <div className={`mt-4 rounded-2xl p-4 flex items-center justify-between ${due > 0 ? 'bg-rose-50 border border-rose-100' : 'bg-emerald-50 border border-emerald-100'}`}>
              <span className="text-xs font-semibold text-slate-600">Due to {selectedSupplier?.companyName || 'supplier'} (বাকি)</span>
              <span className={`text-xl font-black font-mono ${due > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{tk(due)}</span>
            </div>
          </Card>

          {/* 6. Photo & documents */}
          <Card n={6} icon={Paperclip} title="Photo & documents" subtitle="Optional — product photo and any number of files">
            <MedicineMediaFields
              imageUrl={imageUrl}
              onImageChange={setImageUrl}
              documents={documents}
              onDocumentsChange={setDocuments}
              onUploadingChange={setFilesUploading}
            />
          </Card>
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-4 space-y-4">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-5">
            <div className="flex items-start gap-3">
              {imageUrl ? (
                <img src={imageUrl} alt="" className="h-10 w-10 rounded-2xl object-cover border border-slate-100 shrink-0" />
              ) : (
                <span className="h-10 w-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <ClipboardList className="h-5 w-5" />
                </span>
              )}
              <div className="min-w-0">
                <div className="text-sm font-black truncate">{name || 'New medicine'}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {generic || 'Generic name'} · {category || 'Category'}
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-dashed border-slate-200 p-3 flex flex-col items-center min-h-[86px] justify-center">
              {barcodeSvg ? (
                <div className="[&>svg]:max-w-full [&>svg]:h-auto" dangerouslySetInnerHTML={{ __html: barcodeSvg }} />
              ) : (
                <span className="text-[11px] text-slate-400">{skuMode === 'scan' ? 'Scan the box barcode' : 'Loading SKU…'}</span>
              )}
            </div>

            <dl className="mt-4 space-y-2 text-xs">
              {[
                ['Stock in', `${totalBoxes} ${mainPackaging} · ${totalUnits.toLocaleString()} ${unitLabel}`],
                ['Buying cost', tk(bill)],
                ['Selling value', tk(sellBoxNum * totalBoxes)],
                ['Expected profit', tk(sellBoxNum * totalBoxes - bill)],
                ['Paid', tk(paidNum)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="font-semibold font-mono text-right">{v}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-2 pt-2 border-t border-slate-100">
                <dt className="font-bold">Due</dt>
                <dd className={`font-black font-mono ${due > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{tk(due)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Max discount</dt>
                <dd className="font-semibold text-right">{maxDiscNum === null ? 'No limit' : `${maxDiscNum}%`}</dd>
              </div>
              {selectedRule && (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Dose</dt>
                  <dd className="font-semibold text-right">{selectedRule.name}</dd>
                </div>
              )}
            </dl>

            <button
              type="submit"
              disabled={saving || filesUploading}
              className="mt-5 w-full h-11 rounded-2xl bg-primary hover:bg-primary-hover text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-primary/20 disabled:opacity-60 cursor-pointer"
            >
              {saving || filesUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {filesUploading ? 'Uploading files…' : 'Save medicine'}
            </button>
            <p className="mt-2 text-[10.5px] text-slate-400 text-center flex items-center justify-center gap-1">
              <Check className="h-3 w-3" /> Stock, SKU and supplier due are saved together
            </p>
          </div>
        </aside>
      </div>
    </form>
  );
};

export default StockInPage;
