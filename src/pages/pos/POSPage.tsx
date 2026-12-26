import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  UserPlus,
  Search,
  Plus,
  Minus,
  RotateCcw,
  Trash2,
  Receipt,
  CheckCircle2,
  Crown,
  Pill,
  Printer,
  X,
  Phone,
  AlertCircle,
  Maximize2,
  Minimize2,
  StickyNote,
  Banknote,
  ArrowRightLeft,
} from 'lucide-react';
import { skipToken } from '@reduxjs/toolkit/query';
import { useGetMedicinesQuery, useLazyGetMedicineBySkuQuery, type Medicine } from '../../store/api/medicineApi';
import { isValidEan13 } from '../../lib/ean13';
import { useCreatePharmacyInvoiceMutation } from '../../store/api/invoiceApi';
import {
  useGetPharmacyCustomersQuery,
  useCreatePharmacyCustomerMutation,
  type PharmacyCustomer,
} from '../../store/api/customerApi';
import { useQuoteMembershipQuery, type QuoteRequest } from '../../store/api/membershipApi';
import { MemberBillPanel } from './MemberBillPanel';
import { useAppSelector } from '../../store/hooks';
import { printPharmacySlip, printTestReceipt, getReceiptPaper, setReceiptPaper, type ReceiptPaper } from '../../utils/printPharmacySlip';
import { useGetSellersQuery, roleLabel } from '../../store/api/sellerApi';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';

export interface CartMedicineItem {
  medicineId: string;
  name: string;
  generic: string;
  category: string;
  batchNo: string;
  expiryDate: string;
  piecePerPacket: number;
  availablePieces: number;
  unitType: 'piece' | 'strip';
  unitPrice: number; // piece price or strip price depending on unitType
  quantity: number; // quantity in chosen unitType
  discountType: 'amount' | 'percent';
  discountVal: number;
  discountAmount: number;
  finalAmount: number;
  /** highest discount % allowed for this medicine (from Add Medicine); null = no limit */
  maxDiscountPercent: number | null;
}

const toMaxPct = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Phone digits for comparing numbers: "+880 1712-345678" -> "01712345678" */
const phoneDigits = (v: string) => {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('880') && d.length === 13) d = d.slice(2);
  else if (d.length === 10 && d.startsWith('1')) d = `0${d}`;
  return d;
};
const samePhoneNo = (a: string, b: string) => {
  const x = phoneDigits(a);
  const y = phoneDigits(b);
  return x.length >= 10 && y.length >= 10 && x.slice(-10) === y.slice(-10);
};

/** Recalculates a cart line. Keeps the discount inside the medicine's limit; returns true if it had to cut it. */
const recalcLine = (item: CartMedicineItem): boolean => {
  const lineGross = item.quantity * item.unitPrice;
  let discAmt = item.discountType === 'percent' ? (lineGross * (item.discountVal || 0)) / 100 : item.discountVal || 0;
  let clamped = false;
  if (item.maxDiscountPercent !== null) {
    const cap = (lineGross * item.maxDiscountPercent) / 100;
    if (discAmt > cap + 0.0001) {
      discAmt = cap;
      item.discountVal = item.discountType === 'percent' ? item.maxDiscountPercent : Number(cap.toFixed(2));
      clamped = true;
    }
  }
  discAmt = Math.min(discAmt, lineGross);
  item.discountAmount = discAmt;
  item.finalAmount = Math.max(0, lineGross - discAmt);
  return clamped;
};

