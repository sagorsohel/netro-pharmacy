import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, History, Loader2, PackagePlus, X } from 'lucide-react';
import { useGetMedicineByIdQuery, useRestockMedicineMutation, type Medicine } from '../../store/api/medicineApi';
import { useGetSuppliersQuery } from '../../store/api/supplierApi';
import { useAppSelector } from '../../store/hooks';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

type UnitType = 'box' | 'strip' | 'piece';

const localYmd = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const tk = (v: unknown) => `৳${n(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

const inputCls =
  'w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-[13px] text-dark placeholder:text-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-hidden';

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">{children}</span>
);

interface Props {
  medicine: Medicine | null;
  onClose: () => void;
  onDone?: (message: string) => void;
}

/** Add stock to an existing medicine: pick box / strip / piece, supplier and price — bill & due are automatic. */
export const RestockModal: React.FC<Props> = ({ medicine, onClose, onDone }) => {
  const { pharmacy } = useAppSelector((state) => state.auth);
  const pharmacyId = pharmacy?.id || 1001;
  const open = Boolean(medicine);

  const { data: suppliersRes } = useGetSuppliersQuery({ pharmacyId, isActive: true }, { skip: !open });
  const suppliers = suppliersRes?.data || [];
  const { data: detailRes } = useGetMedicineByIdQuery(medicine?.id || '', { skip: !open });
  const lastPurchase = detailRes?.data?.purchases?.[0];
  const [restock, { isLoading }] = useRestockMedicineMutation();

  const perStrip = Math.max(1, n(medicine?.quantityPerStrip || medicine?.piecePerPacket) || 1);
  const perBox = Math.max(1, n(medicine?.quantityPerBox || medicine?.packetPerCarton) || 1);
  const piecesPerBox = perStrip * perBox;
  const boxLabel = medicine?.mainPackaging || 'Box';
  const stripLabel = medicine?.subPackaging || 'Strip';
  const pieceLabel = medicine?.smallestUnit || 'Piece';
  const hasStrip = perStrip > 1;
  const oldBoxPrice = n(medicine?.purchasePricePerBox);

  const [unitType, setUnitType] = useState<UnitType>('box');
  const [qty, setQty] = useState('1');
  const [supplierId, setSupplierId] = useState('');
  const [unitPrice, setUnitPrice] = useState(''); // price per selected unit
  const [paid, setPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [purchaseDate, setPurchaseDate] = useState(localYmd());
  const [batchNo, setBatchNo] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const piecesPerUnit = unitType === 'box' ? piecesPerBox : unitType === 'strip' ? perStrip : 1;
  const unitLabel = unitType === 'box' ? boxLabel : unitType === 'strip' ? stripLabel : pieceLabel;
  const oldUnitPrice = (oldBoxPrice / piecesPerBox) * piecesPerUnit;

  // reset whenever a different medicine is opened
  useEffect(() => {
    if (!medicine) return;
    setUnitType('box');
    setQty('1');
    setSupplierId(medicine.supplierId || '');
    setUnitPrice(oldBoxPrice ? oldBoxPrice.toFixed(2) : '');
    setPaid('');
    setPaymentMethod('Cash');
    setPurchaseDate(localYmd());
    setBatchNo(medicine.batchNo || '');
    setExpiryDate(medicine.expiryDate ? String(medicine.expiryDate).slice(0, 10) : '');
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [medicine?.id]);

  // switching unit converts the price (e.g. ৳180/Box -> ৳18/Strip)
  const changeUnit = (next: UnitType) => {
    const nextPieces = next === 'box' ? piecesPerBox : next === 'strip' ? perStrip : 1;
    const current = parseFloat(unitPrice);
    if (Number.isFinite(current)) setUnitPrice(((current / piecesPerUnit) * nextPieces).toFixed(2));
    setUnitType(next);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !isLoading && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isLoading, onClose]);

  const qtyNum = Math.max(0, Math.floor(n(qty)));
  const priceNum = Math.max(0, n(unitPrice));
  const addedPieces = qtyNum * piecesPerUnit;
  const total = Number((qtyNum * priceNum).toFixed(2));
  const paidNum = Math.min(total, Math.max(0, n(paid)));
  const due = Math.max(0, Number((total - paidNum).toFixed(2)));
  const stockNow = n(medicine?.totalPieces);
  const priceChange = oldUnitPrice > 0 && unitPrice !== '' ? ((priceNum - oldUnitPrice) / oldUnitPrice) * 100 : 0;
  const selectedSupplier = suppliers.find((s) => s.id === supplierId);

  const units = useMemo(
    () =>
      [
        { id: 'box' as const, label: boxLabel, sub: `${piecesPerBox} ${pieceLabel}` },
        ...(hasStrip ? [{ id: 'strip' as const, label: stripLabel, sub: `${perStrip} ${pieceLabel}` }] : []),
        { id: 'piece' as const, label: pieceLabel, sub: 'single' },
      ],
    [boxLabel, stripLabel, pieceLabel, piecesPerBox, perStrip, hasStrip]
  );

  if (!medicine) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (qtyNum <= 0) return setError('Enter how many you bought.');
    if (!supplierId) return setError('Choose the supplier.');
    if (unitPrice === '' || priceNum < 0) return setError('Enter the buying price.');
    if (n(paid) > total + 0.001) return setError('Paid amount cannot be more than the total bill.');
    try {
      const res = await restock({
        id: medicine.id,
        data: {
          unitType,
          quantity: qtyNum,
          supplierId,
          purchasePricePerBox: Number(((priceNum / piecesPerUnit) * piecesPerBox).toFixed(4)),
          totalAmount: total,
          paidAmount: paidNum,
          paymentMethod,
          purchaseDate,
          batchNo: batchNo.trim() || undefined,
          expiryDate: expiryDate || undefined,
        },
      }).unwrap();
      onDone?.(res.message);
      onClose();
    } catch (err: any) {
      setError(err?.data?.message || 'Could not add stock.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={() => !isLoading && onClose()} />
      <form
        onSubmit={submit}
        className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-slate-100 text-dark"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-3 min-w-0">
            <span className="h-10 w-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <PackagePlus className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-black truncate">Add stock — {medicine.name}</h2>
              <p className="text-[11px] text-slate-500 truncate">
                {medicine.generic} · now {stockNow.toLocaleString()} {pieceLabel} in stock
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-dark hover:bg-slate-100 cursor-pointer" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 text-xs font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {/* Unit + quantity */}
          <div>
            <Label>Buying in</Label>
            <div className={`grid gap-2 ${units.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {units.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => changeUnit(u.id)}
                  className={`py-2.5 rounded-xl border text-left px-3 cursor-pointer transition ${
                    unitType === u.id ? 'bg-primary text-white border-primary shadow-sm shadow-primary/20' : 'bg-white border-slate-200 hover:border-primary/50'
                  }`}
                >
                  <span className="block text-xs font-bold">{u.label}</span>
                  <span className={`block text-[10.5px] ${unitType === u.id ? 'text-white/80' : 'text-slate-400'}`}>{u.sub}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <Label>Quantity ({unitLabel})</Label>
              <input type="number" min={1} step={1} className={`${inputCls} font-mono`} value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
              <span className="block text-[10.5px] text-slate-400 mt-1">
                = {addedPieces.toLocaleString()} {pieceLabel} → stock becomes{' '}
                <b className="text-dark">{(stockNow + addedPieces).toLocaleString()}</b>
              </span>
            </label>
            <div>
              <Label>Supplier *</Label>
              <Select value={supplierId || undefined} onValueChange={setSupplierId}>
                <SelectTrigger className="h-10 text-[13px] font-medium">
                  <SelectValue placeholder={suppliers.length ? 'Choose supplier…' : 'No suppliers yet'} />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.companyName}
                      {n(s.totalDue) > 0 ? ` (due ${tk(s.totalDue)})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Price */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Previous buying price</Label>
              <div className="text-lg font-black font-mono">
                {oldBoxPrice > 0 ? tk(oldUnitPrice) : '—'}
                <span className="text-[11px] font-semibold text-slate-500"> / {unitLabel}</span>
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5 flex items-center gap-1">
                <History className="h-3 w-3" />
                {lastPurchase
                  ? `Last bought ${fmtDate(lastPurchase.purchaseDate)} from ${lastPurchase.supplierName || 'supplier'} @ ${tk(lastPurchase.purchasePricePerBox)}/${boxLabel}${lastPurchase.createdByName ? ` by ${lastPurchase.createdByName}` : ''}`
                  : oldBoxPrice > 0
                    ? `${tk(oldBoxPrice)} per ${boxLabel}`
                    : 'No earlier purchase price'}
              </div>
            </div>
            <label className="block">
              <Label>New buying price per {unitLabel} (৳)</Label>
              <input
                type="number"
                min={0}
                step="0.01"
                className={`${inputCls} font-mono`}
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                placeholder="0.00"
              />
              {unitPrice !== '' && oldUnitPrice > 0 && Math.abs(priceChange) >= 0.05 && (
                <span className={`block text-[10.5px] font-semibold mt-1 ${priceChange > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {priceChange > 0 ? '▲' : '▼'} {Math.abs(priceChange).toFixed(1)}% vs previous
                </span>
              )}
            </label>
          </div>

          {/* Payment */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label>Total bill</Label>
              <div className="h-10 px-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center font-mono font-bold">{tk(total)}</div>
              <span className="block text-[10.5px] text-slate-400 mt-1">
                {qtyNum} × {tk(priceNum)}
              </span>
            </div>
            <label className="block">
              <Label>Paid now (৳)</Label>
              <input type="number" min={0} step="0.01" className={`${inputCls} font-mono`} value={paid} onChange={(e) => setPaid(e.target.value)} placeholder="0.00" />
              <span className="flex gap-3 text-[10.5px] mt-1">
                <button type="button" className="text-primary font-semibold cursor-pointer" onClick={() => setPaid(total.toFixed(2))}>
                  Paid in full
                </button>
                <button type="button" className="text-slate-500 font-semibold cursor-pointer" onClick={() => setPaid('0')}>
                  Nothing paid
                </button>
              </span>
            </label>
            <div>
              <Label>Payment method</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger className="h-10 text-[13px] font-medium">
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
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <Label>Purchase date</Label>
              <input type="date" className={inputCls} value={purchaseDate} max={localYmd()} onChange={(e) => setPurchaseDate(e.target.value)} />
            </label>
            <label className="block">
              <Label>Batch no. (new lot)</Label>
              <input className={`${inputCls} font-mono`} value={batchNo} onChange={(e) => setBatchNo(e.target.value)} />
            </label>
            <label className="block">
              <Label>Expiry date</Label>
              <input type="date" className={inputCls} value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white border-t border-slate-100 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs">
            <span className="text-slate-500">Due to {selectedSupplier?.companyName || 'supplier'} (বাকি): </span>
            <b className={`font-mono text-base ${due > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{tk(due)}</b>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 h-10 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackagePlus className="h-4 w-4" />}
              Add {qtyNum || ''} {unitLabel}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default RestockModal;
