import logoUrl from '../assets/logo.png';
import type {
  PharmacySupplier,
  SupplierDailyVoucher,
  SupplierHistorySummary,
  SupplierPaymentItem,
} from '../store/api/supplierApi';
import type { PharmacyInfo } from './printPharmacySlip';

const openHiddenPrintIframe = (html: string) => {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) return;

  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (e) {
        console.error('Print execution error:', e);
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) {
            document.body.removeChild(iframe);
          }
        }, 1200);
      }
    }, 300);
  };

  const img = doc.querySelector('img');
  if (img && !img.complete) {
    img.onload = triggerPrint;
    img.onerror = triggerPrint;
  } else {
    triggerPrint();
  }
};

export const printSupplierVoucher = (
  supplier: PharmacySupplier,
  voucher: SupplierDailyVoucher,
  summary?: SupplierHistorySummary | null,
  pharmacy?: PharmacyInfo | null
) => {
  if (!supplier || !voucher) return;

  const formattedDate = new Date(voucher.date + 'T00:00:00').toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const paymentStatus = voucher.dueAmount <= 0 ? 'PAID' : voucher.paidAmount > 0 ? 'PARTIAL' : 'DUE';

  const itemRowsHtml = voucher.items
    .map((item, idx) => {
      const boxRate = parseFloat(String(item.purchasePricePerBox || 0));
      const total = parseFloat(String(item.totalAmount || 0));
      const paid = parseFloat(String(item.paidAmount || 0));
      const due = parseFloat(String(item.dueAmount || 0));

      return `
      <tr style="${idx % 2 === 1 ? 'background-color: #f8fafc;' : 'background-color: #ffffff;'}">
        <td style="padding: 7px 8px; font-weight: 700; color: #475569; border-bottom: 1px solid #f1f5f9; text-align: center;">
          ${idx + 1}
        </td>
        <td style="padding: 7px 10px; font-weight: 700; color: #0f172a; border-bottom: 1px solid #f1f5f9;">
          ${item.medicineName}
          <span style="font-size: 9.5px; font-weight: 500; color: #64748b; display: block; margin-top: 1px;">
            ${item.generic || ''}${item.batchNo ? ` • Batch: ${item.batchNo}` : ''} • ${item.quantityPerBox}×${item.quantityPerStrip} (${item.totalPieces} ${item.smallestUnit})
          </span>
        </td>
        <td style="padding: 7px 8px; text-align: center; font-weight: 700; color: #0f172a; border-bottom: 1px solid #f1f5f9;">
          ${item.boxQty} ${item.mainPackaging}
        </td>
        <td style="padding: 7px 8px; text-align: right; color: #475569; border-bottom: 1px solid #f1f5f9; font-family: monospace;">
          ৳${boxRate.toFixed(2)}
        </td>
        <td style="padding: 7px 8px; text-align: right; font-weight: 700; color: #0f172a; border-bottom: 1px solid #f1f5f9; font-family: monospace;">
          ৳${total.toFixed(2)}
        </td>
        <td style="padding: 7px 8px; text-align: right; color: #047857; font-weight: 600; border-bottom: 1px solid #f1f5f9; font-family: monospace;">
          ৳${paid.toFixed(2)}
        </td>
        <td style="padding: 7px 10px; text-align: right; font-weight: 800; color: ${due > 0 ? '#e11d48' : '#047857'}; border-bottom: 1px solid #f1f5f9; font-family: monospace;">
          ৳${due.toFixed(2)}
        </td>
      </tr>`;
    })
    .join('');

  const hospitalName = pharmacy?.name || 'Pharmacy';
  const subtitle = 'PHARMACY SUPPLIER PURCHASE & STOCK-IN VOUCHER';
  const outletAddress = pharmacy?.address || '';
  const hotline = [
    pharmacy?.phone ? `Hotline: ${pharmacy.phone}` : '',
    pharmacy?.id ? `Outlet #${pharmacy.id}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Supplier Voucher - ${voucher.voucherNo}</title>
        <meta charset="utf-8" />
        <style>
          @page { size: A4 portrait; margin: 10mm 14mm 10mm 14mm; }
          * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body { margin: 0; padding: 0; font-family: 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a; background: #fff; font-size: 11px; line-height: 1.4; }
          .voucher-wrapper { width: 100%; max-width: 780px; margin: 0 auto; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #cbd5e1; padding-bottom: 10px; margin-bottom: 12px; }
          .brand-left { display: flex; align-items: flex-start; gap: 10px; }
          .logo-img { width: 50px; height: 50px; object-fit: cover; border-radius: 50%; border: 1.5px solid #e2e8f0; }
          .hospital-title { font-size: 18px; font-weight: 900; color: #0f172a; margin: 0; line-height: 1.1; }
          .subtitle { font-size: 9.5px; font-weight: 800; color: #008A3D; letter-spacing: 0.08em; margin: 2px 0 4px 0; text-transform: uppercase; }
          .address-line { font-size: 9.5px; color: #475569; margin: 1px 0; }
          .header-right { text-align: right; }
          .voucher-badge { background: #0f172a; color: #ffffff; font-family: monospace; font-weight: 800; font-size: 12px; padding: 4px 9px; border-radius: 5px; display: inline-block; margin-bottom: 4px; }
          .status-badge { display: inline-block; font-size: 9.5px; font-weight: 800; padding: 2px 9px; border-radius: 99px; background: ${voucher.dueAmount > 0 ? '#ffe4e6' : '#dcfce7'}; color: ${voucher.dueAmount > 0 ? '#be123c' : '#166534'}; text-transform: uppercase; margin-top: 3px; }
          .info-box { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; margin-bottom: 12px; }
          .info-col { display: flex; flex-direction: column; gap: 4px; }
          .info-col-left { border-right: 1px solid #cbd5e1; padding-right: 12px; }
          .info-row { display: flex; justify-content: space-between; font-size: 10.5px; }
          .info-label { color: #64748b; font-weight: 500; }
          .info-value { font-weight: 700; color: #0f172a; text-align: right; }
          .table-container { border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; margin-bottom: 12px; }
          table { width: 100%; border-collapse: collapse; }
          thead tr { background-color: #008A3D; color: #ffffff; }
          th { padding: 8px; font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; text-align: left; }
          .ledger-summary { background: #f8fafc; padding: 10px 14px; border-top: 1px solid #cbd5e1; }
          .ledger-row { display: flex; justify-content: space-between; padding: 3px 0; font-size: 11px; color: #334155; }
          .ledger-grand { display: flex; justify-content: space-between; padding: 6px 0 4px 0; margin-top: 4px; border-top: 1px solid #cbd5e1; font-size: 13px; font-weight: 900; color: #0f172a; }
          .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 34px; text-align: center; }
          .sig-line { width: 165px; border-bottom: 1px solid #64748b; margin: 0 auto 5px auto; }
          .sig-title { font-size: 11px; font-weight: 700; color: #0f172a; margin: 0; }
          .sig-sub { font-size: 9.5px; color: #64748b; margin: 2px 0 0 0; }
          .footer-note { text-align: center; font-size: 9px; color: #64748b; margin-top: 20px; border-top: 1px dashed #e2e8f0; padding-top: 8px; }
        </style>
      </head>
      <body>
        <div class="voucher-wrapper">
          <div class="header">
            <div class="brand-left">
              <img src="${pharmacy?.logoUrl || logoUrl}" alt="Pharmacy Logo" class="logo-img" />
              <div>
                <h1 class="hospital-title">${hospitalName}</h1>
                <div class="subtitle">${subtitle}</div>
                ${outletAddress ? `<p class="address-line">${outletAddress}</p>` : ''}
                ${hotline ? `<p class="address-line">${hotline}</p>` : ''}
              </div>
            </div>
            <div class="header-right">
              <div class="voucher-badge">${voucher.voucherNo}</div>
              <div style="font-size: 10px; color: #475569;">Supply Date: <strong>${formattedDate}</strong></div>
              <div class="status-badge">✓ ${paymentStatus}</div>
            </div>
          </div>

          <div class="info-box">
            <div class="info-col info-col-left">
              <div class="info-row">
                <span class="info-label">Supplier / Company:</span>
                <span class="info-value" style="color: #008A3D;">${supplier.companyName}</span>
              </div>
              <div class="info-row">
                <span class="info-label">ASM / Representative:</span>
                <span class="info-value">${supplier.contactPerson || 'N/A'}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Supplier Phone:</span>
                <span class="info-value" style="font-family: monospace;">${supplier.phone}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Depot Address:</span>
                <span class="info-value">${supplier.address || 'N/A'}</span>
              </div>
            </div>

            <div class="info-col">
              <div class="info-row">
                <span class="info-label">Supply Date:</span>
                <span class="info-value">${formattedDate}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Medicines Received:</span>
                <span class="info-value">${voucher.itemsCount} Item(s) (${voucher.totalBoxes} Box)</span>
              </div>
              <div class="info-row">
                <span class="info-label">Day Payment Status:</span>
                <span class="info-value" style="color: ${voucher.dueAmount > 0 ? '#e11d48' : '#008A3D'};">${paymentStatus}</span>
              </div>
              ${summary ? `
              <div class="info-row">
                <span class="info-label">Supplier Total Overall Due:</span>
                <span class="info-value" style="font-family: monospace; color: ${summary.totalDue > 0 ? '#e11d48' : '#047857'};">৳${summary.totalDue.toFixed(2)}</span>
              </div>` : ''}
            </div>
          </div>

          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th style="width: 28px; text-align: center;">#</th>
                  <th>Medicine Description & Packaging</th>
                  <th style="width: 75px; text-align: center;">Qty</th>
                  <th style="width: 75px; text-align: right;">Box Rate</th>
                  <th style="width: 80px; text-align: right;">Total Bill</th>
                  <th style="width: 75px; text-align: right;">Paid</th>
                  <th style="width: 80px; text-align: right;">Due (BDT)</th>
                </tr>
              </thead>
              <tbody>
                ${itemRowsHtml}
              </tbody>
            </table>

            <div class="ledger-summary">
              <div class="ledger-grand">
                <span>Day Total Purchase Amount:</span>
                <span style="font-family: monospace; color: #008A3D;">৳${voucher.totalAmount.toFixed(2)}</span>
              </div>
              <div class="ledger-row">
                <span>Total Paid Against This Day:</span>
                <span style="font-family: monospace; font-weight: 700; color: #047857;">৳${voucher.paidAmount.toFixed(2)}</span>
              </div>
              <div class="ledger-row" style="border-top: 1px solid #cbd5e1; padding-top: 6px; margin-top: 4px;">
                <span style="font-weight: 700;">Remaining Due For ${formattedDate}:</span>
                <span style="font-family: monospace; font-weight: 800; color: ${voucher.dueAmount > 0 ? '#e11d48' : '#047857'};">
                  ৳${voucher.dueAmount.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          <div class="signatures">
            <div>
              <div class="sig-line"></div>
              <p class="sig-title">Pharmacy In-Charge / Receiver</p>
              <p class="sig-sub">${pharmacy?.name || 'Pharmacy'}</p>
            </div>
            <div>
              <div class="sig-line"></div>
              <p class="sig-title">Supplier ASM / Delivery Representative</p>
              <p class="sig-sub">${supplier.companyName}</p>
            </div>
          </div>

          <p class="footer-note">
            This is an official computer-generated stock-in & supplier purchase voucher of ${pharmacy?.name || 'Pharmacy'}.
          </p>
        </div>
      </body>
    </html>
  `;

  openHiddenPrintIframe(html);
};

export const printSupplierPaymentReceipt = (
  supplier: PharmacySupplier,
  payment: SupplierPaymentItem,
  summary?: SupplierHistorySummary | null,
  pharmacy?: PharmacyInfo | null
) => {
  if (!supplier || !payment) return;

  const formattedDate = new Date(payment.paymentDate + 'T00:00:00').toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const amountNum = parseFloat(String(payment.amount || 0));

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Payment Receipt - ${payment.receiptNo}</title>
        <meta charset="utf-8" />
        <style>
          @page { size: A4 portrait; margin: 12mm 16mm; }
          * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body { margin: 0; padding: 0; font-family: 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a; font-size: 12px; }
          .wrapper { max-width: 720px; margin: 0 auto; border: 1.5px solid #cbd5e1; border-radius: 12px; padding: 20px; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #cbd5e1; padding-bottom: 12px; margin-bottom: 16px; }
          .brand { display: flex; align-items: center; gap: 12px; }
          .logo { width: 50px; height: 50px; border-radius: 50%; border: 1px solid #e2e8f0; object-fit: cover; }
          .amount-box { background: #ecfdf5; border: 1.5px solid #10b981; border-radius: 10px; padding: 14px 18px; display: flex; justify-content: space-between; align-items: center; margin: 16px 0; }
          .row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dashed #e2e8f0; }
          .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 44px; text-align: center; }
          .sig-line { width: 165px; border-bottom: 1px solid #64748b; margin: 0 auto 5px auto; }
        </style>
      </head>
      <body>
        <div class="wrapper">
          <div class="header">
            <div class="brand">
              <img src="${pharmacy?.logoUrl || logoUrl}" alt="Logo" class="logo" />
              <div>
                <h2 style="margin:0; font-size:18px; font-weight:900;">${pharmacy?.name || 'Pharmacy'}</h2>
                <div style="font-size:10px; font-weight:800; color:#008A3D;">SUPPLIER DUE PAYMENT RECEIPT</div>
                ${pharmacy?.address ? `<div style="font-size:9.5px; color:#475569; margin-top:2px;">${pharmacy.address}</div>` : ''}
                ${pharmacy?.phone ? `<div style="font-size:9.5px; color:#475569;">Phone: ${pharmacy.phone}</div>` : ''}
                <div style="font-size:10px; color:#64748b;">${pharmacy?.address || 'Banani, Dhaka-1213'} | #${pharmacy?.id || '1001'}</div>
              </div>
            </div>
            <div style="text-align:right;">
              <div style="background:#0f172a; color:#fff; padding:4px 10px; border-radius:6px; font-family:monospace; font-weight:800;">${payment.receiptNo}</div>
              <div style="font-size:10px; color:#475569; margin-top:4px;">Date: <strong>${formattedDate}</strong></div>
            </div>
          </div>

          <div class="row"><span style="color:#64748b;">Paid To Supplier:</span><strong>${supplier.companyName}</strong></div>
          <div class="row"><span style="color:#64748b;">ASM / Representative:</span><span>${supplier.contactPerson || 'N/A'} (${supplier.phone})</span></div>
          <div class="row"><span style="color:#64748b;">Payment Method:</span><strong>${payment.paymentMethod}</strong></div>
          <div class="row"><span style="color:#64748b;">Reference Note:</span><span>${payment.note || 'Supplier due settlement'}</span></div>

          <div class="amount-box">
            <span style="font-weight:800; color:#065f46; text-transform:uppercase;">Paid Amount:</span>
            <span style="font-size:22px; font-weight:900; font-family:monospace; color:#047857;">৳${amountNum.toFixed(2)}</span>
          </div>

          ${summary ? `
          <div class="row"><span style="color:#64748b;">Total Lifetime Purchase:</span><span style="font-family:monospace;">৳${summary.totalBilled.toFixed(2)}</span></div>
          <div class="row"><span style="color:#64748b;">Total Lifetime Paid:</span><span style="font-family:monospace; color:#047857; font-weight:700;">৳${summary.totalPaid.toFixed(2)}</span></div>
          <div class="row" style="border-bottom:none;"><span style="color:#64748b; font-weight:700;">Remaining Balance Due:</span><strong style="font-family:monospace; color:${summary.totalDue > 0 ? '#e11d48' : '#047857'};">৳${summary.totalDue.toFixed(2)}</strong></div>
          ` : ''}

          <div class="signatures">
            <div>
              <div class="sig-line"></div>
              <div style="font-weight:700;">Authorized Pharmacy Cashier</div>
            </div>
            <div>
              <div class="sig-line"></div>
              <div style="font-weight:700;">Supplier Representative Signature</div>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;

  openHiddenPrintIframe(html);
};
