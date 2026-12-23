import logoUrl from '../assets/logo.png';
import { billDiscounts, type PrintPharmacyInvoiceData, type PharmacyInfo } from './printPharmacySlip';

/**
 * Receipt for a POS / thermal printer (80mm or 58mm roll).
 * Black on white only, with dashed lines, like a shop cash memo.
 */

export type ReceiptPaper = '80' | '58';
const PAPER_KEY = 'netro_pharmacy_receipt_paper';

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

export const printPharmacySlip = (
  invoice: PrintPharmacyInvoiceData,
  pharmacy?: PharmacyInfo | null,
  paper: ReceiptPaper = getReceiptPaper()
) => {
  if (!invoice) return;

  const items = Array.isArray(invoice.items) ? invoice.items : [];
  const subtotal = num(invoice.subtotal);
  const discount = num(invoice.discountAmount);
  const total = num(invoice.grandTotal);
  const paid = hasValue(invoice.paidAmount) ? num(invoice.paidAmount) : total;
  const due = hasValue(invoice.dueAmount) ? num(invoice.dueAmount) : Math.max(0, total - paid);
  const cash = hasValue(invoice.cashReceived) ? num(invoice.cashReceived) : null;
  const change = hasValue(invoice.changeAmount) ? num(invoice.changeAmount) : cash !== null ? Math.max(0, cash - paid) : null;
  const qtyTotal = items.reduce((a, i) => a + (num(i.quantity) || 1), 0);

  const when = invoice.createdAt ? new Date(invoice.createdAt) : new Date();
  const date = when.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const time = when.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  const shopName = pharmacy?.name || 'Netro Adhunik Chokkhu Hospital Pharmacy';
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
          <td class="muted">${unit}</td>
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
  @page { size: ${paper}mm auto; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: #fff; }
  body {
    width: ${paper}mm;
    padding: ${narrow ? '2mm 2.5mm 4mm' : '3mm 4mm 5mm'};
    color: #000;
    font-family: 'Segoe UI', Arial, 'Noto Sans Bengali', sans-serif;
    font-size: ${narrow ? '10.5px' : '12px'};
    line-height: 1.32;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .num, .amt { font-family: 'Consolas', 'Courier New', monospace; }
  .center { text-align: center; }
  .logo { width: ${narrow ? '38px' : '48px'}; height: ${narrow ? '38px' : '48px'}; filter: grayscale(1) contrast(1.35); display: block; margin: 0 auto 3px; }
  .shop { font-size: ${narrow ? '12.5px' : '15px'}; font-weight: 800; text-transform: uppercase; letter-spacing: .02em; line-height: 1.15; }
  .sub { font-size: ${narrow ? '9.5px' : '10.5px'}; }
  .tag {
    display: inline-block; margin: 5px 0 4px; padding: 2px 10px;
    background: #000; color: #fff; font-weight: 800; letter-spacing: .18em; font-size: ${narrow ? '10px' : '11px'};
    border-radius: 2px;
  }
  .dash { border-top: 1px dashed #000; margin: 5px 0; }
  .double { border-top: 3px double #000; margin: 5px 0; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 1px 0; vertical-align: top; }
  .r { text-align: right; white-space: nowrap; }
  .b { font-weight: 700; }
  .muted { color: #000; opacity: .75; }
  .info td { font-size: ${narrow ? '10px' : '11px'}; padding: 0.5px 0; }
  .info td:first-child { white-space: nowrap; padding-right: 6px; width: 1%; }
  .info td:last-child { text-align: right; font-weight: 700; word-break: break-word; white-space: normal; }
  .totals td { font-size: ${narrow ? '10.5px' : '12px'}; }
  .totals td.r { font-family: 'Consolas', 'Courier New', monospace; font-weight: 600; }
  .item-line td.r, .item-disc td.r { font-family: 'Consolas', 'Courier New', monospace; }
  .head td { font-weight: 800; font-size: ${narrow ? '9.5px' : '10.5px'}; text-transform: uppercase; border-bottom: 1px solid #000; padding-bottom: 2px; }
  .item-name td { font-weight: 700; padding-top: 4px; font-size: ${narrow ? '10.5px' : '11.5px'}; }
  .generic { font-weight: 400; font-size: ${narrow ? '9px' : '10px'}; }
  .item-line td { font-size: ${narrow ? '10px' : '11.5px'}; }
  .item-disc td { font-size: ${narrow ? '9.5px' : '10.5px'}; font-style: italic; }
  .note { font-size: ${narrow ? '9.5px' : '10.5px'}; font-style: italic; padding: 1px 0 3px; }
  .grand td.r { font-family: 'Consolas', 'Courier New', monospace; }
  .grand td { font-size: ${narrow ? '14px' : '17px'}; font-weight: 900; padding: 3px 0; }
  .due td { font-weight: 900; font-size: ${narrow ? '12px' : '13.5px'}; }
  .change td { font-weight: 800; font-size: ${narrow ? '12px' : '13.5px'}; }
  .stamp {
    display: inline-block; border: 2px solid #000; padding: 1px 10px; margin-top: 4px;
    font-weight: 900; letter-spacing: .15em; font-size: ${narrow ? '11px' : '12.5px'};
  }
  .thanks { font-weight: 800; font-size: ${narrow ? '11.5px' : '13px'}; margin-top: 4px; }
  .small { font-size: ${narrow ? '8.5px' : '9.5px'}; }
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
    ${billDiscounts(invoice).map((d) => row(d.label, `-${tk(d.amount)}`)).join('')}
  </table>
  ${discount > 0.004 && invoice.discountNote ? `<div class="note">Note: ${esc(invoice.discountNote)}</div>` : ''}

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
    img.addEventListener('load', () => setTimeout(doPrint, 50));
    img.addEventListener('error', () => setTimeout(doPrint, 50));
    setTimeout(doPrint, 1500);
  } else {
    setTimeout(doPrint, 150);
  }
};
