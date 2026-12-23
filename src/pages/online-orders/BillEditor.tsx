import React, { useEffect, useRef, useState } from 'react';
import { Ban, CheckCircle2, Loader2, PackageX, PenLine, Plus, Search, Trash2, Undo2 } from 'lucide-react';
import {
  useSearchOrderMedicinesQuery,
  type BillLinePayload,
  type LineSchedule,
  type OnlineOrderItem,
  type OrderMedicineHit,
  type RequestedItem,
} from '../../store/api/onlineOrderApi';
import { memberDiscountPreview, type MembershipRule } from '../../store/api/membershipApi';
import { ScheduleEditor } from './ScheduleEditor';

/**
 * Bill of a prescription order (web panel).
 * Stock medicines come from the search; the server prices them again from the inventory on save.
 * Medicines not in stock get a hand-written price ("custom"); missing ones are marked unavailable.
 */

export type LineType = 'stock' | 'custom' | 'unavailable';
export interface BillLine {
  key: string;
  type: LineType;
  /** type before it was marked unavailable, so it can be undone */
  prevType?: LineType;
  medicineId: string | null;
  name: string;
  generic?: string | null;
  unitType: 'piece' | 'strip';
  quantity: number;
  perStrip: number;
  piecePrice: number;
  stripPrice: number;
  /** buying cost from stock lookup (per piece & per strip) */
  pieceCost: number;
  stripCost: number;
  /** pieces in stock (null = unknown, e.g. a saved line) */
  available: number | null;
  unitLabel: string;
  unitPrice: string;
  costPrice: string;
  note: string;
  /** highest member discount % of this medicine (null = no limit) */
  maxPercent: number | null;
  /** when to take it (null = not written) */
  schedule: LineSchedule | null;
}

