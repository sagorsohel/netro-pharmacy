import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Barcode,
  Boxes,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Loader2,
  MapPin,
  Pill,
  Printer,
  Receipt,
  Tag,
  Truck,
  Utensils,
  FileText,
  Paperclip,
} from 'lucide-react';
import { useGetMedicineByIdQuery, type MedicineDetail, type MedicinePurchase } from '../../store/api/medicineApi';
import type { PharmacySupplier, SupplierPurchaseItem } from '../../store/api/supplierApi';
import { useAppSelector } from '../../store/hooks';
import { ean13Svg, isValidEan13 } from '../../lib/ean13';
import { printSupplierVoucher } from '../../utils/printSupplierVoucher';
import { formatSize } from '../../components/inventory/MedicineMediaFields';

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const tk = (v: unknown) => `৳${n(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (d?: string | null) =>
  d ? new Date(d.length === 10 ? `${d}T00:00:00` : d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

const Info: React.FC<{ label: string; value: React.ReactNode; mono?: boolean }> = ({ label, value, mono }) => (
  <div>
    <div className="text-[10.5px] font-semibold text-slate-400 uppercase tracking-wide">{label}</div>
    <div className={`text-[13px] font-semibold text-dark mt-0.5 ${mono ? 'font-mono' : ''}`}>{value || '—'}</div>
  </div>
);

const Panel: React.FC<{ icon: React.ElementType; title: string; right?: React.ReactNode; children: React.ReactNode; className?: string }> = ({
  icon: Icon,
  title,
  right,
  children,
  className,
}) => (
  <section className={`bg-white rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] p-5 sm:p-6 ${className || ''}`}>
    <div className="flex items-center justify-between gap-2 mb-4">
      <h2 className="text-sm font-black text-dark flex items-center gap-2">
        <span className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
          <Icon className="h-4 w-4" />
        </span>
        {title}
      </h2>
      {right}
    </div>
    {children}
  </section>
);

const LABEL_CFG_KEY = 'netro_barcode_label_cfg_v3';
const LABEL_SIZES = [
  { id: '50x25', label: '50×25mm', w: 50, h: 25, rotate: false },
  { id: '50x30', label: '50×30mm', w: 50, h: 30, rotate: false },
  { id: '40x25', label: '40×25mm', w: 40, h: 25, rotate: false },
  { id: '40x30', label: '40×30mm', w: 40, h: 30, rotate: false },
  { id: '38x25', label: '38×25mm', w: 38, h: 25, rotate: false },
  { id: '30x50', label: '30×50mm', w: 30, h: 50, rotate: false },
  { id: '25x50', label: '25×50mm', w: 25, h: 50, rotate: false },
  { id: '25x38', label: '25×38mm', w: 25, h: 38, rotate: false },
] as const;

interface LabelConfig {
  w: number;
  h: number;
  rotate: boolean;
}

const DEFAULT_LABEL_CFG: LabelConfig = { w: 50, h: 25, rotate: false };

const getSavedLabelCfg = (): LabelConfig => {
  try {
    const raw = localStorage.getItem(LABEL_CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const w = Number(parsed?.w);
      const h = Number(parsed?.h);
      if (Number.isFinite(w) && w >= 15 && w <= 120 && Number.isFinite(h) && h >= 15 && h <= 120) {
        return { w, h, rotate: Boolean(parsed?.rotate) };
      }
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_LABEL_CFG;
};

const saveLabelCfg = (cfg: LabelConfig) => {
  try {
    localStorage.setItem(LABEL_CFG_KEY, JSON.stringify(cfg));
  } catch {
    /* ignore */
  }
};

/**
 * Prints barcode stickers — 1 label per page (medicine name + pure black EAN-13 barcode).
 * Supports both horizontal (e.g. 50×30mm) and tall/rotated rolls (e.g. 30×50mm, 25×50mm).
 */
const printBarcodeLabels = (med: MedicineDetail, copies: number, cfg: LabelConfig, testFrame = false) => {
  if (!med.sku || !isValidEan13(med.sku)) return;
  const count = testFrame ? 1 : Math.max(1, Math.min(200, Math.floor(Number(copies) || 1)));
  const w = Math.max(15, Math.min(120, Number(cfg.w) || 50));
  const h = Math.max(15, Math.min(120, Number(cfg.h) || 30));

  // Exact physical mm box — avoids Chromium splitting SVG across pages
  const pageH = Math.max(10, Number((h - 0.5).toFixed(2)));
  const boxW = cfg.rotate ? pageH : w;
  const boxH = cfg.rotate ? w : pageH;
  const padX = 2.5;
  const padY = 1.6;
  const innerW = Math.max(12, boxW - padX * 2);
  const innerH = Math.max(10, boxH - padY * 2);

  const nameH = Math.min(5.2, Math.max(3.6, innerH * 0.23));
  const gapMm = 0.8;
  const barW = innerW;
  const barH = Math.max(8, innerH - nameH - gapMm);

  // Match SVG internal aspect ratio to (barW x barH) so BOTH width & digits fill cleanly inside 1 sticker
  const moduleWidth = 2;
  const svgUnitsW = 117 * moduleWidth; // 22 quiet + 95 modules
  const textUnitsH = 14;
  const targetUnitsH = Math.max(34, Math.round(svgUnitsW / (barW / barH)));
  const barUnitsH = Math.max(20, targetUnitsH - textUnitsH);

  const svg = ean13Svg(med.sku, { moduleWidth, height: barUnitsH, color: '#000000', showText: true });
  const nameFontPt = innerW <= 26 ? 6.5 : innerW <= 36 ? 7.5 : innerW <= 44 ? 8.5 : 9;

  const label = `
    <div class="label">
      ${testFrame ? '<div class="frame"></div>' : ''}
      <div class="inner">
        <div class="name">${esc(med.name)}</div>
        <div class="barcode">${svg}</div>
      </div>
    </div>`;

  const innerStyle = cfg.rotate
    ? `
      position: absolute;
      top: 50%;
      left: 50%;
      width: ${innerW.toFixed(2)}mm;
      height: ${innerH.toFixed(2)}mm;
      transform: translate(-50%, -50%) rotate(90deg);`
    : `
      width: ${innerW.toFixed(2)}mm;
      height: ${innerH.toFixed(2)}mm;
      margin: ${padY.toFixed(2)}mm auto 0;`;

  const html = `<!doctype html><html><head><meta charset="utf-8" /><title>${esc(med.name)} labels</title><style>
    @page { size: ${w}mm ${h}mm; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${w}mm;
      margin: 0;
      padding: 0;
      background: #fff;
      color: #000;
      font-family: Arial, 'Segoe UI', 'Nirmala UI', 'Noto Sans Bengali', sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .label {
      position: relative;
      width: ${w}mm;
      height: ${pageH}mm;
      overflow: hidden;
      page-break-inside: avoid;
      break-inside: avoid;
      page-break-after: always;
      break-after: page;
    }
    .label:last-child { page-break-after: auto; break-after: auto; }
    .frame {
      position: absolute;
      inset: 0.6mm;
      border: 0.3mm solid #000;
      pointer-events: none;
    }
    .inner {
      ${innerStyle}
      text-align: center;
      overflow: hidden;
    }
    .name {
      width: 100%;
      height: ${nameH.toFixed(2)}mm;
      line-height: ${nameH.toFixed(2)}mm;
      font-size: ${nameFontPt}pt;
      font-weight: 700;
      color: #000;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-bottom: ${gapMm.toFixed(2)}mm;
    }
    .barcode {
      width: ${barW.toFixed(2)}mm;
      height: ${barH.toFixed(2)}mm;
      margin: 0 auto;
      overflow: hidden;
    }
    .barcode svg {
      width: ${barW.toFixed(2)}mm;
      height: ${barH.toFixed(2)}mm;
      display: block;
    }
  </style></head><body>${Array.from({ length: count }, () => label).join('')}</body></html>`;

  const iframe = document.createElement('iframe');
  Object.assign(iframe.style, {
    position: 'fixed',
    right: '0',
    bottom: '0',
    width: '0',
    height: '0',
    border: '0',
    visibility: 'hidden',
  });
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) {
    if (document.body.contains(iframe)) document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) document.body.removeChild(iframe);
    }, 1500);
  }, 250);
};

export const MedicineDetailsPage: React.FC = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const justAdded = searchParams.get('added') === '1';
  const { pharmacy } = useAppSelector((state) => state.auth);
  const { data, isLoading, isError } = useGetMedicineByIdQuery(id, { skip: !id });
  const [labelCount, setLabelCount] = useState(24);
  const [labelCfg, setLabelCfg] = useState<LabelConfig>(getSavedLabelCfg);
  const updateLabelCfg = (patch: Partial<LabelConfig>) => {
    setLabelCfg((prev) => {
      const next = { ...prev, ...patch };
      saveLabelCfg(next);
      return next;
    });
  };
  const selectedPresetId =
    LABEL_SIZES.find((s) => s.w === labelCfg.w && s.h === labelCfg.h && s.rotate === labelCfg.rotate)?.id || 'custom';

  const med = data?.data;

  const barcodeSvg = useMemo(() => {
    if (!med?.sku || !isValidEan13(med.sku)) return '';
    return ean13Svg(med.sku, { moduleWidth: 2, height: 64 });
  }, [med?.sku]);

  if (isLoading) {
    return (
      <div className="h-64 flex items-center justify-center text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  if (isError || !med) {
    return (
      <div className="max-w-xl mx-auto mt-16 text-center space-y-3">
        <AlertTriangle className="h-8 w-8 text-rose-500 mx-auto" />
        <p className="text-sm font-semibold">Medicine not found.</p>
        <Link to="/inventory" className="text-primary text-xs font-semibold hover:underline">
          Back to stock
        </Link>
      </div>
    );
  }

  const unit = med.smallestUnit || 'Unit';
  const box = med.mainPackaging || 'Box';
  const strip = med.subPackaging || 'Strip';
  const perStrip = n(med.quantityPerStrip || med.piecePerPacket) || 1;
  const perBox = n(med.quantityPerBox || med.packetPerCarton) || 1;
  const unitsPerBox = perStrip * perBox;
  const stock = n(med.totalPieces);
  const stockBoxes = Math.floor(stock / unitsPerBox);
  const stockStrips = Math.floor((stock % unitsPerBox) / perStrip);
  const stockLoose = stock % perStrip;

  const buyBox = n(med.purchasePricePerBox);
  const sellUnit = n(med.unitSellingPrice);
  const sellStrip = n(med.stripSellingPrice) || sellUnit * perStrip;
  const sellBox = n(med.boxSellingPrice) || sellUnit * unitsPerBox;
  const margin = sellBox - buyBox;
  const marginPct = buyBox > 0 ? (margin / buyBox) * 100 : 0;

  const expiry = med.expiryDate ? new Date(med.expiryDate) : null;
  const daysToExpiry = expiry ? Math.ceil((expiry.getTime() - Date.now()) / 86400000) : null;
  const lowStock = stock <= n(med.minThresholdPieces);

  const purchases = med.purchases || [];
  const totals = purchases.reduce(
    (a, p) => ({ bought: a.bought + n(p.totalAmount), paid: a.paid + n(p.paidAmount), due: a.due + n(p.dueAmount), boxes: a.boxes + n(p.boxQty) }),
    { bought: 0, paid: 0, due: 0, boxes: 0 }
  );

  const printPurchase = (p: MedicinePurchase) => {
    const supplier = {
      id: p.supplierId,
      pharmacyId: pharmacy?.id || 1001,
      companyName: p.supplierName || med.supplier || 'Supplier',
      phone: p.supplierPhone || '',
      isActive: true,
    } as PharmacySupplier;
    const item = { ...p, pharmacyId: supplier.pharmacyId, generic: med.generic, subPackaging: strip } as SupplierPurchaseItem;
    printSupplierVoucher(
      supplier,
      {
        date: p.purchaseDate,
        voucherNo: p.voucherNo,
        itemsCount: 1,
        totalBoxes: n(p.boxQty),
        totalAmount: n(p.totalAmount),
        paidAmount: n(p.paidAmount),
        dueAmount: n(p.dueAmount),
        items: [item],
      },
      null,
      pharmacy
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-16 text-dark">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {med.imageUrl && (
            <a href={med.imageUrl} target="_blank" rel="noreferrer" className="shrink-0 order-2">
              <img src={med.imageUrl} alt={med.name} className="h-12 w-12 rounded-2xl object-cover border border-slate-100 bg-white" />
            </a>
          )}
          <button
            type="button"
            onClick={() => navigate('/inventory')}
            className="h-10 w-10 shrink-0 rounded-2xl bg-white border border-slate-100 text-slate-500 hover:text-dark flex items-center justify-center shadow-xs cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 order-3">
            <h1 className="text-xl font-black tracking-tight truncate">{med.name}</h1>
            <p className="text-xs text-slate-500 truncate">
              {med.generic} · {med.category}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            to={`/inventory/edit/${med.id}`}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:border-primary hover:text-primary"
          >
            <Edit3 className="h-3.5 w-3.5" /> Edit
          </Link>
          <Link
            to="/inventory/stock-in"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-hover"
          >
            + Add another
          </Link>
        </div>
      </div>

      {justAdded && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2 text-xs font-semibold">
          <CheckCircle2 className="h-4 w-4" /> Medicine saved. Stock, SKU and the supplier due are recorded.
        </div>
      )}

      {/* Top stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'In stock', value: `${stock.toLocaleString()} ${unit}`, sub: `${stockBoxes} ${box} · ${stockStrips} ${strip} · ${stockLoose} loose`, tone: lowStock ? 'text-rose-600' : 'text-dark' },
          { label: `Buy / ${box}`, value: tk(buyBox), sub: `${tk(unitsPerBox ? buyBox / unitsPerBox : 0)} per ${unit}`, tone: 'text-dark' },
          { label: `Sell / ${box}`, value: tk(sellBox), sub: `${margin >= 0 ? 'Profit' : 'Loss'} ${tk(Math.abs(margin))} (${marginPct.toFixed(1)}%)`, tone: margin >= 0 ? 'text-emerald-700' : 'text-rose-600' },
          {
            label: 'Expiry',
            value: fmtDate(med.expiryDate),
            sub: daysToExpiry === null ? '' : daysToExpiry < 0 ? 'Expired' : `${daysToExpiry} days left`,
            tone: daysToExpiry !== null && daysToExpiry < 90 ? 'text-rose-600' : 'text-dark',
          },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-2xl border border-slate-100 p-4">
            <div className="text-[10.5px] font-semibold text-slate-400 uppercase tracking-wide">{s.label}</div>
            <div className={`text-lg font-black font-mono mt-1 ${s.tone}`}>{s.value}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">{s.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <Panel icon={Pill} title="Medicine information">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <Info label="Brand name" value={med.name} />
              <Info label="Generic" value={med.generic} />
              <Info label="Category" value={med.category} />
              <Info label="SKU / barcode" value={med.sku} mono />
              <Info label="Batch no." value={med.batchNo} mono />
              <Info
                label="Rack"
                value={
                  med.rackLocation ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-primary" />
                      {med.rackLocation}
                    </span>
                  ) : null
                }
              />
              <Info label="Low-stock alert" value={`${n(med.minThresholdPieces)} ${unit}`} />
              <Info
                label="Max discount at sale"
                value={
                  med.maxDiscountPercent === null || med.maxDiscountPercent === undefined
                    ? 'No limit'
                    : `${n(med.maxDiscountPercent)}% (lowest ${tk(sellUnit * (1 - n(med.maxDiscountPercent) / 100))} / ${unit})`
                }
              />
              <Info label="Supplier" value={med.supplier} />
              <Info label="Added on" value={fmtDate(med.createdAt)} />
            </div>
          </Panel>

          <Panel icon={Boxes} title="Packaging & prices">
            <p className="text-xs text-slate-500 mb-4">
              1 {box} = {perBox} {strip}
              {perStrip > 1 && ` · 1 ${strip} = ${perStrip} ${unit}`} → {unitsPerBox} {unit} per {box}
            </p>
            <div className="overflow-x-auto rounded-2xl border border-slate-100">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="text-left font-semibold px-4 py-2.5">Per</th>
                    <th className="text-right font-semibold px-4 py-2.5">Buying</th>
                    <th className="text-right font-semibold px-4 py-2.5">Selling</th>
                    <th className="text-right font-semibold px-4 py-2.5">Profit</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  {[
                    [unit, buyBox / unitsPerBox, sellUnit],
                    ...(perStrip > 1 ? [[strip, (buyBox / unitsPerBox) * perStrip, sellStrip]] : []),
                    [box, buyBox, sellBox],
                  ].map(([label, b, s]) => (
                    <tr key={String(label)} className="border-t border-slate-100">
                      <td className="px-4 py-2.5 font-sans font-semibold">{label}</td>
                      <td className="px-4 py-2.5 text-right">{tk(b)}</td>
                      <td className="px-4 py-2.5 text-right font-bold">{tk(s)}</td>
                      <td className={`px-4 py-2.5 text-right ${n(s) - n(b) >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{tk(n(s) - n(b))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex flex-wrap gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <Tag className="h-3.5 w-3.5 text-primary" /> Stock value (selling): <b className="font-mono">{tk(sellUnit * stock)}</b>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <CalendarClock className="h-3.5 w-3.5 text-primary" /> Stock value (cost): <b className="font-mono">{tk((buyBox / unitsPerBox) * stock)}</b>
              </span>
            </div>
          </Panel>

          <Panel
            icon={Truck}
            title="Purchase history"
            right={
              <Link to="/purchases" className="text-[11px] font-semibold text-primary hover:underline">
                All purchases →
              </Link>
            }
          >
            {purchases.length === 0 ? (
              <p className="text-xs text-slate-500">No purchase recorded for this medicine yet.</p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3 mb-4 text-xs">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-slate-500">Bought</div>
                    <div className="font-black font-mono">{tk(totals.bought)}</div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3">
                    <div className="text-slate-500">Paid</div>
                    <div className="font-black font-mono text-emerald-700">{tk(totals.paid)}</div>
                  </div>
                  <div className="rounded-xl bg-rose-50 p-3">
                    <div className="text-slate-500">Due</div>
                    <div className="font-black font-mono text-rose-600">{tk(totals.due)}</div>
                  </div>
                </div>
                <div className="overflow-x-auto rounded-2xl border border-slate-100">
                  <table className="w-full text-xs min-w-[640px]">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="text-left font-semibold px-4 py-2.5">Date / voucher</th>
                        <th className="text-left font-semibold px-4 py-2.5">Supplier</th>
                        <th className="text-left font-semibold px-4 py-2.5">Bought by</th>
                        <th className="text-right font-semibold px-4 py-2.5">Qty</th>
                        <th className="text-right font-semibold px-4 py-2.5">Total</th>
                        <th className="text-right font-semibold px-4 py-2.5">Due</th>
                        <th className="px-4 py-2.5" />
                      </tr>
                    </thead>
                    <tbody>
                      {purchases.map((p) => (
                        <tr key={p.id} className="border-t border-slate-100">
                          <td className="px-4 py-2.5">
                            <div className="font-semibold">{fmtDate(p.purchaseDate)}</div>
                            <div className="text-[10.5px] text-slate-400 font-mono">{p.voucherNo}</div>
                          </td>
                          <td className="px-4 py-2.5">
                            {p.supplierId ? (
                              <Link to={`/suppliers/${p.supplierId}`} className="font-semibold text-primary hover:underline">
                                {p.supplierName || 'Supplier'}
                              </Link>
                            ) : (
                              p.supplierName || '—'
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">{p.createdByName || '—'}</td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {n(p.boxQty)} {p.mainPackaging || box}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">{tk(p.totalAmount)}</td>
                          <td className={`px-4 py-2.5 text-right font-mono font-bold ${n(p.dueAmount) > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                            {tk(p.dueAmount)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => printPurchase(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:text-primary hover:border-primary cursor-pointer"
                            >
                              <Printer className="h-3 w-3" /> Print
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Panel>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-4">
          <Panel icon={Barcode} title="Barcode">
            {barcodeSvg ? (
              <>
                <div className="rounded-2xl border border-slate-100 p-3 flex justify-center [&>svg]:max-w-full [&>svg]:h-auto" dangerouslySetInnerHTML={{ __html: barcodeSvg }} />
                <div className="mt-4 space-y-2">
                  <div className="grid grid-cols-[72px_1fr] gap-2">
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={labelCount}
                      onChange={(e) => setLabelCount(Math.min(200, Math.max(1, Number(e.target.value) || 1)))}
                      className="w-full h-9 px-2.5 rounded-xl border border-slate-200 text-xs font-mono"
                      aria-label="Number of labels"
                      title="Number of labels"
                    />
                    <select
                      value={selectedPresetId}
                      onChange={(e) => {
                        const preset = LABEL_SIZES.find((s) => s.id === e.target.value);
                        if (preset) updateLabelCfg({ w: preset.w, h: preset.h, rotate: preset.rotate });
                      }}
                      aria-label="Label sticker size"
                      className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-mono text-slate-700"
                    >
                      {LABEL_SIZES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                      {selectedPresetId === 'custom' && <option value="custom">Custom ({labelCfg.w}×{labelCfg.h}mm)</option>}
                    </select>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-mono">
                    <label className="flex items-center gap-1 text-slate-500">
                      <span>W</span>
                      <input
                        type="number"
                        min={15}
                        max={120}
                        value={labelCfg.w}
                        onChange={(e) => updateLabelCfg({ w: Number(e.target.value) || labelCfg.w })}
                        className="w-12 h-7 px-1.5 rounded-lg border border-slate-200 text-slate-800"
                      />
                    </label>
                    <span className="text-slate-300">×</span>
                    <label className="flex items-center gap-1 text-slate-500">
                      <span>H</span>
                      <input
                        type="number"
                        min={15}
                        max={120}
                        value={labelCfg.h}
                        onChange={(e) => updateLabelCfg({ h: Number(e.target.value) || labelCfg.h })}
                        className="w-12 h-7 px-1.5 rounded-lg border border-slate-200 text-slate-800"
                      />
                    </label>
                    <span className="text-slate-400">mm</span>
                    <button
                      type="button"
                      onClick={() => updateLabelCfg({ rotate: !labelCfg.rotate })}
                      className={`ml-auto h-7 px-2 rounded-lg border text-[10.5px] font-sans font-semibold cursor-pointer ${
                        labelCfg.rotate
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {labelCfg.rotate ? '90° On' : '0°'}
                    </button>
                  </div>
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <button
                      type="button"
                      onClick={() => printBarcodeLabels(med, labelCount, labelCfg)}
                      className="h-10 rounded-xl bg-dark text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                    >
                      <Printer className="h-3.5 w-3.5" /> Print labels
                    </button>
                    <button
                      type="button"
                      onClick={() => printBarcodeLabels(med, 1, labelCfg, true)}
                      title="Print 1 sticker with a border frame to verify alignment"
                      className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                    >
                      Test
                    </button>
                  </div>
                </div>
                <p className="mt-2 text-[10.5px] text-slate-400">Stick these on the boxes — POS can scan them.</p>
              </>
            ) : (
              <p className="text-xs text-slate-500">No barcode yet. It is added automatically when the server restarts.</p>
            )}
          </Panel>

          <Panel icon={Utensils} title="How to take">
            {med.dosageRule || med.dosageNote ? (
              <div className="space-y-2">
                {med.dosageRule && <div className="text-lg font-black font-mono text-primary">{med.dosageRule}</div>}
                {med.dosageInstruction && <div className="text-xs text-slate-600">{med.dosageInstruction}</div>}
                {med.dosageNote && <div className="text-xs text-slate-600 rounded-xl bg-amber-50 border border-amber-100 p-3">{med.dosageNote}</div>}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Not set.{' '}
                <Link to={`/inventory/edit/${med.id}`} className="text-primary font-semibold hover:underline">
                  Add a rule
                </Link>
              </p>
            )}
          </Panel>

          <Panel
            icon={Paperclip}
            title="Photo & documents"
            right={
              <Link to={`/inventory/edit/${med.id}`} className="text-[11px] font-semibold text-primary hover:underline">
                Manage
              </Link>
            }
          >
            {med.imageUrl && (
              <a href={med.imageUrl} target="_blank" rel="noreferrer" className="block mb-3">
                <img src={med.imageUrl} alt={med.name} className="w-full max-h-48 object-contain rounded-2xl border border-slate-100 bg-slate-50" />
              </a>
            )}
            {(med.documents || []).length > 0 ? (
              <div className="space-y-1.5">
                {(med.documents || []).map((d, i) => (
                  <a
                    key={`${d.url}-${i}`}
                    href={d.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-100 hover:border-primary/40 group"
                  >
                    <FileText className="h-4 w-4 text-primary shrink-0" />
                    <span className="flex-1 min-w-0 text-xs font-semibold truncate group-hover:text-primary">{d.name}</span>
                    <span className="text-[10px] text-slate-400">{formatSize(d.size)}</span>
                  </a>
                ))}
              </div>
            ) : (
              !med.imageUrl && <p className="text-xs text-slate-500">No photo or documents yet.</p>
            )}
          </Panel>

          {lowStock && (
            <div className="rounded-2xl bg-rose-50 border border-rose-100 p-4 text-xs text-rose-700 flex gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Low stock — only {stock} {unit} left. <Link to="/inventory/stock-in" className="font-bold underline">Restock</Link>
            </div>
          )}
          <Link to="/purchases" className="flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-primary px-1">
            <Receipt className="h-3.5 w-3.5" /> See all purchase invoices
          </Link>
        </aside>
      </div>
    </div>
  );
};

export default MedicineDetailsPage;