export const POSPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefillPhone = searchParams.get('phone');
  const { pharmacy, user } = useAppSelector((state) => state.auth);

  // Seller: any active staff member (owner/admin included). Defaults to whoever is logged in.
  const { data: sellersRes } = useGetSellersQuery();
  const sellers = useMemo(() => sellersRes?.data || [], [sellersRes]);
  const [sellerId, setSellerId] = useState('');
  useEffect(() => {
    if (sellerId || !sellers.length) return;
    setSellerId(sellers.find((s) => s.id === user?.id)?.id || sellers[0].id);
  }, [sellers, sellerId, user?.id]);

  // Queries & Mutations
  const { data: medicinesRes } = useGetMedicinesQuery({ limit: 200 });
  const allMedicines = useMemo(() => medicinesRes?.data || [], [medicinesRes]);
  const [lookupBySku] = useLazyGetMedicineBySkuQuery();
  const scannedMedsRef = useRef<Map<string, Medicine>>(new Map());
  const medSearchInputRef = useRef<HTMLInputElement>(null);
  const scanningSkuRef = useRef<string | null>(null);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });

  const [customerSearchTerm, setCustomerSearchTerm] = useState(prefillPhone || '');
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
  const customerSearchRef = useRef<HTMLDivElement>(null);

  const { data: customersRes, isLoading: isCustomersLoading } = useGetPharmacyCustomersQuery(
    customerSearchTerm.trim().length >= 1 ? { search: customerSearchTerm.trim(), limit: 10 } : undefined
  );
  const matchedCustomers = useMemo(() => customersRes?.data || [], [customersRes]);

  const [createInvoice, { isLoading: isSubmitting }] = useCreatePharmacyInvoiceMutation();
  const [createCustomer] = useCreatePharmacyCustomerMutation();

  // Intake Mode: 'existing' vs 'new'
  const [intakeMode, setIntakeMode] = useState<'existing' | 'new'>('existing');

  // points the member wants to use on this bill
  const [redeemPoints, setRedeemPoints] = useState(0);

  // Selected Customer State
  const [selectedCustomer, setSelectedCustomer] = useState<PharmacyCustomer | null>(null);

  // Form State - Customer Details
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');

  // Form State - Medicine Catalog Search
  const [medSearch, setMedSearch] = useState('');
  const [isMedDropdownOpen, setIsMedDropdownOpen] = useState(false);
  const medSearchRef = useRef<HTMLDivElement>(null);

  // Form State - Cart Items
  const [cartItems, setCartItems] = useState<CartMedicineItem[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Form State - POS Financials
  const [discountType, setDiscountType] = useState<'amount' | 'percent'>('amount');
  const [discountVal, setDiscountVal] = useState<number>(0);
  const [paidAmount, setPaidAmount] = useState<number | string>('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [discountNote, setDiscountNote] = useState('');
  const [cashGiven, setCashGiven] = useState<string>('');

  // Full screen: hides the sidebar/header and uses the browser's full screen
  const [isFull, setIsFull] = useState(false);
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setIsFull(false);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  const toggleFull = async () => {
    if (isFull) {
      setIsFull(false);
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    } else {
      setIsFull(true);
      await document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };

  // Receipt paper for the POS (thermal) printer
  const [paper, setPaper] = useState<ReceiptPaper>(getReceiptPaper());
  const switchPaper = () => {
    const next: ReceiptPaper = paper === '80' ? '58' : '80';
    setPaper(next);
    setReceiptPaper(next);
  };

  // New Patient: if the typed number is already saved, pick that patient instead of making a second one
  const newPhoneDigits = intakeMode === 'new' && !selectedCustomer ? phoneDigits(customerPhone) : '';
  const { data: phoneMatchRes } = useGetPharmacyCustomersQuery(
    newPhoneDigits.length >= 10 ? { search: newPhoneDigits.slice(-10), limit: 5 } : skipToken
  );
  const [autoPickedFrom, setAutoPickedFrom] = useState<string | null>(null);
  const [whatsappSent] = useState(true);
  const [hasPrescription] = useState(false);

  // Success Notification
  const [successInfo, setSuccessInfo] = useState<{
    invoiceNo: string;
    invoiceId: string;
    customerName: string;
    invoice: any;
  } | null>(null);

  // Outside click handlers for floating dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (customerSearchRef.current && !customerSearchRef.current.contains(event.target as Node)) {
        setIsCustomerDropdownOpen(false);
      }
      if (medSearchRef.current && !medSearchRef.current.contains(event.target as Node)) {
        setIsMedDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filtered medicines for instant search (name, generic, batch or barcode/SKU)
  const filteredMedicines = useMemo(() => {
    if (!medSearch.trim()) return [];
    const term = medSearch.trim().toLowerCase();
    return allMedicines.filter(
      (m) =>
        (m.name || '').toLowerCase().includes(term) ||
        (m.generic || '').toLowerCase().includes(term) ||
        (m.batchNo || '').toLowerCase().includes(term) ||
        (m.sku || '').toLowerCase().includes(term)
    );
  }, [allMedicines, medSearch]);

  // Add a medicine by scanned EAN-13 / SKU barcode (works beyond the first 200 cached items)
  const handleScanBarcode = async (rawCode: string) => {
    const code = rawCode.trim();
    if (!code || scanningSkuRef.current === code) return;
    // Prevent double-add when a hardware scanner triggers onChange + Enter back-to-back
    const now = Date.now();
    if (lastScanRef.current.code === code && now - lastScanRef.current.at < 250) return;
    lastScanRef.current = { code, at: now };
    const localMatch = allMedicines.find((m) => (m.sku || '').trim() === code);
    if (localMatch) {
      handleAddMedicineToCart(localMatch);
      setMedSearch('');
      setIsMedDropdownOpen(false);
      medSearchInputRef.current?.focus();
      return;
    }
    scanningSkuRef.current = code;
    try {
      const res = await lookupBySku(code).unwrap();
      if (res?.data) {
        scannedMedsRef.current.set(res.data.id, res.data);
        handleAddMedicineToCart(res.data);
        setMedSearch('');
        setIsMedDropdownOpen(false);
        medSearchInputRef.current?.focus();
      } else {
        setErrorBanner(`No medicine found with barcode "${code}".`);
      }
    } catch {
      setErrorBanner(`No medicine found with barcode "${code}".`);
    } finally {
      scanningSkuRef.current = null;
    }
  };

  // Handle Pick Existing Customer
  const handlePickCustomer = (c: PharmacyCustomer) => {
    setSelectedCustomer(c);
    setCustomerName(c.name);
    setCustomerPhone(c.phone);
    setCustomerAddress(c.address || '');
    setCustomerSearchTerm(c.phone);
    setIsCustomerDropdownOpen(false);
  };

  const handleClearCustomer = () => {
    setSelectedCustomer(null);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setCustomerSearchTerm('');
    setAutoPickedFrom(null);
  };

  useEffect(() => {
    if (!newPhoneDigits || newPhoneDigits.length < 10) return;
    const match = (phoneMatchRes?.data || []).find((c) => samePhoneNo(c.phone, newPhoneDigits));
    if (match) {
      setAutoPickedFrom(customerName.trim() && customerName.trim() !== match.name ? customerName.trim() : 'number');
      handlePickCustomer(match);
      setIntakeMode('existing');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phoneMatchRes, newPhoneDigits]);

  // Cart Operations
  const handleAddMedicineToCart = (medicine: Medicine) => {
    const existingIndex = cartItems.findIndex((item) => item.medicineId === medicine.id);
    const piecePrice = Number(medicine.unitSellingPrice) || 5;
    const piecesPerStrip = Number(medicine.piecePerPacket) || 10;
    const available = Number(medicine.totalPieces) || 0;

    if (existingIndex > -1) {
      const updated = [...cartItems];
      const item = updated[existingIndex];
      const newQty = item.quantity + 1;
      const pieceEquiv = item.unitType === 'strip' ? newQty * item.piecePerPacket : newQty;

      if (pieceEquiv > item.availablePieces) {
        setErrorBanner(`Insufficient stock for ${medicine.name}. Available: ${item.availablePieces} pcs`);
        return;
      }

      item.quantity = newQty;
      recalcLine(item);
      setCartItems(updated);
    } else {
      if (available <= 0) {
        setErrorBanner(`${medicine.name} is currently out of stock.`);
        return;
      }

      const newItem: CartMedicineItem = {
        medicineId: medicine.id,
        name: medicine.name,
        generic: medicine.generic,
        category: medicine.category,
        batchNo: medicine.batchNo,
        expiryDate: medicine.expiryDate,
        piecePerPacket: piecesPerStrip,
        availablePieces: available,
        unitType: 'piece',
        unitPrice: piecePrice,
        quantity: 1,
        discountType: 'amount',
        discountVal: 0,
        discountAmount: 0,
        finalAmount: piecePrice,
        maxDiscountPercent: toMaxPct(medicine.maxDiscountPercent),
      };

      setCartItems([...cartItems, newItem]);
    }
    setErrorBanner(null);
  };

  const handleUpdateUnitType = (index: number, newUnitType: 'piece' | 'strip') => {
    const updated = [...cartItems];
    const item = updated[index];
    const med = allMedicines.find((m) => m.id === item.medicineId) || scannedMedsRef.current.get(item.medicineId);
    if (!med) return;

    const piecePrice = Number(med.unitSellingPrice) || 5;
    const stripPrice = Number(med.stripSellingPrice) || piecePrice * item.piecePerPacket;

    item.unitType = newUnitType;
    item.unitPrice = newUnitType === 'strip' ? stripPrice : piecePrice;

    // Check stock
    const pieceEquiv = newUnitType === 'strip' ? item.quantity * item.piecePerPacket : item.quantity;
    if (pieceEquiv > item.availablePieces) {
      item.quantity = Math.max(
        1,
        newUnitType === 'strip'
          ? Math.floor(item.availablePieces / item.piecePerPacket)
          : item.availablePieces
      );
    }

    recalcLine(item);
    setCartItems(updated);
  };

  const handleUpdateQuantity = (index: number, newQty: number) => {
    if (newQty < 1) return;
    const updated = [...cartItems];
    const item = updated[index];
    const pieceEquiv = item.unitType === 'strip' ? newQty * item.piecePerPacket : newQty;

    if (pieceEquiv > item.availablePieces) {
      setErrorBanner(`Insufficient stock. Total available: ${item.availablePieces} pcs.`);
      return;
    }

    item.quantity = newQty;
    recalcLine(item);
    setCartItems(updated);
    setErrorBanner(null);
  };

  const handleUpdateLineDiscount = (
    index: number,
    val: number,
    type: 'amount' | 'percent' = 'amount'
  ) => {
    const updated = [...cartItems];
    const item = updated[index];
    item.discountType = type;
    item.discountVal = val;
    if (recalcLine(item)) {
      setErrorBanner(`${item.name}: maximum discount is ${item.maxDiscountPercent}%.`);
    }
    setCartItems(updated);
  };

  const handleRemoveFromCart = (index: number) => {
    const updated = [...cartItems];
    updated.splice(index, 1);
    setCartItems(updated);
  };

  const handleClearCart = () => {
    setCartItems([]);
    setErrorBanner(null);
  };

  // Financial Calculations
  const grossSubtotal = useMemo(() => {
    return cartItems.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
  }, [cartItems]);

  const lineDiscountsTotal = useMemo(() => {
    return cartItems.reduce((acc, item) => acc + item.discountAmount, 0);
  }, [cartItems]);

  const afterLineDisc = Math.max(0, grossSubtotal - lineDiscountsTotal);

  // Bill-level discount can only use what is left of each medicine's discount limit
  const maxTotalDiscount = useMemo(
    () =>
      cartItems.reduce((acc, item) => {
        const lineGross = item.quantity * item.unitPrice;
        return acc + (item.maxDiscountPercent === null ? lineGross : (lineGross * item.maxDiscountPercent) / 100);
      }, 0),
    [cartItems]
  );
  const maxInvoiceDiscount = Math.max(0, maxTotalDiscount - lineDiscountsTotal);
  const hasDiscountLimit = cartItems.some((item) => item.maxDiscountPercent !== null);

  const requestedInvoiceDiscount = useMemo(() => {
    if (discountType === 'percent') {
      return (afterLineDisc * (discountVal || 0)) / 100;
    }
    return discountVal || 0;
  }, [afterLineDisc, discountType, discountVal]);
  const invoiceDiscount = Math.min(requestedInvoiceDiscount, maxInvoiceDiscount);
  const invoiceDiscountCut = requestedInvoiceDiscount > maxInvoiceDiscount + 0.001;

  // the staff's own discount (lines + bill). A member's discount does not add to it: the bigger one counts.
  const manualDiscount = lineDiscountsTotal + invoiceDiscount;

  // Member discount and points are worked out by the server, for the picked customer or the phone typed for a new one
  const quotePhone = !selectedCustomer && newPhoneDigits.length >= 11 ? newPhoneDigits : '';
  const quoteKey = useMemo(() => {
    if (!cartItems.length || (!selectedCustomer && !quotePhone)) return '';
    const body: QuoteRequest = {
      ...(selectedCustomer ? { customerId: selectedCustomer.id } : { phone: quotePhone }),
      items: cartItems.map((i) => ({
        medicineId: i.medicineId,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        unitType: i.unitType,
        piecePerPacket: i.piecePerPacket,
        piecesDeducted: i.unitType === 'strip' ? i.quantity * i.piecePerPacket : i.quantity,
      })),
      manualDiscount: Number(manualDiscount.toFixed(2)),
      redeemPoints,
    };
    return JSON.stringify(body);
  }, [cartItems, selectedCustomer, quotePhone, manualDiscount, redeemPoints]);
  const [sentKey, setSentKey] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setSentKey(quoteKey), 250);
    return () => clearTimeout(t);
  }, [quoteKey]);
  const quoteArgs = useMemo(() => (sentKey ? (JSON.parse(sentKey) as QuoteRequest) : skipToken), [sentKey]);
  const {
    currentData: quoteData,
    isFetching: quoteFetching,
    error: quoteError,
    refetch: refetchQuote,
  } = useQuoteMembershipQuery(quoteArgs);
  const quoteWaiting = quoteKey !== '' && (quoteKey !== sentKey || quoteFetching);
  const quote = quoteKey !== '' && !quoteWaiting && !quoteError ? quoteData : undefined;
  const member = quote?.isMember ? quote : undefined;
  // points no longer fit the bill (a line was removed, or they were spent elsewhere): start again from 0
  useEffect(() => {
    if (quoteError && 'status' in quoteError && quoteError.status === 400 && redeemPoints > 0) setRedeemPoints(0);
  }, [quoteError, redeemPoints]);
  useEffect(() => setRedeemPoints(0), [selectedCustomer?.id, quotePhone]);

  const totalDiscount = member ? member.discount + member.pointsDiscount : manualDiscount;
  const grandTotal = member ? member.total : Math.max(0, grossSubtotal - manualDiscount);

  const parsedPaid =
    paidAmount === '' ? grandTotal : parseFloat(String(paidAmount)) || 0;
  const dueAmount = Math.max(0, grandTotal - parsedPaid);
  const paidNow = Math.min(grandTotal, Math.max(0, parsedPaid));
  const cashNum = cashGiven === '' ? null : Math.max(0, parseFloat(cashGiven) || 0);
  const changeBack = cashNum === null ? 0 : cashNum - paidNow;
  const cashShort = cashNum !== null && changeBack < -0.009;
  // handy note buttons: exact amount, then the next round notes above it
  const cashSuggestions = useMemo(() => {
    if (paidNow <= 0) return [] as number[];
    const out = new Set<number>([Math.ceil(paidNow)]);
    [50, 100, 500, 1000].forEach((step) => {
      const v = Math.ceil(paidNow / step) * step;
      if (v > paidNow) out.add(v);
    });
    return [...out].sort((a, b) => a - b).slice(0, 4);
  }, [paidNow]);

  const totalUnits = useMemo(() => {
    return cartItems.reduce((acc, item) => acc + item.quantity, 0);
  }, [cartItems]);

  const handleQuickPayment = (type: 'full' | 'half' | 'due') => {
    if (type === 'full') setPaidAmount(grandTotal);
    if (type === 'half') setPaidAmount(Math.round(grandTotal / 2));
    if (type === 'due') setPaidAmount(0);
  };

  // Submit Order & Print
  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartItems.length === 0) {
      setErrorBanner('Please add at least one medicine to the table before completing order.');
      return;
    }

    if (sellers.length && !sellerId) {
      setErrorBanner('Please choose who is selling (Seller).');
      return;
    }

    if (quoteWaiting) {
      setErrorBanner('Checking the member discount. Please press again in a moment.');
      return;
    }
    if (quoteError) {
      setErrorBanner('Could not check the member discount. Press "Try again" in the member box, or remove the customer to sell without it.');
      return;
    }

    // a due (বাকি) must belong to a known customer, so it can be collected later
    if (dueAmount > 0.009 && !selectedCustomer && !(customerPhone.trim() && customerName.trim())) {
      setErrorBanner('To keep a due (বাকি), pick the customer or add their name and phone (New Patient).');
      return;
    }

    if (cashShort) {
      setErrorBanner(`Cash received is ৳${(-changeBack).toFixed(2)} less than the amount paid.`);
      return;
    }

    const finalCustomerName = customerName.trim() || 'Walk-in Patient';
    const finalPhone = customerPhone.trim() || '01700000000';

    try {
      let customerId: string | undefined = selectedCustomer?.id;
      // 1. If in 'new' intake mode or customer phone is provided and no customer selected, auto-register customer strictly in THIS pharmacy
      if (intakeMode === 'new' && customerPhone.trim()) {
        try {
          const created = await createCustomer({
            name: finalCustomerName,
            phone: finalPhone,
            address: customerAddress.trim() || undefined,
          }).unwrap();
          customerId = created?.data?.id || customerId;
        } catch {
          // If already registered or minor warning, continue smoothly with invoice
        }
      }

      // 2. Prepare payload
      const invoicePayload = {
        pharmacyId: pharmacy?.id || 1001,
        customerName: finalCustomerName,
        phone: finalPhone,
        memberId: selectedCustomer?.customerCode || undefined,
        isMember: Boolean(member),
        ...(member ? { applyMembership: true, redeemPoints: member.pointsUsed } : {}),
        hasPrescription,
        subtotal: grossSubtotal.toFixed(2),
        // for a member the server adds the member discount and points itself
        discountAmount: manualDiscount.toFixed(2),
        discountPercentage: (grossSubtotal > 0 ? (manualDiscount / grossSubtotal) * 100 : 0).toFixed(1),
        grandTotal: grandTotal.toFixed(2),
        status: dueAmount <= 0 ? 'Paid' : 'Partial',
        paidAmount: Math.min(grandTotal, Math.max(0, parsedPaid)).toFixed(2),
        dueAmount: dueAmount.toFixed(2),
        customerId,
        whatsappSent,
        smsSent: false,
        paymentMethod,
        discountNote: manualDiscount > 0 && discountNote.trim() ? discountNote.trim() : undefined,
        cashReceived: cashNum !== null ? cashNum.toFixed(2) : undefined,
        sellerId: sellerId || undefined,
        items: cartItems.map((item) => ({
          medicineId: item.medicineId,
          name: item.name,
          generic: item.generic,
          category: item.category,
          unitType: item.unitType,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.finalAmount,
          piecePerPacket: item.piecePerPacket,
          piecesDeducted:
            item.unitType === 'strip' ? item.quantity * item.piecePerPacket : item.quantity,
        })),
      };

      const res = await createInvoice(invoicePayload).unwrap();

      if (res.success && res.data) {
        setSuccessInfo({
          invoiceNo: res.data.invoiceNo,
          invoiceId: res.data.id,
          customerName: finalCustomerName,
          invoice: res.data,
        });
        setCartItems([]);
        setDiscountVal(0);
        setRedeemPoints(0);
        setPaidAmount('');
        setDiscountNote('');
        setCashGiven('');
        setAutoPickedFrom(null);
        // Automatically open the print slip window with reference layout
        printPharmacySlip(res.data, pharmacy);
      }
    } catch (err: any) {
      console.error('POS Checkout error:', err);
      // the rules or the points changed meanwhile: get the new total
      if (quoteKey && (err?.status === 409 || err?.status === 400)) refetchQuote();
      setErrorBanner(
        err?.data?.message || err?.data?.error || 'Failed to complete pharmacy billing.'
      );
    }
  };

  const toolButtons = (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        onClick={() => navigate('/invoices')}
        type="button"
        className="flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-slate-700 hover:text-emerald-700 text-xs font-medium transition cursor-pointer"
      >
        <Receipt className="h-3.5 w-3.5 text-slate-400" />
        <span>Invoices</span>
      </button>
      <button
        onClick={switchPaper}
        type="button"
        title="Receipt paper size for the POS printer (click to change)"
        className="flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-slate-700 hover:text-emerald-700 text-xs font-medium transition cursor-pointer"
      >
        <Printer className="h-3.5 w-3.5 text-slate-400" />
        <span className="font-mono">{paper}mm</span>
      </button>
      <button
        onClick={() => printTestReceipt(pharmacy, paper)}
        type="button"
        title="Print a short test slip to check the POS printer"
        className="flex items-center h-8 px-2.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-slate-700 hover:text-emerald-700 text-xs font-medium transition cursor-pointer"
      >
        Test print
      </button>
      <button
        onClick={toggleFull}
        type="button"
        title={isFull ? 'Exit full screen' : 'Full screen'}
        className={`flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
          isFull
            ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
            : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700 hover:text-emerald-700'
        }`}
      >
        {isFull ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        <span className="hidden sm:inline">{isFull ? 'Exit full screen' : 'Full screen'}</span>
      </button>
    </div>
  );

  return (
    <div
      className={
        isFull
          ? 'fixed inset-0 z-[60] bg-gradient-to-br from-slate-50 via-white to-emerald-50/40 p-3 flex flex-col overflow-hidden gap-2 select-none'
          : 'h-full flex flex-col overflow-hidden max-w-[1600px] mx-auto gap-2 select-none'
      }
    >
      {/* Success Notification Bar */}
      {successInfo && (
        <div className="shrink-0 p-2 sm:p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 shadow-xs flex items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2 text-xs text-emerald-950">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>
              Sale saved: <strong className="font-mono font-semibold">#{successInfo.invoiceNo}</strong> · Patient:{' '}
              <strong className="font-semibold">{successInfo.customerName}</strong>
              {Number(successInfo.invoice?.changeAmount) > 0 && (
                <>
                  {' '}· Change to give back:{' '}
                  <strong className="font-mono font-bold text-emerald-700">৳{Number(successInfo.invoice.changeAmount).toFixed(2)}</strong>
                </>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => printPharmacySlip(successInfo.invoice, pharmacy)}
              type="button"
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium shadow-2xs cursor-pointer transition-colors"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print receipt again</span>
            </button>
            <button
              onClick={() => navigate(`/invoices/${successInfo.invoiceId}`)}
              type="button"
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              View Memo
            </button>
            <button
              onClick={() => {
                setSuccessInfo(null);
                handleClearCustomer();
                setIntakeMode('existing');
              }}
              type="button"
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              New Sale
            </button>
          </div>
        </div>
      )}

      {/* Error Notification Bar */}
      {errorBanner && (
        <div className="shrink-0 p-2 px-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorBanner}</span>
          </div>
          <button
            onClick={() => setErrorBanner(null)}
            type="button"
            className="text-rose-400 hover:text-rose-700 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Single-Screen POS Form */}
      <form onSubmit={handleSubmitOrder} className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
        {/* ================= 1. FIXED TOP COMPACT CUSTOMER & DOCTOR BAR (shrink-0) ================= */}
        {selectedCustomer ? (
          /* Ultra Compact 1-Line Loaded Customer Pill */
          <div className="shrink-0 bg-white rounded-xl p-2 sm:px-3 border border-emerald-200/90 bg-emerald-50/70 shadow-2xs flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {!isFull && (
                <>
                  <button
                    onClick={() => navigate('/dashboard')}
                    type="button"
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-emerald-700 transition font-medium cursor-pointer mr-1"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Dashboard</span>
                  </button>
                  <span className="text-slate-300">|</span>
                </>
              )}
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span className="font-semibold text-emerald-950">{selectedCustomer.name}</span>
              <span className="font-mono font-medium text-emerald-800 flex items-center gap-1">
                <Phone className="h-3 w-3 text-emerald-600" />
                {selectedCustomer.phone}
              </span>
              <span className="font-mono text-[11px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                {selectedCustomer.customerCode || 'Registered Patient'}
              </span>
              {(selectedCustomer.appMember || Boolean(member)) && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black tracking-wide shadow-2xs">
                  <Crown className="h-3 w-3" />
                  Member{member ? ` · ${member.points.toLocaleString('en-IN')} pts` : ''}
                </span>
              )}
              {selectedCustomer.address && (
                <span className="text-slate-500 truncate max-w-sm">• {selectedCustomer.address}</span>
              )}
              {autoPickedFrom && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  This number is already saved, so this patient was selected
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleClearCustomer}
                className="text-xs text-emerald-800 hover:text-rose-600 underline font-medium cursor-pointer"
              >
                Change Patient
              </button>
              {toolButtons}
            </div>
          </div>
        ) : (
          <div className="shrink-0 bg-white rounded-xl p-2 sm:p-2.5 border border-slate-200/90 shadow-2xs space-y-2">
            {/* Header Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {!isFull && (
                  <>
                    <button
                      onClick={() => navigate('/dashboard')}
                      type="button"
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-emerald-700 transition font-medium cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Dashboard</span>
                    </button>
                    <span className="text-slate-300">|</span>
                  </>
                )}
                <span className="font-semibold text-sm text-slate-900">Pharmacy POS</span>
              </div>

              {/* Mode Switcher Pills & Invoice Link */}
              <div className="flex items-center gap-2">
                <div className="flex p-0.5 bg-slate-100 rounded-lg text-xs font-medium border border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => {
                      setIntakeMode('existing');
                      setIsCustomerDropdownOpen(false);
                    }}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                      intakeMode === 'existing'
                        ? 'bg-white text-emerald-700 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Search className="h-3 w-3" />
                    <span>Existing Patient</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIntakeMode('new');
                      handleClearCustomer();
                      setIsCustomerDropdownOpen(false);
                    }}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                      intakeMode === 'new'
                        ? 'bg-white text-emerald-700 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <UserPlus className="h-3 w-3" />
                    <span>New Patient</span>
                  </button>
                </div>
                {toolButtons}
              </div>
            </div>

            {/* Existing Patient Search Row */}
            {intakeMode === 'existing' ? (
              <div ref={customerSearchRef} className="w-full relative">
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-emerald-600 pointer-events-none" />
                  <input
                    type="text"
                    value={customerSearchTerm}
                    onChange={(e) => {
                      setCustomerSearchTerm(e.target.value);
                      setIsCustomerDropdownOpen(true);
                    }}
                    onFocus={() => setIsCustomerDropdownOpen(true)}
                    placeholder="Find patient by phone number, patient ID or name…"
                    className="w-full h-9 pl-9 pr-8 rounded-lg border border-slate-300 focus:border-emerald-500 text-xs font-normal text-slate-900 placeholder:text-slate-400 focus:outline-hidden transition shadow-2xs"
                  />
                  {customerSearchTerm && (
                    <button
                      type="button"
                      onClick={handleClearCustomer}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Instant Floating Dropdown Scoped to THIS Pharmacy */}
                {isCustomerDropdownOpen && customerSearchTerm.trim().length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-xl border border-slate-200 shadow-xl max-h-56 overflow-y-auto z-40 p-1.5 space-y-1">
                    {isCustomersLoading ? (
                      <div className="py-4 text-center text-xs text-slate-500">Searching pharmacy records...</div>
                    ) : matchedCustomers.length === 0 ? (
                      <div className="py-3 px-2 text-center text-xs text-slate-500">
                        <span>No patient found for "{customerSearchTerm}". </span>
                        <button
                          type="button"
                          onClick={() => {
                            setIntakeMode('new');
                            setCustomerPhone(customerSearchTerm);
                            setIsCustomerDropdownOpen(false);
                          }}
                          className="text-emerald-700 font-medium hover:underline cursor-pointer"
                        >
                          + Add as new patient
                        </button>
                      </div>
                    ) : (
                      matchedCustomers.map((c) => (
                        <div
                          key={c.id}
                          onClick={() => handlePickCustomer(c)}
                          className="p-2 rounded-lg hover:bg-slate-50 transition cursor-pointer flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900 mr-2">{c.name}</span>
                            <span className="font-mono text-emerald-700 font-medium mr-2">{c.phone}</span>
                            <span className="font-mono text-[10px] text-slate-500">#{c.customerCode || 'N/A'}</span>
                            {c.address && <span className="text-[10px] text-slate-400 ml-2">• {c.address}</span>}
                          </div>
                          <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200 shrink-0">
                            Select
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* New Customer Mode: Clean 1 Row (Name, Phone, Address only) */
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs">
                <div className="sm:col-span-4 relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-emerald-600 pointer-events-none" />
                  <input
                    type="tel"
                    required
                    autoFocus
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Phone number * (017…)"
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 focus:border-emerald-500 focus:outline-hidden font-mono"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Patient name *"
                  className="sm:col-span-4 h-9 px-3 rounded-lg border border-slate-300 focus:border-emerald-500 focus:outline-hidden"
                />
                <input
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Address (optional)"
                  className="sm:col-span-4 h-9 px-3 rounded-lg border border-slate-300 focus:border-emerald-500 focus:outline-hidden"
                />
              </div>
            )}
          </div>
        )}

        {/* ================= 2. MIDDLE SCROLLABLE MEDICINES TABLE (flex-1 min-h-0 overflow-hidden) ================= */}
        <div className="flex-1 min-h-0 flex flex-col bg-white rounded-xl p-2.5 sm:p-3 border border-slate-200/90 shadow-2xs space-y-2 overflow-hidden">
          {/* Top Search & Filter Bar */}
          <div className="shrink-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <div ref={medSearchRef} className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  ref={medSearchInputRef}
                  type="text"
                  value={medSearch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMedSearch(val);
                    setIsMedDropdownOpen(true);
                    const trimmed = val.trim();
                    if (isValidEan13(trimmed)) {
                      void handleScanBarcode(trimmed);
                    }
                  }}
                  onFocus={() => setIsMedDropdownOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const code = medSearch.trim();
                      if (!code) return;
                      // Skip if onChange just auto-added this exact barcode moments ago
                      if (lastScanRef.current.code === code && Date.now() - lastScanRef.current.at < 250) {
                        setMedSearch('');
                        setIsMedDropdownOpen(false);
                        return;
                      }
                      const exactSku = allMedicines.find((m) => (m.sku || '').trim() === code);
                      if (exactSku) {
                        lastScanRef.current = { code, at: Date.now() };
                        handleAddMedicineToCart(exactSku);
                        setMedSearch('');
                        setIsMedDropdownOpen(false);
                      } else if (filteredMedicines.length > 0) {
                        handleAddMedicineToCart(filteredMedicines[0]);
                        setMedSearch('');
                        setIsMedDropdownOpen(false);
                      } else if (/^\d{8,14}$/.test(code)) {
                        void handleScanBarcode(code);
                      }
                    }
                  }}
                  placeholder="Search medicine by name, generic, batch or scan barcode… press Enter to add"
                  className="w-full h-9 pl-9 pr-8 rounded-lg border border-slate-300 focus:border-emerald-500 text-xs font-normal text-slate-900 placeholder:text-slate-400 focus:outline-hidden transition shadow-2xs"
                />
                {medSearch && (
                  <button
                    type="button"
                    onClick={() => setMedSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}

                {/* Instant Suggestions Dropdown */}
                {isMedDropdownOpen && medSearch.trim().length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-xl border border-slate-200 shadow-xl max-h-60 overflow-y-auto z-40 p-1.5 space-y-1">
                    {filteredMedicines.length === 0 ? (
                      <div className="py-4 text-center text-xs text-slate-500">
                        No medicines match "{medSearch}".
                      </div>
                    ) : (
                      filteredMedicines.slice(0, 10).map((m) => {
                        const inCart = cartItems.find((ci) => ci.medicineId === m.id);
                        const isOut = Number(m.totalPieces) <= 0;

                        return (
                          <div
                            key={m.id}
                            onClick={() => {
                              if (!isOut) {
                                handleAddMedicineToCart(m);
                                setMedSearch('');
                                setIsMedDropdownOpen(false);
                              }
                            }}
                            className={`p-2 rounded-lg transition flex items-center justify-between gap-2 text-xs ${
                              isOut
                                ? 'opacity-50 cursor-not-allowed bg-slate-50'
                                : 'hover:bg-slate-50 cursor-pointer'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-900 block truncate">
                                {m.name}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {m.generic} • {m.category} • Batch {m.batchNo} • Exp {m.expiryDate}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold ${
                                  isOut
                                    ? 'bg-rose-100 text-rose-700'
                                    : Number(m.totalPieces) < 50
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {isOut ? 'Out of Stock' : `${m.totalPieces} pcs`}
                              </span>
                              <span className="font-bold font-mono text-emerald-700">
                                ৳{Number(m.unitSellingPrice).toFixed(1)}/pc
                              </span>
                              <button
                                type="button"
                                disabled={isOut}
                                className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[11px] font-medium cursor-pointer"
                              >
                                {inCart ? `+ More (${inCart.quantity})` : '+ Add'}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Table Status Pill */}
              <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono shrink-0">
                {cartItems.length} item{cartItems.length === 1 ? '' : 's'} · {totalUnits} qty
              </span>

              {/* Clear Table Button */}
              {cartItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearCart}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 text-xs font-medium transition cursor-pointer shrink-0"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* DEDICATED SCROLLABLE TABLE CONTAINER */}
          <div className="flex-1 min-h-0 overflow-y-auto rounded-xl border border-slate-200 relative">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 bg-slate-100 text-slate-700 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px] z-10 shadow-2xs">
                <tr>
                  <th className="py-2.5 px-3 text-center w-10">#</th>
                  <th className="py-2.5 px-3">MEDICINE</th>
                  <th className="py-2.5 px-3 text-center w-36">UNIT TYPE</th>
                  <th className="py-2.5 px-3 text-right w-24">RATE (৳)</th>
                  <th className="py-2.5 px-3 text-center w-36">QUANTITY</th>
                  <th className="py-2.5 px-3 text-center w-40">LINE DISCOUNT</th>
                  <th className="py-2.5 px-3 text-right w-28">NET TOTAL</th>
                  <th className="py-2.5 px-2 text-center w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {cartItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      <Pill className="h-8 w-8 mx-auto text-slate-300 mb-1.5" />
                      <p className="font-semibold text-slate-800 text-xs">No medicine added yet</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Search a medicine above and press Enter to add it.
                      </p>
                    </td>
                  </tr>
                ) : (
                  cartItems.map((item, idx) => {
                    return (
                      <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                        {/* Sl Number */}
                        <td className="py-2 px-3 text-center">
                          <span className="h-5 w-5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold inline-flex items-center justify-center">
                            {idx + 1}
                          </span>
                        </td>

                        {/* Medicine Details */}
                        <td className="py-2 px-3 min-w-[200px]">
                          <span className="font-semibold text-slate-900 block">{item.name}</span>
                          <div className="flex items-center gap-2 text-[10px] text-slate-500">
                            <span>{item.generic}</span>
                            <span>•</span>
                            <span className="font-mono">Batch: {item.batchNo}</span>
                            <span>•</span>
                            <span className="text-emerald-700 font-semibold font-mono">
                              Exp: {item.expiryDate}
                            </span>
                          </div>
                        </td>

                        {/* Unit Type Pill Selector */}
                        <td className="py-2 px-3 text-center">
                          <div className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[10px] font-semibold">
                            <button
                              type="button"
                              onClick={() => handleUpdateUnitType(idx, 'piece')}
                              className={`px-2 py-0.5 rounded transition cursor-pointer ${
                                item.unitType === 'piece'
                                  ? 'bg-emerald-600 text-white shadow-2xs'
                                  : 'text-slate-600 hover:text-dark'
                              }`}
                            >
                              Piece
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateUnitType(idx, 'strip')}
                              className={`px-2 py-0.5 rounded transition cursor-pointer ${
                                item.unitType === 'strip'
                                  ? 'bg-emerald-600 text-white shadow-2xs'
                                  : 'text-slate-600 hover:text-dark'
                              }`}
                            >
                              Strip ({item.piecePerPacket}p)
                            </button>
                          </div>
                        </td>

                        {/* Rate */}
                        <td className="py-2 px-3 text-right font-mono font-medium text-slate-800">
                          ৳{item.unitPrice.toFixed(1)}
                        </td>

                        {/* Quantity Counter */}
                        <td className="py-2 px-3 text-center">
                          <div className="inline-flex items-center border border-slate-200 rounded-lg overflow-hidden h-7">
                            <button
                              type="button"
                              onClick={() => handleUpdateQuantity(idx, item.quantity - 1)}
                              disabled={item.quantity <= 1}
                              className="px-2 h-full bg-slate-50 hover:bg-slate-100 disabled:opacity-30 text-slate-600 cursor-pointer"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <QtyInput
                              value={item.quantity}
                              onCommit={(qty) => handleUpdateQuantity(idx, qty)}
                            />
                            <button
                              type="button"
                              onClick={() => handleUpdateQuantity(idx, item.quantity + 1)}
                              className="px-2 h-full bg-slate-50 hover:bg-slate-100 text-slate-600 cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </td>

                        {/* Line Discount */}
                        <td className="py-2 px-3 text-center">
                          <div className="inline-flex items-center border border-slate-200 rounded-lg overflow-hidden h-7 w-32">
                            <input
                              type="number"
                              min={0}
                              value={item.discountVal || ''}
                              onChange={(e) =>
                                handleUpdateLineDiscount(
                                  idx,
                                  parseFloat(e.target.value) || 0,
                                  item.discountType
                                )
                              }
                              placeholder="0"
                              className="w-full h-full px-2 text-right font-semibold text-xs focus:outline-hidden"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateLineDiscount(
                                  idx,
                                  item.discountVal,
                                  item.discountType === 'amount' ? 'percent' : 'amount'
                                )
                              }
                              className="px-1.5 h-full bg-slate-100 text-[10px] font-bold text-slate-600 border-l border-slate-200 hover:bg-slate-200 cursor-pointer"
                            >
                              {item.discountType === 'amount' ? '৳' : '%'}
                            </button>
                          </div>
                          {item.maxDiscountPercent !== null && (
                            <div className="text-[9.5px] text-amber-600 font-semibold mt-0.5">
                              max {item.maxDiscountPercent}%
                            </div>
                          )}
                        </td>

                        {/* Net Total */}
                        <td className="py-2 px-3 text-right font-mono font-bold text-dark">
                          ৳{item.finalAmount.toFixed(1)}
                        </td>

                        {/* Trash */}
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveFromCart(idx)}
                            title="Remove item"
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ================= 3. PAYMENT DOCK ================= */}
        <div className="shrink-0 bg-white rounded-xl p-2.5 border border-slate-200/90 shadow-2xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
            {/* Left: discount + note, payment method, seller */}
            <div className="lg:col-span-4 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-slate-500 shrink-0 w-[70px]">Discount</span>
                <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden flex-1 h-8 focus-within:border-emerald-500">
                  <input
                    type="number"
                    min={0}
                    value={discountVal || ''}
                    onChange={(e) => setDiscountVal(parseFloat(e.target.value) || 0)}
                    placeholder="0"
                    className="w-full h-8 px-2 text-right font-semibold text-slate-900 text-xs focus:outline-hidden [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    onClick={() => setDiscountType(discountType === 'amount' ? 'percent' : 'amount')}
                    className="px-2.5 h-8 bg-slate-100 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 border-l border-slate-200 shrink-0 cursor-pointer"
                  >
                    {discountType === 'amount' ? '৳' : '%'}
                  </button>
                </div>
              </div>
              {hasDiscountLimit && (
                <div className={`pl-[78px] text-[10px] font-semibold ${invoiceDiscountCut ? 'text-rose-600' : 'text-amber-600'}`}>
                  {invoiceDiscountCut
                    ? `Limited to ৳${maxInvoiceDiscount.toFixed(2)} (medicine discount limits)`
                    : `Max bill discount ৳${maxInvoiceDiscount.toFixed(2)}`}
                </div>
              )}
              {(manualDiscount > 0 || discountVal > 0) && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-amber-700 shrink-0 w-[70px]">Note for dis</span>
                  <div className="relative flex-1">
                    <StickyNote className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-amber-500 pointer-events-none" />
                    <input
                      type="text"
                      maxLength={300}
                      value={discountNote}
                      onChange={(e) => setDiscountNote(e.target.value)}
                      placeholder="Why the discount? (e.g. regular patient, doctor's request)"
                      className="w-full h-8 pl-8 pr-2 rounded-lg border border-amber-200 bg-amber-50/40 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-amber-400"
                    />
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-slate-500 shrink-0 w-[70px]">Pay by</span>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger className="h-8 border-slate-300">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[70]">
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="bKash / MFS">bKash</SelectItem>
                    <SelectItem value="Nagad">Nagad</SelectItem>
                    <SelectItem value="Card">Card</SelectItem>
                    <SelectItem value="Bank Wire">Bank transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-slate-500 shrink-0 w-[70px]">Seller</span>
                <Select value={sellerId || undefined} onValueChange={setSellerId}>
                  <SelectTrigger className={`h-8 ${sellers.length && !sellerId ? 'border-rose-300' : 'border-slate-300'}`}>
                    <SelectValue placeholder={sellers.length ? 'Choose seller…' : 'Loading staff…'} />
                  </SelectTrigger>
                  <SelectContent className="z-[70]">
                    {sellers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                        <span className="text-slate-400 font-normal"> · {roleLabel(s.role)}</span>
                        {s.id === user?.id ? <span className="text-emerald-600 font-normal"> (you)</span> : null}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Middle: member discount + points, bill summary */}
            <div className="lg:col-span-4 flex flex-col gap-1.5">
              {quoteKey !== '' && (
                <MemberBillPanel quote={member} waiting={quoteWaiting} failed={Boolean(quoteError)} onRetry={refetchQuote} points={redeemPoints} onPoints={setRedeemPoints} />
              )}
            <div className="flex-1 rounded-xl bg-slate-950 text-white p-3 flex flex-col justify-between gap-2">
              <div className="space-y-0.5 text-[11px] font-mono">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal</span>
                  <span>৳{grossSubtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>{member?.memberApplied ? 'Member discount' : 'Discount'}</span>
                  <span className={totalDiscount > 0 ? 'text-amber-300' : ''}>− ৳{(member ? member.discount : manualDiscount).toFixed(2)}</span>
                </div>
                {member && member.pointsDiscount > 0 && (
                  <div className="flex justify-between text-slate-400">
                    <span>Points ({member.pointsUsed})</span>
                    <span className="text-amber-300">− ৳{member.pointsDiscount.toFixed(2)}</span>
                  </div>
                )}
                {dueAmount > 0.009 && (
                  <div className="flex justify-between text-rose-300">
                    <span>Due (বাকি)</span>
                    <span>৳{dueAmount.toFixed(2)}</span>
                  </div>
                )}
              </div>
              <div className="flex items-end justify-between border-t border-white/10 pt-2">
                <span className="text-[10px] tracking-wider uppercase font-semibold text-emerald-400">Net payable</span>
                <span className="text-2xl font-bold font-mono text-emerald-300 leading-none">
                  ৳{grandTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
            </div>

            {/* Right: paid now, cash given, change, complete */}
            <div className="lg:col-span-4 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-slate-500 shrink-0 w-[70px]">Paid now</span>
                <input
                  type="number"
                  min={0}
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  placeholder={grandTotal ? grandTotal.toFixed(2) : '0'}
                  className="flex-1 min-w-0 h-8 px-2 rounded-lg border border-slate-300 text-xs font-bold font-mono text-slate-900 focus:outline-hidden focus:border-emerald-500 text-right"
                />
                <button
                  type="button"
                  onClick={() => handleQuickPayment('full')}
                  className="h-8 px-2 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 text-[11px] font-semibold cursor-pointer"
                >
                  Full
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickPayment('due')}
                  className="h-8 px-2 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-[11px] font-semibold cursor-pointer"
                >
                  All due
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-slate-500 shrink-0 w-[70px]">Cash given</span>
                <div className="relative flex-1 min-w-0">
                  <Banknote className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                  <input
                    type="number"
                    min={0}
                    value={cashGiven}
                    onChange={(e) => setCashGiven(e.target.value)}
                    placeholder="Patient gave"
                    className={`w-full h-8 pl-8 pr-2 rounded-lg border text-xs font-bold font-mono text-slate-900 focus:outline-hidden text-right ${
                      cashShort ? 'border-rose-300 focus:border-rose-500' : 'border-slate-300 focus:border-emerald-500'
                    }`}
                  />
                </div>
                <div
                  className={`h-8 min-w-[118px] px-2.5 rounded-lg flex items-center justify-between gap-1.5 border text-[11px] font-semibold ${
                    cashShort
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : cashNum !== null && changeBack > 0.009
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" />
                  <span>{cashShort ? 'Short' : 'Change'}</span>
                  <span className="font-mono font-bold">৳{Math.abs(cashNum === null ? 0 : changeBack).toFixed(2)}</span>
                </div>
              </div>
              {cashSuggestions.length > 0 && (
                <div className="flex items-center gap-1 pl-[78px] flex-wrap">
                  {cashSuggestions.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setCashGiven(String(v))}
                      className={`h-6 px-2 rounded-md border text-[10.5px] font-mono font-semibold cursor-pointer transition ${
                        cashNum === v
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-emerald-300 hover:text-emerald-700'
                      }`}
                    >
                      ৳{v}
                    </button>
                  ))}
                  {cashGiven !== '' && (
                    <button type="button" onClick={() => setCashGiven('')} className="h-6 px-1.5 text-[10.5px] text-slate-400 hover:text-rose-600 cursor-pointer">
                      clear
                    </button>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || cartItems.length === 0}
                className="w-full h-10 rounded-xl bg-emerald-600 text-white font-bold text-sm tracking-wide shadow-xs hover:bg-emerald-700 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Printer className="h-4 w-4" />
                    <span>Complete & Print Receipt</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};

/** Quantity input that starts at 1, lets staff backspace/clear it freely, and hides browser spinners */
const QtyInput: React.FC<{ value: number; onCommit: (qty: number) => void }> = ({ value, onCommit }) => {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      value={focused ? draft : String(value)}
      onFocus={(e) => {
        setFocused(true);
        setDraft(String(value));
        e.target.select();
      }}
      onChange={(e) => {
        const clean = e.target.value.replace(/\D/g, '');
        setDraft(clean);
        const n = parseInt(clean, 10);
        if (clean !== '' && n >= 1) onCommit(n);
      }}
      onBlur={() => {
        setFocused(false);
        const n = parseInt(draft, 10);
        if (!draft || !(n >= 1)) setDraft(String(value));
      }}
      aria-label="Quantity"
      className="w-12 h-full text-center text-xs font-bold font-mono focus:outline-hidden focus:bg-emerald-50/50"
    />
  );
};

export default POSPage;