let seq = 0;
const newKey = () => `l${Date.now()}_${++seq}`;
const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
export const tk = (n: number | string) => `৳${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const UNIT_BN: Record<string, string> = { piece: 'পিস', strip: 'পাতা', box: 'বক্স' };

const blank = (patch: Partial<BillLine>): BillLine => ({
  key: newKey(),
  type: 'custom',
  medicineId: null,
  name: '',
  unitType: 'piece',
  quantity: 1,
  perStrip: 1,
  piecePrice: 0,
  stripPrice: 0,
  pieceCost: 0,
  stripCost: 0,
  available: null,
  unitLabel: 'Piece',
  unitPrice: '',
  costPrice: '',
  note: '',
  maxPercent: null,
  schedule: null,
  ...patch,
});

/** order.items -> editor lines */
export const linesFromItems = (items: OnlineOrderItem[] = []): BillLine[] =>
  items.map((i) => {
    const type: LineType = i.lineType === 'custom' ? 'custom' : i.lineType === 'unavailable' ? 'unavailable' : 'stock';
    const per = Math.max(1, num(i.piecePerPacket) || 1);
    const piecePrice = i.unitType === 'strip' ? num(i.unitPrice) / per : num(i.unitPrice);
    return blank({
      type,
      medicineId: i.medicineId || null,
      name: i.name,
      generic: i.generic || null,
      unitType: i.unitType === 'strip' ? 'strip' : 'piece',
      quantity: Math.max(1, num(i.quantity) || 1),
      perStrip: per,
      piecePrice,
      stripPrice: i.unitType === 'strip' ? num(i.unitPrice) : piecePrice * per,
      pieceCost: i.unitType === 'strip' ? num(i.costPrice) / per : num(i.costPrice),
      stripCost: i.unitType === 'strip' ? num(i.costPrice) : num(i.costPrice) * per,
      unitLabel: i.unitLabel || 'Piece',
      unitPrice: type === 'custom' ? String(i.unitPrice ?? '') : '',
      costPrice: i.costPrice !== undefined && i.costPrice !== null && num(i.costPrice) > 0 ? String(i.costPrice) : '',
      note: i.note || '',
      maxPercent: i.maxDiscountPercent === null || i.maxDiscountPercent === undefined ? null : num(i.maxDiscountPercent),
      schedule: i.schedule || null,
    });
  });

export const linePrice = (l: BillLine) => (l.type === 'stock' ? (l.unitType === 'strip' ? l.stripPrice : l.piecePrice) : l.type === 'custom' ? num(l.unitPrice) : 0);
export const lineCost = (l: BillLine) =>
  l.type === 'unavailable'
    ? 0
    : l.costPrice !== ''
      ? num(l.costPrice)
      : l.type === 'stock'
        ? l.unitType === 'strip'
          ? l.stripCost
          : l.pieceCost
        : 0;
export const lineTotal = (l: BillLine) => (l.type === 'unavailable' ? 0 : linePrice(l) * num(l.quantity));
export const lineCostTotal = (l: BillLine) => (l.type === 'unavailable' ? 0 : lineCost(l) * num(l.quantity));
export const billedCount = (lines: BillLine[]) => lines.filter((l) => lineTotal(l) > 0).length;

/** editor lines -> PUT /online-orders/:id/items body */
export const linesToPayload = (lines: BillLine[]): BillLinePayload[] =>
  lines.map((l) =>
    l.type === 'stock'
      ? {
          medicineId: String(l.medicineId),
          unitType: l.unitType,
          quantity: num(l.quantity),
          ...(l.costPrice === '' ? {} : { costPrice: num(l.costPrice) }),
          ...(l.schedule?.times.length ? { schedule: l.schedule } : {}),
        }
      : l.type === 'custom'
        ? {
            custom: true as const,
            name: l.name.trim(),
            quantity: num(l.quantity),
            unitLabel: l.unitLabel.trim() || 'Piece',
            unitPrice: num(l.unitPrice),
            ...(l.costPrice === '' ? {} : { costPrice: num(l.costPrice) }),
            ...(l.schedule?.times.length ? { schedule: l.schedule } : {}),
          }
        : { unavailable: true as const, name: l.name.trim(), quantity: num(l.quantity) || null, ...(l.note.trim() ? { note: l.note.trim() } : {}) },
  );

/** member discount on the bill being written (the server works it out again on save) */
export const memberDiscountOf = (lines: BillLine[], rule?: MembershipRule | null) =>
  rule
    ? memberDiscountPreview(
        lines.filter((l) => lineTotal(l) > 0).map((l) => ({ gross: Number(lineTotal(l).toFixed(2)), maxPercent: l.maxPercent, cost: lineCostTotal(l) })),
        rule
      )
    : 0;

/** problems that stop saving (empty when fine) */
export const lineProblems = (lines: BillLine[]) => {
  const out: string[] = [];
  lines.forEach((l, i) => {
    if (l.type !== 'unavailable' && l.schedule && !l.schedule.times.length) out.push(`${l.name || `Line ${i + 1}`}: choose when to take it, or remove the medicine time`);
    if (l.name.trim().length < 2) out.push(`Line ${i + 1}: write the medicine name`);
    if (l.type === 'custom' && !(num(l.unitPrice) > 0)) out.push(`${l.name || `Line ${i + 1}`}: write a price`);
    if (l.type === 'stock' && l.available !== null && num(l.quantity) * (l.unitType === 'strip' ? l.perStrip : 1) > l.available) {
      out.push(`${l.name}: only ${l.available} pcs in stock`);
    }
  });
  return out;
};

const input =
  'h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:bg-slate-50 disabled:text-slate-400';

export const BillEditor: React.FC<{
  lines: BillLine[];
  onChange: (lines: BillLine[]) => void;
  requested?: RequestedItem[];
  deliveryCharge?: number | string;
  /** the customer is a member: these rules give the discount */
  memberRule?: MembershipRule | null;
  disabled?: boolean;
}> = ({ lines, onChange, requested = [], deliveryCharge = 0, memberRule, disabled }) => {
  const [query, setQueryRaw] = useState('');
  // the customer's line that started this search: its quantity / unit fill the new bill line
  const [hint, setHint] = useState<RequestedItem | null>(null);
  const setQuery = (q: string) => {
    setQueryRaw(q);
    if (!q) setHint(null);
  };
  const searchRef = useRef<HTMLInputElement>(null);
  const set = (key: string, patch: Partial<BillLine>) => onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const remove = (key: string) => onChange(lines.filter((l) => l.key !== key));
  const add = (patch: Partial<BillLine>) => {
    const fill: Partial<BillLine> = {};
    const q = Math.floor(num(hint?.quantity));
    if (hint && q > 0) {
      if (patch.type === 'stock') {
        // a box size is not known here, so boxes are left for staff to set
        if (hint.unit !== 'box') {
          fill.unitType = hint.unit === 'strip' && (patch.perStrip || 1) > 1 ? 'strip' : 'piece';
          fill.quantity = q;
        }
      } else {
        fill.quantity = q;
        fill.unitLabel = hint.unit === 'strip' ? 'Strip' : hint.unit === 'box' ? 'Box' : 'Piece';
      }
    }
    onChange([...lines, blank({ ...patch, ...fill })]);
    setQuery('');
  };
  const subtotal = lines.reduce((a, l) => a + lineTotal(l), 0);
  const totalCost = lines.reduce((a, l) => a + lineCostTotal(l), 0);
  const memberDiscount = memberDiscountOf(lines, memberRule);
  const estProfit = subtotal - memberDiscount - totalCost;
  const billed = new Set(lines.map((l) => l.name.trim().toLowerCase()));
  const lookFor = (r: RequestedItem) => {
    setQueryRaw(r.name);
    setHint(r);
    searchRef.current?.focus();
  };

  return (
    <div className="space-y-3">
      {requested.length > 0 && (
        <div className="p-3 rounded-2xl bg-sky-50/70 border border-sky-100">
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-sky-700 mb-1.5">Customer asked for — click to search</div>
          <div className="flex flex-wrap gap-1.5">
            {requested.map((r, i) => {
              const done = billed.has(String(r.name).trim().toLowerCase());
              return (
                <button
                  key={i}
                  type="button"
                  disabled={disabled}
                  onClick={() => lookFor(r)}
                  className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:cursor-default ${
                    done ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-white border-sky-200 text-sky-800 hover:bg-sky-100'
                  }`}
                >
                  {done ? <CheckCircle2 className="h-3 w-3" /> : <Search className="h-3 w-3" />}
                  {r.name}
                  {r.quantity ? <span className="text-slate-500 font-normal">· {r.quantity} {UNIT_BN[r.unit || 'piece'] || r.unit}</span> : null}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!disabled && (
        <div className="space-y-2.5">
          <MedicineSearch inputRef={searchRef} query={query} setQuery={(q) => { setQuery(q); setHint(null); }} onAdd={add} />
          <QuickAddMedicine onAdd={(line) => onChange([...lines, blank(line)])} />
        </div>
      )}

      {lines.length === 0 ? (
        <div className="p-6 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
          No medicines added yet. Search stock or add manually above.
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-100 divide-y divide-slate-100">
          {lines.map((l) => (
            <div key={l.key} className={`p-3 space-y-2 ${l.type === 'unavailable' ? 'bg-slate-50/70' : ''}`}>
              <div className="flex items-center gap-2">
                <span
                  className={`shrink-0 px-1.5 py-0.5 rounded-md text-[9.5px] font-black uppercase tracking-wide ${
                    l.type === 'custom' ? 'bg-amber-100 text-amber-800' : l.type === 'unavailable' ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {l.type === 'custom' ? 'Own price' : l.type === 'unavailable' ? 'Not found' : 'Stock'}
                </span>
                {l.type === 'stock' ? (
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold truncate">{l.name}</div>
                    {l.generic && <div className="text-[10.5px] text-slate-400 truncate">{l.generic}</div>}
                  </div>
                ) : (
                  <input
                    value={l.name}
                    disabled={disabled}
                    onChange={(e) => set(l.key, { name: e.target.value.slice(0, 200) })}
                    placeholder="Medicine name"
                    aria-label="Medicine name"
                    className={`${input} flex-1 min-w-0 ${l.type === 'unavailable' ? 'line-through text-slate-500' : ''}`}
                  />
                )}
                {!disabled && (
                  <>
                    <button
                      type="button"
                      title={l.type === 'unavailable' ? 'Undo — put it back on the bill' : 'Mark as not found (customer sees it struck out)'}
                      onClick={() =>
                        l.type === 'unavailable'
                          ? set(l.key, { type: l.prevType || 'custom', prevType: undefined })
                          : set(l.key, { type: 'unavailable', prevType: l.type })
                      }
                      className="h-8 w-8 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 flex items-center justify-center cursor-pointer"
                    >
                      {l.type === 'unavailable' ? <Undo2 className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      title="Remove line"
                      aria-label={`Remove ${l.name}`}
                      onClick={() => remove(l.key)}
                      className="h-8 w-8 rounded-lg text-rose-400 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>

              {l.type === 'unavailable' ? (
                <input
                  value={l.note}
                  disabled={disabled}
                  onChange={(e) => set(l.key, { note: e.target.value.slice(0, 200) })}
                  placeholder="Reason (optional) — the customer sees it"
                  className={`${input} w-full`}
                />
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1 text-[10.5px] text-slate-500">
                    Qty
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={l.quantity}
                      disabled={disabled}
                      onChange={(e) => set(l.key, { quantity: Math.max(1, Math.min(10000, Math.floor(num(e.target.value)) || 1)) })}
                      className={`${input} w-20 font-mono`}
                    />
                  </label>
                  {l.type === 'stock' ? (
                    <>
                      {l.perStrip > 1 ? (
                        <div className="inline-flex rounded-xl border border-slate-200 p-0.5">
                          {(['piece', 'strip'] as const).map((u) => (
                            <button
                              key={u}
                              type="button"
                              disabled={disabled}
                              onClick={() =>
                                set(l.key, {
                                  unitType: u,
                                  costPrice: (u === 'strip' ? l.stripCost : l.pieceCost) > 0 ? String(Number((u === 'strip' ? l.stripCost : l.pieceCost).toFixed(2))) : '',
                                })
                              }
                              className={`px-2.5 h-7 rounded-lg text-[11px] font-bold cursor-pointer ${l.unitType === u ? 'bg-emerald-600 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
                            >
                              {u === 'strip' ? `Strip (${l.perStrip})` : 'Piece'}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500">Piece</span>
                      )}
                      <label className="flex items-center gap-1 text-[10.5px] text-slate-500" title="Purchase / buying price per unit — customer never sees this">
                        Buy ৳
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={l.costPrice}
                          disabled={disabled}
                          onChange={(e) => set(l.key, { costPrice: e.target.value })}
                          placeholder={lineCost(l) > 0 ? lineCost(l).toFixed(2) : 'cost'}
                          className={`${input} w-20 font-mono`}
                        />
                      </label>
                    </>
                  ) : (
                    <>
                      <input
                        value={l.unitLabel}
                        disabled={disabled}
                        onChange={(e) => set(l.key, { unitLabel: e.target.value.slice(0, 30) })}
                        placeholder="Unit"
                        aria-label="Unit"
                        className={`${input} w-24`}
                      />
                      <label className="flex items-center gap-1 text-[10.5px] text-slate-500">
                        Price / {l.unitLabel.trim().toLowerCase() === 'piece' || !l.unitLabel.trim() ? 'pc' : l.unitLabel.trim().toLowerCase()} ৳
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={l.unitPrice}
                          disabled={disabled}
                          onChange={(e) => set(l.key, { unitPrice: e.target.value })}
                          className={`${input} w-24 font-mono ${!(num(l.unitPrice) > 0) ? 'border-rose-300' : ''}`}
                        />
                      </label>
                      <label className="flex items-center gap-1 text-[10.5px] text-slate-500" title="Purchase / buying price per unit — for profit & loss reports. Customer never sees it.">
                        Buy ৳
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={l.costPrice}
                          disabled={disabled}
                          onChange={(e) => set(l.key, { costPrice: e.target.value })}
                          placeholder="0.00"
                          className={`${input} w-24 font-mono`}
                        />
                      </label>
                    </>
                  )}
                  <span className="ml-auto text-right">
                    <span className="block text-[10.5px] text-slate-400 font-mono">
                      {tk(linePrice(l))} × {l.quantity}
                    </span>
                    <span className="block text-sm font-black font-mono">{tk(lineTotal(l))}</span>
                    {lineCost(l) > 0 && (
                      <span className={`block text-[10px] font-mono font-bold ${lineTotal(l) - lineCostTotal(l) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {lineTotal(l) - lineCostTotal(l) >= 0 ? 'Profit ' : 'Loss '}
                        {tk(Math.abs(lineTotal(l) - lineCostTotal(l)))}
                      </span>
                    )}
                  </span>
                </div>
              )}
              {l.type !== 'unavailable' && <ScheduleEditor value={l.schedule} disabled={disabled} onChange={(schedule) => set(l.key, { schedule })} />}
              {l.type === 'stock' && l.available !== null && (
                <div
                  className={`text-[10.5px] ${
                    num(l.quantity) * (l.unitType === 'strip' ? l.perStrip : 1) > l.available ? 'text-rose-600 font-bold' : 'text-slate-400'
                  }`}
                >
                  {l.available} pcs in stock
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs space-y-1">
        <div className="flex justify-between text-slate-500">
          <span>Medicines ({billedCount(lines)} on the bill)</span>
          <span className="font-mono">{tk(subtotal)}</span>
        </div>
        {memberDiscount > 0 && (
          <div className="flex justify-between text-amber-700 font-semibold">
            <span>Member discount</span>
            <span className="font-mono">−{tk(memberDiscount)}</span>
          </div>
        )}
        {memberRule && memberRule.discountPercent > 0 && subtotal > 0 && subtotal < memberRule.minOrderAmount && (
          <div className="text-[10.5px] text-amber-700">Member discount starts at {tk(memberRule.minOrderAmount)}.</div>
        )}
        {num(deliveryCharge) > 0 && (
          <div className="flex justify-between text-slate-500">
            <span>Delivery charge</span>
            <span className="font-mono">{tk(deliveryCharge)}</span>
          </div>
        )}
        <div className="flex justify-between items-center pt-1 border-t border-slate-200">
          <span className="font-bold">Customer pays</span>
          <span className="font-mono font-black text-base text-emerald-700">{tk(subtotal - memberDiscount + num(deliveryCharge))}</span>
        </div>
        {subtotal > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 mt-1 border-t border-dashed border-slate-200 text-[11px]">
            <span className="text-slate-500">
              Purchase cost: <b className="font-mono text-slate-700">{tk(totalCost)}</b> <span className="text-slate-400">(hidden from customer)</span>
            </span>
            <span className={`font-mono font-black ${estProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
              {estProfit >= 0 ? 'Est. Profit: ' : 'Est. Loss: '}
              {tk(Math.abs(estProfit))}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

/** search the inventory; Enter adds the first hit, buttons add "own price" / "not found" lines */
const MedicineSearch: React.FC<{
  inputRef: React.RefObject<HTMLInputElement | null>;
  query: string;
  setQuery: (q: string) => void;
  onAdd: (patch: Partial<BillLine>) => void;
}> = ({ inputRef, query, setQuery, onAdd }) => {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setQ(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    if (query) setOpen(true);
    setActive(0);
  }, [query]);
  const { data: hits = [], isFetching } = useSearchOrderMedicinesQuery(q, { skip: q.length < 2 });
  const shown = q.length >= 2 ? hits : [];

  const pick = (m: OrderMedicineHit) =>
    onAdd({
      type: 'stock',
      medicineId: m.id,
      name: m.name,
      generic: m.generic || null,
      perStrip: Math.max(1, m.perStrip || 1),
      piecePrice: m.piecePrice,
      stripPrice: m.stripPrice,
      pieceCost: m.pieceCost || 0,
      stripCost: m.stripCost || (m.pieceCost || 0) * Math.max(1, m.perStrip || 1),
      costPrice: m.pieceCost && m.pieceCost > 0 ? String(Number(m.pieceCost.toFixed(2))) : '',
      available: m.available,
      maxPercent: m.maxDiscountPercent ?? null,
      unitType: 'piece',
    });
  const name = query.trim();

  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, Math.max(0, shown.length - 1)));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === 'Enter' && shown[active]) {
              e.preventDefault();
              pick(shown[active]);
            } else if (e.key === 'Escape') setOpen(false);
          }}
          placeholder="Search medicine to add (name or generic)…"
          aria-label="Search medicine"
          role="combobox"
          aria-expanded={open && name.length >= 2}
          className="w-full h-10 pl-9 pr-9 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
        />
        {isFetching && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-slate-400 pointer-events-none" />}
      </div>
      {open && name.length >= 2 && (
        <div className="absolute z-30 left-0 right-0 mt-1 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden" role="listbox">
          <div className="max-h-72 overflow-y-auto">
            {shown.map((m, i) => (
              <button
                key={m.id}
                type="button"
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(m)}
                className={`w-full text-left px-3 py-2 flex items-center justify-between gap-3 cursor-pointer ${i === active ? 'bg-emerald-50' : ''}`}
              >
                <span className="min-w-0">
                  <span className="block text-xs font-bold truncate">{m.name}</span>
                  <span className="block text-[10.5px] text-slate-400 truncate">{[m.generic, m.category].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[11px] font-mono font-bold">
                    {tk(m.piecePrice)}/pc{m.perStrip > 1 ? ` · ${tk(m.stripPrice)}/strip` : ''}
                  </span>
                  <span className={`block text-[10px] ${m.lowStock ? 'text-amber-600 font-bold' : 'text-slate-400'}`}>{m.available} pcs in stock</span>
                </span>
              </button>
            ))}
            {!isFetching && shown.length === 0 && <div className="px-3 py-2.5 text-[11px] text-slate-400">Not in stock (or expired).</div>}
          </div>
          <div className="border-t border-slate-100 p-2 flex flex-wrap gap-1.5 bg-slate-50/70">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onAdd({ type: 'custom', name })}
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-bold hover:bg-amber-200 cursor-pointer"
            >
              <PenLine className="h-3.5 w-3.5" /> Add “{name}” with my own price
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onAdd({ type: 'unavailable', prevType: 'custom', name })}
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-slate-200 text-slate-700 text-[11px] font-bold hover:bg-slate-300 cursor-pointer"
            >
              <PackageX className="h-3.5 w-3.5" /> Mark “{name}” not found
            </button>
          </div>
        </div>
      )}
      {!query && (
        <p className="mt-1 text-[10.5px] text-slate-400 flex items-center gap-1">
          <Plus className="h-3 w-3" /> Not in stock? Add it directly below with per-piece price &amp; quantity.
        </p>
      )}
    </div>
  );
};

