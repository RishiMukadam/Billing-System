const puppeteer = require('puppeteer');
const { invoiceHtml } = require('./invoice-template');

async function generateInvoicePdf(invoice) {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await browser.newPage();
    await page.setContent(invoiceHtml(invoice), { waitUntil: 'networkidle0' });
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' }
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}

module.exports = { generateInvoicePdf };
