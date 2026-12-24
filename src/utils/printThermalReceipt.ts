import logoUrl from '../assets/logo.png';
import { type PrintPharmacyInvoiceData, type PharmacyInfo } from './printPharmacySlip';

/**
 * Receipt for a POS / thermal printer (80mm or 58mm roll).
 * Black on white only, with dashed lines, like a shop cash memo.
 *
 * Made for the Rongta RP335: 203 dpi, prints 72mm on an 80mm roll (48mm on 58mm).
 * The page size is left to the printer driver on purpose. When a page sets its own size,
 * Chrome shrinks it and centres it on the driver's paper, which makes small text and a
 * long blank feed. The receipt is a centred column instead, so it stays inside the
 * printable area whether the driver reports its paper as 80mm or 72mm wide.
 */

export type ReceiptPaper = '80' | '58';
const PAPER_KEY = 'netro_pharmacy_receipt_paper';
/** width of the receipt in mm: the printable width with 1mm kept free on each side */
const PRINT_WIDTH: Record<ReceiptPaper, number> = { '80': 70, '58': 46 };

export const getReceiptPaper = (): ReceiptPaper => {
  try {
    return localStorage.getItem(PAPER_KEY) === '58' ? '58' : '80';
  } catch {
    return '80';
  }
};

export const setReceiptPaper = (paper: ReceiptPaper) => {
  try {
    localStorage.setItem(PAPER_KEY, paper);
  } catch {
    /* ignore */
  }
};

const esc = (v?: string | number | null) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

const num = (v: unknown) => {
  const n = parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : 0;
};
const hasValue = (v: unknown) => v !== undefined && v !== null && v !== '';
const tk = (v: number) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Prints a page from a hidden frame, so the POS screen itself is never on the paper */
const printHtml = (html: string) => {
  const iframe = document.createElement('iframe');
  Object.assign(iframe.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0', visibility: 'hidden' });
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) return;
  doc.open();
  doc.write(html);
  doc.close();

  let printed = false;
  const doPrint = () => {
    if (printed) return;
    printed = true;
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.parentNode && document.body.removeChild(iframe), 1500);
  };
  // wait for the logo so it is on the paper, but never wait forever
  const img = doc.querySelector('img');
  if (img && !img.complete) {
    img.addEventListener('load', () => setTimeout(doPrint, 80));
    img.addEventListener('error', () => setTimeout(doPrint, 50));
    setTimeout(doPrint, 2500);
  } else {
    setTimeout(doPrint, 150);
  }
};