/** direct inline add for reading a prescription: medicine name + qty + unit + per-piece price */
const QuickAddMedicine: React.FC<{ onAdd: (patch: Partial<BillLine>) => void }> = ({ onAdd }) => {
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [unitLabel, setUnitLabel] = useState<'Piece' | 'Strip' | 'Box'>('Piece');
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);

  const qNum = Math.max(1, Math.min(10000, Math.floor(num(qty)) || 0));
  const pNum = num(price);
  const cNum = cost.trim() === '' ? 0 : Math.max(0, num(cost));
  const preview = qNum > 0 && pNum > 0 ? qNum * pNum : 0;
  const previewProfit = preview > 0 && cost.trim() !== '' ? (pNum - cNum) * qNum : null;
  const unitShort = unitLabel === 'Strip' ? 'strip' : unitLabel === 'Box' ? 'box' : 'pc';

  const submit = () => {
    const clean = name.trim();
    if (clean.length < 2) {
      setErr('Write the medicine name.');
      nameRef.current?.focus();
      return;
    }
    if (!(qNum >= 1)) {
      setErr('Quantity must be at least 1.');
      return;
    }
    if (!(pNum > 0)) {
      setErr(`Write the price per ${unitShort}.`);
      priceRef.current?.focus();
      return;
    }
    setErr(null);
    onAdd({
      type: 'custom',
      name: clean.slice(0, 200),
      quantity: qNum,
      unitLabel,
      unitPrice: String(Number(pNum.toFixed(2))),
      costPrice: cost.trim() === '' ? '' : String(Number(cNum.toFixed(2))),
    });
    setName('');
    setQty('1');
    setPrice('');
    setCost('');
    nameRef.current?.focus();
  };

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="p-3 rounded-2xl bg-amber-50/50 border border-amber-200/70 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10.5px] font-bold uppercase tracking-wide text-amber-800 flex items-center gap-1">
          <PenLine className="h-3.5 w-3.5" /> Add medicine from prescription (sell &amp; purchase price)
        </span>
        {preview > 0 && (
          <span className="text-[11px] font-mono font-bold text-slate-700 flex items-center gap-2">
            <span className="text-emerald-700">= {tk(preview)}</span>
            {previewProfit !== null && (
              <span className={previewProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
                ({previewProfit >= 0 ? 'Profit' : 'Loss'} {tk(Math.abs(previewProfit))})
              </span>
            )}
          </span>
        )}
      </div>
      <div className="grid grid-cols-12 gap-2 items-end">
        <label className="col-span-12 sm:col-span-4 block">
          <span className="block text-[10px] font-semibold text-slate-500 mb-0.5">Medicine name</span>
          <input
            ref={nameRef}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (err) setErr(null);
            }}
            onKeyDown={onEnter}
            placeholder="e.g. Seclo 20"
            className={`${input} w-full`}
          />
        </label>
        <label className="col-span-3 sm:col-span-2 block">
          <span className="block text-[10px] font-semibold text-slate-500 mb-0.5">Qty</span>
          <input
            type="number"
            min={1}
            max={10000}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            onKeyDown={onEnter}
            className={`${input} w-full font-mono`}
          />
        </label>
        <label className="col-span-3 sm:col-span-2 block">
          <span className="block text-[10px] font-semibold text-slate-500 mb-0.5">Unit</span>
          <select
            value={unitLabel}
            onChange={(e) => setUnitLabel(e.target.value as 'Piece' | 'Strip' | 'Box')}
            className={`${input} w-full`}
          >
            <option value="Piece">Piece</option>
            <option value="Strip">Strip</option>
            <option value="Box">Box</option>
          </select>
        </label>
        <label className="col-span-3 sm:col-span-2 block">
          <span className="block text-[10px] font-semibold text-slate-500 mb-0.5">Sell / {unitShort} (৳)</span>
          <input
            ref={priceRef}
            type="number"
            min={0}
            step="0.01"
            value={price}
            onChange={(e) => {
              setPrice(e.target.value);
              if (err) setErr(null);
            }}
            onKeyDown={onEnter}
            placeholder="0.00"
            className={`${input} w-full font-mono`}
          />
        </label>
        <label className="col-span-3 sm:col-span-2 block" title="Buying / purchase price per unit — customer never sees this">
          <span className="block text-[10px] font-semibold text-slate-500 mb-0.5">Buy / {unitShort} (৳)</span>
          <input
            type="number"
            min={0}
            step="0.01"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            onKeyDown={onEnter}
            placeholder="optional"
            className={`${input} w-full font-mono`}
          />
        </label>
        <div className="col-span-12 flex items-center justify-between gap-2 pt-0.5">
          <span className={`text-[10.5px] ${err ? 'text-rose-600 font-semibold' : 'text-slate-400'}`}>
            {err || 'Buy price is private (for profit/loss report). Press Enter or click Add.'}
          </span>
          <button
            type="button"
            onClick={submit}
            className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="h-3.5 w-3.5" /> Add medicine
          </button>
        </div>
      </div>
    </div>
  );
};
