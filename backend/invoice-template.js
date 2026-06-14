const fs = require('fs');
const path = require('path');

const COMPANY = {
  name: 'KIRTI TRADERS',
  gst: '27AMPPM5139B1ZZ',
  address: 'Sudam sadan, Kongaon 421311',
  phone: '9270800135'
};

const escapeHtml = value => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

const money = value => `₹${Number(value || 0).toFixed(2)}`;

const logoDataUrl = () => {
  const logoPath = path.join(__dirname, '..', 'logo.png');
  if (!fs.existsSync(logoPath)) return '';
  return `data:image/png;base64,${fs.readFileSync(logoPath).toString('base64')}`;
};

const invoiceHtml = invoice => {
  const logo = logoDataUrl();
  const rows = (invoice.items || []).map(item => `
    <tr>
      <td>${escapeHtml(item.description)}</td>
      <td class="center">${escapeHtml(item.quantity)}</td>
      <td class="center">${escapeHtml(item.unit || 'kg')}</td>
      <td class="right">${money(item.unit_price)}</td>
      <td class="right">${money(item.amount)}</td>
    </tr>
  `).join('');

  return `<!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        @page { size: A4; margin: 0; }
        * { box-sizing: border-box; }
        body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #000; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .invoice-print { padding: 0; background: white; min-height: 100%; position: relative; width: 100%; color: black; }
        .watermark-img { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 500px; opacity: 0.12; pointer-events: none; z-index: -1; }
        table { width: 100%; border-collapse: collapse; }
        .page-header-space { height: 180px; }
        .page-footer-space { height: 100px; }
        .page-header { position: fixed; top: 0; width: 100%; background: #ffd600; border-bottom: 5px solid #1a237e; z-index: 10; }
        .page-footer { position: fixed; bottom: 0; width: 100%; background: #ffd600; border-top: 5px solid #1a237e; z-index: 10; }
        .invoice-brand { display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 18px 40px; }
        .invoice-brand-logo { width: 130px; height: 90px; object-fit: contain; flex: 0 0 130px; }
        .company-info { text-align: left; }
        .company-info h1 { margin: 0; color: #1a237e; font-size: 28px; letter-spacing: 1px; }
        .company-info p { margin: 2px 0; font-size: 13px; }
        .company-info .gst { margin: 3px 0; font-weight: bold; font-size: 14px; }
        .content-body { padding: 20px 40px; position: relative; z-index: 1; }
        .bill-top { display: flex; justify-content: space-between; margin-bottom: 30px; }
        .bill-to h3 { color: #1a237e; margin: 0 0 5px; border-bottom: 2px solid #ffd600; display: inline-block; font-size: 18px; }
        .bill-to p, .invoice-meta p { margin: 2px 0; font-size: 14px; }
        .buyer-name { font-weight: bold; font-size: 16px !important; margin: 5px 0 !important; }
        .invoice-meta { text-align: right; }
        .invoice-meta h2 { color: #1a237e; margin: 0; font-size: 24px; }
        .invoice-id { font-size: 18px !important; font-weight: bold; margin: 5px 0 !important; }
        .items-table { border: 1px solid #ddd; }
        .items-table th { padding: 12px; background: #1a237e; color: white; border: 1px solid #1a237e; font-size: 13px; }
        .items-table td { padding: 10px; border: 1px solid #ddd; font-size: 13px; }
        .left { text-align: left; } .center { text-align: center; } .right { text-align: right; }
        .bottom-section { display: flex; justify-content: space-between; margin-top: 30px; }
        .terms { width: 50%; font-size: 11px; color: #444; }
        .terms p { font-weight: bold; text-decoration: underline; margin: 0 0 5px; }
        .terms ol { padding-left: 15px; margin: 5px 0; }
        .totals { width: 40%; font-size: 14px; }
        .total-row { display: flex; justify-content: space-between; padding: 5px 0; }
        .grand-total { display: flex; justify-content: space-between; padding: 10px 0; border-top: 2px solid #1a237e; margin-top: 5px; font-weight: bold; font-size: 18px; color: #1a237e; }
        .signatory { margin-top: 40px; text-align: center; }
        .sign-space { height: 40px; }
        .signatory p { margin: 0; font-weight: bold; font-size: 12px; }
        .signatory small { font-size: 10px; }
        .footer-content { padding: 15px 40px; text-align: center; }
        .footer-content p { margin: 0; }
        .footer-content .thanks { font-weight: bold; }
        .footer-content .note { font-size: 10px; }
      </style>
    </head>
    <body>
      <div class="invoice-print">
        ${logo ? `<img src="${logo}" class="watermark-img" alt="" />` : ''}
        <div class="page-header">
          <div class="invoice-brand">
            <div class="company-info">
              <h1>${escapeHtml(COMPANY.name)}</h1>
              <p class="gst">GSTIN: ${escapeHtml(COMPANY.gst)}</p>
              <p>${escapeHtml(COMPANY.address)}</p>
              <p>Phone: ${escapeHtml(COMPANY.phone)}</p>
            </div>
            ${logo ? `<img src="${logo}" alt="Logo" class="invoice-brand-logo" />` : ''}
          </div>
        </div>
        <div class="page-footer">
          <div class="footer-content">
            <p class="thanks">Thank you for your business!</p>
            <p class="note">This is a computer-generated invoice and does not require a physical signature.</p>
          </div>
        </div>
        <table>
          <thead><tr><td><div class="page-header-space"></div></td></tr></thead>
          <tbody><tr><td><div class="content-body">
            <div class="bill-top">
              <div class="bill-to">
                <h3>BILL TO</h3>
                <p class="buyer-name">${escapeHtml(invoice.buyer_name || invoice.name || '')}</p>
                <p>GSTIN: ${escapeHtml(invoice.buyer_gst || invoice.gst_id || 'N/A')}</p>
                <p>${escapeHtml(invoice.address || '')}</p>
                <p>Contact: ${escapeHtml(invoice.contact || '')}</p>
                ${invoice.email ? `<p>Email: ${escapeHtml(invoice.email)}</p>` : ''}
              </div>
              <div class="invoice-meta">
                <h2>TAX INVOICE</h2>
                <p class="invoice-id">#${escapeHtml(invoice.invoice_id)}</p>
                <p>Date: ${new Date(invoice.date).toLocaleDateString('en-IN')}</p>
              </div>
            </div>
            <table class="items-table">
              <thead><tr><th class="left">Description</th><th class="center" style="width:80px;">Qty</th><th class="center" style="width:60px;">Unit</th><th class="right" style="width:120px;">Rate</th><th class="right" style="width:120px;">Amount</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
            <div class="bottom-section">
              <div class="terms">
                <p>Terms & Conditions:</p>
                <ol><li>Goods once sold will not be taken back or exchanged.</li><li>Interest @18% p.a. will be charged if payment is not made within due date.</li><li>Our responsibility ceases as soon as goods leave our premises.</li><li>Subject to local jurisdiction.</li></ol>
              </div>
              <div class="totals">
                <div class="total-row"><span>Subtotal:</span><span>${money(invoice.subtotal)}</span></div>
                <div class="total-row"><span>GST (${escapeHtml(invoice.tax_rate)}%):</span><span>${money(invoice.tax_amount)}</span></div>
                <div class="grand-total"><span>GRAND TOTAL:</span><span>${money(invoice.total_amount)}</span></div>
                <div class="signatory"><div class="sign-space"></div><p>Authorized Signatory</p><small>For ${escapeHtml(COMPANY.name)}</small></div>
              </div>
            </div>
          </div></td></tr></tbody>
          <tfoot><tr><td><div class="page-footer-space"></div></td></tr></tfoot>
        </table>
      </div>
    </body>
  </html>`;
};

module.exports = { COMPANY, invoiceHtml };