export const printPharmacySlip = (
  invoice: PrintPharmacyInvoiceData,
  pharmacy?: PharmacyInfo | null,
  paper: ReceiptPaper = getReceiptPaper()
) => {
  if (!invoice) return;

  const items = Array.isArray(invoice.items) ? invoice.items : [];
  const grossFromItems = items.reduce((a, i) => a + (num(i.quantity) || 1) * num(i.unitPrice), 0);
  const lineDiscTotal = items.reduce((a, i) => {
    const qty = num(i.quantity) || 1;
    const rate = num(i.unitPrice);
    const gross = qty * rate;
    const lineTotal = hasValue(i.totalPrice) ? num(i.totalPrice) : hasValue(i.finalAmount) ? num(i.finalAmount) : gross;
    return a + Math.max(0, gross - lineTotal);
  }, 0);
  const subtotal = Math.max(num(invoice.subtotal), grossFromItems);
  const total = num(invoice.grandTotal);
  const rawDiscount = num(invoice.discountAmount);
  const totalDiscount = rawDiscount > 0.004 ? rawDiscount : Math.max(0, subtotal - total);
  const memberDisc = num(invoice.memberDiscount);
  const pointsDisc = num(invoice.pointsDiscount);
  const extraBillDisc = Math.max(0, Number((totalDiscount - memberDisc - pointsDisc - lineDiscTotal).toFixed(2)));
  const pctLabel = (disc: number, base: number) => {
    if (disc <= 0.004 || base <= 0.004) return '';
    const pct = Math.round((disc / base) * 1000) / 10;
    return pct > 0 && pct <= 100 ? ` (${Number.isInteger(pct) ? pct : pct.toFixed(1)}%)` : '';
  };
  const discRows: { label: string; amount: number }[] = [
    ...(lineDiscTotal > 0.004 ? [{ label: `Item discount${pctLabel(lineDiscTotal, subtotal)}`, amount: lineDiscTotal }] : []),
    ...(memberDisc > 0.004 ? [{ label: `Member discount${pctLabel(memberDisc, subtotal)}`, amount: memberDisc }] : []),
    ...(extraBillDisc > 0.004 ? [{ label: `Discount${pctLabel(extraBillDisc, Math.max(0, subtotal - lineDiscTotal))}`, amount: extraBillDisc }] : []),
    ...(pointsDisc > 0.004 ? [{ label: `Points used (${invoice.pointsUsed || 0})`, amount: pointsDisc }] : []),
  ];
  const paid = hasValue(invoice.paidAmount) ? num(invoice.paidAmount) : total;
  const due = hasValue(invoice.dueAmount) ? num(invoice.dueAmount) : Math.max(0, total - paid);
  const cash = hasValue(invoice.cashReceived) ? num(invoice.cashReceived) : null;
  const change = hasValue(invoice.changeAmount) ? num(invoice.changeAmount) : cash !== null ? Math.max(0, cash - paid) : null;
  const qtyTotal = items.reduce((a, i) => a + (num(i.quantity) || 1), 0);

  const when = invoice.createdAt ? new Date(invoice.createdAt) : new Date();
  const date = when.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const time = when.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  const shopName = pharmacy?.name || 'Pharmacy';
  const walkIn = !invoice.phone || invoice.phone === '01700000000';
  const narrow = paper === '58';

  const itemRows = items
    .map((item, idx) => {
      const qty = num(item.quantity) || 1;
      const rate = num(item.unitPrice);
      const gross = qty * rate;
      const lineTotal = hasValue(item.totalPrice) ? num(item.totalPrice) : hasValue(item.finalAmount) ? num(item.finalAmount) : gross;
      const lineDisc = Math.max(0, gross - lineTotal);
      const unit = item.unitType === 'strip' ? 'strip' : 'pc';
      return `
        <tr class="item-name"><td colspan="4">${idx + 1}. ${esc(item.name)}${item.generic && !narrow ? ` <span class="generic">(${esc(item.generic)})</span>` : ''}</td></tr>
        <tr class="item-line">
          <td>${unit}</td>
          <td class="r">${qty}</td>
          <td class="r">${tk(rate)}</td>
          <td class="r b">${tk(lineTotal)}</td>
        </tr>
        ${lineDisc > 0.004 ? `<tr class="item-disc"><td colspan="3">less discount</td><td class="r">-${tk(lineDisc)}</td></tr>` : ''}`;
    })
    .join('');

  const row = (label: string, value: string, cls = '') => `<tr class="${cls}"><td>${label}</td><td class="r">${value}</td></tr>`;

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Receipt ${esc(invoice.invoiceNo)}</title>
<style>
  @page { margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: #fff; }
  body {
    width: 100%;
    max-width: ${PRINT_WIDTH[paper]}mm;
    margin: 0 auto;
    padding: 2mm 0 4mm;
    color: #000;
    font-family: 'Segoe UI', Arial, 'Nirmala UI', 'Noto Sans Bengali', Vrinda, sans-serif;
    font-size: ${narrow ? '10.5px' : '12px'};
    line-height: 1.32;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .num, .amt { font-family: 'Consolas', 'Courier New', 'Nirmala UI', 'Noto Sans Bengali', monospace; }
  .center { text-align: center; }
  .logo { width: ${narrow ? '38px' : '48px'}; height: ${narrow ? '38px' : '48px'}; object-fit: contain; filter: grayscale(1) contrast(1.35); display: block; margin: 0 auto 3px; }
  .shop { font-size: ${narrow ? '12.5px' : '15px'}; font-weight: 800; text-transform: uppercase; letter-spacing: .02em; line-height: 1.25; }
  .sub { font-size: ${narrow ? '10px' : '11px'}; }
  .tag {
    display: inline-block; margin: 5px 0 4px; padding: 2px 10px;
    background: #000; color: #fff; font-weight: 800; letter-spacing: .18em; font-size: ${narrow ? '10px' : '11px'};
    border-radius: 2px;
  }
  .dash { border-top: 1px dashed #000; margin: 5px 0; }
  .double { border-top: 3px double #000; margin: 5px 0; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 1px 0; vertical-align: top; }
  .shop, .sub, .note, .item-name td, .info td:last-child { overflow-wrap: anywhere; }
  tr, .center { break-inside: avoid; }
  .item-name { break-after: avoid; }
  .item-disc { break-before: avoid; }
  .r { text-align: right; white-space: nowrap; }
  .b { font-weight: 700; }
  .info td { font-size: ${narrow ? '10px' : '11px'}; padding: 0.5px 0; }
  .info td:first-child { white-space: nowrap; padding-right: 6px; width: 1%; }
  .info td:last-child { text-align: right; font-weight: 700; word-break: break-word; white-space: normal; }
  .totals td { font-size: ${narrow ? '10.5px' : '12px'}; }
  .totals td.r { font-family: 'Consolas', 'Courier New', 'Nirmala UI', 'Noto Sans Bengali', monospace; font-weight: 600; }
  .item-line td.r, .item-disc td.r { font-family: 'Consolas', 'Courier New', 'Nirmala UI', 'Noto Sans Bengali', monospace; }
  .head td { font-weight: 800; font-size: ${narrow ? '9.5px' : '10.5px'}; text-transform: uppercase; border-bottom: 1px solid #000; padding-bottom: 2px; }
  .item-name td { font-weight: 700; padding-top: 4px; font-size: ${narrow ? '10.5px' : '11.5px'}; }
  .generic { font-weight: 400; font-size: 10.5px; }
  .item-line td { font-size: ${narrow ? '10px' : '11.5px'}; }
  .item-disc td { font-size: ${narrow ? '9.5px' : '10.5px'}; font-style: italic; }
  .note { font-size: ${narrow ? '9.5px' : '10.5px'}; font-style: italic; padding: 1px 0 3px; }
  .grand td.r { font-family: 'Consolas', 'Courier New', 'Nirmala UI', 'Noto Sans Bengali', monospace; }
  .grand td { font-size: ${narrow ? '14px' : '17px'}; font-weight: 900; padding: 3px 0; }
  .due td { font-weight: 900; font-size: ${narrow ? '12px' : '13.5px'}; }
  .change td { font-weight: 800; font-size: ${narrow ? '12px' : '13.5px'}; }
  .stamp {
    display: inline-block; border: 2px solid #000; padding: 1px 10px; margin-top: 4px;
    font-weight: 900; letter-spacing: .15em; font-size: ${narrow ? '11px' : '12.5px'};
  }
  .thanks { font-weight: 800; font-size: ${narrow ? '11.5px' : '13px'}; margin-top: 4px; }
  .small { font-size: ${narrow ? '9.5px' : '10.5px'}; }
</style>
</head>
<body>
  <div class="center">
    <img class="logo" src="${esc(new URL(pharmacy?.logoUrl || logoUrl, window.location.href).href)}" alt="" />
    <div class="shop">${esc(shopName)}</div>
    ${pharmacy?.address ? `<div class="sub">${esc(pharmacy.address)}</div>` : ''}
    ${pharmacy?.phone ? `<div class="sub">Phone: ${esc(pharmacy.phone)}</div>` : ''}
    <div class="tag">CASH MEMO</div>
  </div>

  <table class="info">
    ${row('Invoice', `<span class="num">${esc(invoice.invoiceNo)}</span>`)}
    ${row('Date', `${esc(date)}, ${esc(time)}`)}
    ${row('Patient', esc(invoice.customerName || 'Walk-in Patient'))}
    ${walkIn ? '' : row('Phone', `<span class="num">${esc(invoice.phone)}</span>`)}
    ${invoice.memberId ? row('Patient ID', `<span class="num">${esc(invoice.memberId)}</span>`) : ''}
    ${invoice.sellerName ? row('Served by', esc(invoice.sellerName)) : ''}
  </table>

  <div class="dash"></div>

  <table>
    <tr class="head"><td>Item</td><td class="r">Qty</td><td class="r">Rate</td><td class="r">Total</td></tr>
    ${itemRows}
  </table>

  <div class="dash"></div>

  <table class="totals">
    ${row(`Subtotal <span class="small">(${items.length} item${items.length === 1 ? '' : 's'}, ${qtyTotal} qty)</span>`, tk(subtotal))}
    ${discRows.map((d) => row(d.label, `-${tk(d.amount)}`)).join('')}
    ${discRows.length > 1 && totalDiscount > 0.004 ? row(`Total discount${pctLabel(totalDiscount, subtotal)}`, `-${tk(totalDiscount)}`, 'b') : ''}
  </table>

  <div class="double"></div>
  <table>${row('NET TOTAL', `৳${tk(total)}`, 'grand')}</table>
  <div class="double"></div>

  <table class="totals">
    ${row(`Paid${invoice.paymentMethod ? ` <span class="small">(${esc(invoice.paymentMethod)})</span>` : ''}`, tk(paid))}
    ${cash !== null ? row('Cash received', tk(cash)) : ''}
    ${change !== null && change > 0.004 ? row('Change returned', tk(change), 'change') : ''}
    ${due > 0.004 ? row('DUE (বাকি)', tk(due), 'due') : ''}
    ${num(invoice.pointsEarned) > 0 ? row('Points earned', `+${invoice.pointsEarned}`) : ''}
    ${num(invoice.pointsPending) > 0 ? row('Points after due is paid', `${invoice.pointsPending}`) : ''}
  </table>

  <div class="center">
    <div class="stamp">${due > 0.004 ? (paid > 0.004 ? 'PARTLY PAID' : 'DUE') : 'PAID'}</div>
  </div>

  <div class="dash"></div>
  <div class="center">
    <div class="thanks">Thank you! Get well soon.</div>
    <div class="small">Please check your medicines before leaving the counter.</div>
    <div class="small">Keep this receipt for any return or exchange.</div>
  </div>
</body>
</html>`;

  printHtml(html);
};

/** A short slip to check the printer: both edges, darkness, Bangla text and the cutter */
export const printTestReceipt = (pharmacy?: PharmacyInfo | null, paper: ReceiptPaper = getReceiptPaper()) => {
  const width = PRINT_WIDTH[paper];
  const marks = Array.from({ length: width / 10 + 1 }, (_, i) => `<i style="left:${i * 10}mm"></i>`).join('');
  printHtml(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Printer test</title>
<style>
  @page { margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 100%; max-width: ${width}mm; margin: 0 auto; padding: 2mm 0 4mm;
    color: #000; background: #fff; text-align: center;
    font: 12px/1.35 'Segoe UI', Arial, 'Nirmala UI', 'Noto Sans Bengali', Vrinda, sans-serif;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .logo { width: 42px; height: 42px; object-fit: contain; filter: grayscale(1) contrast(1.35); display: block; margin: 0 auto 3px; }
  .edges { display: flex; justify-content: space-between; border: solid #000; border-width: 0 2px; padding: 3px 4px; margin: 6px 0; font-weight: 700; }
  .ruler { position: relative; height: 4mm; border-top: 1px solid #000; overflow: hidden; }
  .ruler i { position: absolute; top: 0; height: 3mm; border-left: 1px solid #000; }
  .ruler i:last-child { margin-left: -1px; }
  .bn { font-size: 14px; font-weight: 700; }
  .small { font-size: 10.5px; }
</style>
</head>
<body>
  <b>PRINTER TEST (${paper}mm)</b>
  <img class="logo" src="${esc(new URL(pharmacy?.logoUrl || logoUrl, window.location.href).href)}" alt="" />
  <div><b>${esc(pharmacy?.name || 'Pharmacy')}</b></div>
  ${pharmacy?.address ? `<div class="small">${esc(pharmacy.address)}</div>` : ''}
  ${pharmacy?.phone ? `<div class="small">Phone: ${esc(pharmacy.phone)}</div>` : ''}
  <div class="edges"><span>LEFT</span><span>RIGHT</span></div>
  <div class="ruler">${marks}</div>
  <div class="small">Both side lines must be visible. The ruler is ${width}mm long, one mark every 10mm.</div>
  <div class="bn">বাংলা লেখা পরীক্ষা: প্রেসক্রিপশন, চক্ষু, বাকি ৳১২৩</div>
  <div class="small">Small text 0123456789 ৳1,250.00</div>
</body>
</html>`);
};
