require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const nodemailer = require('nodemailer');
const { z } = require('zod');
const { generateInvoicePdf } = require('./invoice-pdf');

const app = express();
const PORT = process.env.PORT || 5000;

// Supabase Configuration
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://ygkqlfdwpuqfcsvvsxat.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_KEY || 'sb_publishable_1lQJKmrv7ghXn19XTGBBBA_p_dqfk4M';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

const buyerSchema = z.object({
  name: z.string().trim().min(1, 'Buyer name is required'),
  gst_id: z.string().trim().optional().default(''),
  contact: z.string().trim().optional().default(''),
  address: z.string().trim().optional().default(''),
  email: z.string().trim().optional().default('')
});

const receiverSchema = z.object({
  name: z.string().trim().min(1, 'Receiver name is required'),
  email: z.email('Enter a valid receiver email address')
});

const invoiceItemSchema = z.object({
  description: z.string().trim().min(1, 'Every item needs a description'),
  quantity: z.coerce.number().positive('Item quantity must be positive'),
  unit: z.string().trim().optional().default('kg'),
  unit_price: z.coerce.number().nonnegative('Item rate must be zero or more')
});

const invoiceSchema = z.object({
  date: z.string().min(1, 'A valid invoice date is required'),
  buyer_id: z.union([z.string(), z.number()]),
  items: z.array(invoiceItemSchema).min(1, 'At least one item is required'),
  tax_rate: z.coerce.number().min(0, 'GST rate must be between 0 and 100').max(100, 'GST rate must be between 0 and 100')
});

const parseOr400 = (schema, body, res) => {
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;
  res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid request' });
  return null;
};

app.get('/api/health/checklist', async (req, res) => {
  const checks = [];
  const addCheck = (name, ok, detail = '') => checks.push({ name, ok, detail });

  addCheck('SUPABASE_URL configured', Boolean(process.env.SUPABASE_URL));
  addCheck('SUPABASE_KEY configured', Boolean(process.env.SUPABASE_KEY));
  addCheck('SMTP configured', ['SMTP_HOST', 'SMTP_PORT'].every(key => Boolean(process.env[key])) && Boolean(process.env.SMTP_EMAIL || process.env.SMTP_USER) && Boolean(process.env.SMTP_PASSWORD || process.env.SMTP_PASS));

  try {
    const { error } = await supabase.from('invoices').select('invoice_id', { head: true, count: 'exact' }).limit(1);
    addCheck('Supabase invoices table reachable', !error, error?.message || '');
  } catch (err) {
    addCheck('Supabase invoices table reachable', false, err.message);
  }

  try {
    const { error } = await supabase.from('receiver_emails').select('id', { head: true, count: 'exact' }).limit(1);
    addCheck('Supabase receiver_emails table reachable', !error, error?.message || '');
  } catch (err) {
    addCheck('Supabase receiver_emails table reachable', false, err.message);
  }

  try {
    const pdf = await generateInvoicePdf({
      invoice_id: 'HEALTH-CHECK',
      date: new Date().toISOString(),
      buyer_name: 'Health Check',
      subtotal: 1,
      tax_rate: 0,
      tax_amount: 0,
      total_amount: 1,
      items: [{ description: 'PDF check', quantity: 1, unit: 'pcs', unit_price: 1, amount: 1 }]
    });
    addCheck('Chromium PDF generation works', pdf.subarray(0, 4).toString() === '%PDF');
  } catch (err) {
    addCheck('Chromium PDF generation works', false, err.message);
  }

  res.json({ ok: checks.every(check => check.ok), checks });
});

// Stats API (Public)
app.get('/api/stats', async (req, res) => {
  try {
    const { count: invoiceCount } = await supabase.from('invoices').select('*', { count: 'exact', head: true });
    const { data: invoices } = await supabase.from('invoices').select('total_amount');
    const { count: buyerCount } = await supabase.from('buyers').select('*', { count: 'exact', head: true });

    const totalRevenue = invoices ? invoices.reduce((sum, inv) => sum + (inv.total_amount || 0), 0) : 0;

    res.json({
      totalInvoices: invoiceCount || 0,
      totalRevenue: totalRevenue,
      totalBuyers: buyerCount || 0
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Buyers API (Public)
app.get('/api/buyers', async (req, res) => {
  const { data, error } = await supabase.from('buyers').select('*');
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

app.post('/api/buyers', async (req, res) => {
  const buyer = parseOr400(buyerSchema, req.body, res);
  if (!buyer) return;
  const { name, gst_id, contact, address, email } = buyer;

  const { data: existing } = await supabase.from('buyers').select('id').eq('name', name).single();

if (existing) {
    let { error } = await supabase
      .from('buyers')
      .update({ gst_id, contact, address, email })
      .eq('id', existing.id);
    if (error && error.message && error.message.toLowerCase().includes('email')) {
      const retry = await supabase
        .from('buyers')
        .update({ gst_id, contact, address })
        .eq('id', existing.id);
      error = retry.error;
    }
    if (error) return res.status(500).json({ error: error.message });
    res.json({ id: existing.id, message: 'Buyer updated' });
  } else {
    let { data, error } = await supabase
      .from('buyers')
      .insert([{ name, gst_id, contact, address, email }])
      .select();
    if (error && error.message && error.message.toLowerCase().includes('email')) {
      const retry = await supabase
        .from('buyers')
        .insert([{ name, gst_id, contact, address }])
        .select();
      data = retry.data;
      error = retry.error;
    }
    if (error) return res.status(500).json({ error: error.message });
    res.json({ id: data[0].id, message: 'Buyer created' });
  }
});

// Invoices API (Public)
app.get('/api/invoices', async (req, res) => {
  const { data, error } = await supabase
    .from('invoices')
    .select(`
      *,
      buyers (name, gst_id)
    `)
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error: error.message });
  
  const formattedData = data.map(inv => ({
    ...inv,
    buyer_name: inv.buyers?.name,
    buyer_gst: inv.buyers?.gst_id,
    buyer_email: ''
  }));
  
  res.json(formattedData);
});

app.get('/api/invoices/:id', async (req, res) => {
  const { data: invoice, error: invError } = await supabase
    .from('invoices')
    .select(`*, buyers (*)`)
    .eq('invoice_id', req.params.id)
    .single();

  if (invError) return res.status(500).json({ error: invError.message });

  const { data: items, error: itemsError } = await supabase
    .from('invoice_items')
    .select('*')
    .eq('invoice_id', req.params.id);

  if (itemsError) return res.status(500).json({ error: itemsError.message });

  res.json({ 
    ...invoice, 
    buyer_name: invoice.buyers?.name,
    buyer_gst: invoice.buyers?.gst_id,
    gst_id: invoice.buyers?.gst_id,
    contact: invoice.buyers?.contact,
    address: invoice.buyers?.address,
    email: invoice.buyers?.email,
    items 
  });
});

const getFullInvoice = async invoiceId => {
  const { data: invoice, error: invoiceError } = await supabase
    .from('invoices')
    .select('*, buyers (*)')
    .eq('invoice_id', invoiceId)
    .single();
  if (invoiceError) throw invoiceError;

  const { data: items, error: itemsError } = await supabase
    .from('invoice_items')
    .select('*')
    .eq('invoice_id', invoiceId);
  if (itemsError) throw itemsError;

  return {
    ...invoice,
    buyer_name: invoice.buyers?.name,
    buyer_gst: invoice.buyers?.gst_id,
    contact: invoice.buyers?.contact,
    address: invoice.buyers?.address,
    email: invoice.buyers?.email,
    items
  };
};

app.post('/api/invoices/:id/email', async (req, res) => {
  const receiver = String(req.body.email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(receiver)) {
    return res.status(400).json({ error: 'Enter a valid receiver email address' });
  }

  const smtpUser = process.env.SMTP_USER || process.env.SMTP_EMAIL;
  const smtpPass = process.env.SMTP_PASS || process.env.SMTP_PASSWORD;
  const requiredSmtp = [
    ['SMTP_HOST', process.env.SMTP_HOST],
    ['SMTP_PORT', process.env.SMTP_PORT],
    ['SMTP_EMAIL', smtpUser],
    ['SMTP_PASSWORD', smtpPass]
  ];
  const missing = requiredSmtp.filter(([, value]) => !value).map(([key]) => key);
  if (missing.length) {
    return res.status(503).json({ error: `SMTP is not configured. Missing: ${missing.join(', ')}` });
  }

  try {
    const invoice = await getFullInvoice(req.params.id);
    const pdf = await generateInvoicePdf(invoice);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
      auth: { user: smtpUser, pass: smtpPass }
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || smtpUser,
      to: receiver,
      subject: `Invoice ${invoice.invoice_id} from Kirti Traders`,
      text: `Hello ${invoice.buyer_name || ''},\n\nPlease find invoice ${invoice.invoice_id} attached.\n\nThank you,\nKirti Traders`,
      attachments: [{ filename: `invoice-${invoice.invoice_id}.pdf`, content: pdf, contentType: 'application/pdf' }]
    });
    res.json({ message: `Invoice emailed to ${receiver}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/invoices/:id/pdf', async (req, res) => {
  try {
    const invoice = await getFullInvoice(req.params.id);
    const pdf = await generateInvoicePdf(invoice);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="invoice-${invoice.invoice_id}.pdf"`);
    res.send(pdf);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/buyers/:id', async (req, res) => {
  const buyer = parseOr400(buyerSchema, req.body, res);
  if (!buyer) return;
  const { name, gst_id, contact, address, email } = buyer;

  let { error } = await supabase
    .from('buyers')
    .update({ name, gst_id, contact, address, email })
    .eq('id', req.params.id);
  if (error && error.message && error.message.toLowerCase().includes('email')) {
    const retry = await supabase
      .from('buyers')
      .update({ name, gst_id, contact, address })
      .eq('id', req.params.id);
    error = retry.error;
  }
  if (error) return res.status(500).json({ error: error.message });
  res.json({ message: 'Buyer updated' });
});

app.delete('/api/buyers/:id', async (req, res) => {
  const { count } = await supabase
    .from('invoices')
    .select('*', { count: 'exact', head: true })
    .eq('buyer_id', req.params.id);
  if (count && count > 0) return res.status(409).json({ error: 'Buyer has invoices and cannot be deleted.' });

  const { error } = await supabase.from('buyers').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ message: 'Buyer deleted' });
});

// Receiver Emails API (Public)
app.get('/api/receiver-emails', async (req, res) => {
  const { data, error } = await supabase
    .from('receiver_emails')
    .select('*')
    .order('name', { ascending: true });
  if (error) return res.status(500).json({ error: `Receiver email table is not ready. Run the Supabase SQL first. ${error.message}` });
  res.json(data);
});

app.post('/api/receiver-emails', async (req, res) => {
  const receiver = parseOr400(receiverSchema, req.body, res);
  if (!receiver) return;
  const { name, email } = receiver;

  const { data: existing, error: lookupError } = await supabase
    .from('receiver_emails')
    .select('id')
    .eq('email', email)
    .maybeSingle();
  if (lookupError) return res.status(500).json({ error: `Receiver email table is not ready. Run the Supabase SQL first. ${lookupError.message}` });

  if (existing) {
    const { error } = await supabase.from('receiver_emails').update({ name, email }).eq('id', existing.id);
    if (error) return res.status(500).json({ error: error.message });
    return res.json({ id: existing.id, message: 'Receiver updated' });
  }

  const { data, error } = await supabase
    .from('receiver_emails')
    .insert([{ name, email }])
    .select();
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json({ id: data[0].id, message: 'Receiver saved' });
});

app.delete('/api/receiver-emails/:id', async (req, res) => {
  const { error } = await supabase.from('receiver_emails').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ message: 'Receiver deleted' });
});

const generateInvoiceId = async (dateStr) => {
  const { data: lastInv } = await supabase
    .from('invoices')
    .select('invoice_id')
    .like('invoice_id', `${dateStr}%`)
    .order('invoice_id', { ascending: false })
    .limit(1);

  let suffix = 1;
  if (lastInv && lastInv.length > 0) {
    const lastSuffix = parseInt(lastInv[0].invoice_id.slice(8), 10);
    suffix = lastSuffix + 1;
  }
  const aa = suffix.toString().padStart(2, '0');
  return `${dateStr}${aa}`;
};

app.post('/api/invoices', async (req, res) => {
  const invoiceInput = parseOr400(invoiceSchema, req.body, res);
  if (!invoiceInput) return;
  const { date, buyer_id, items, tax_rate } = invoiceInput;
  const dateObj = new Date(date);
  if (Number.isNaN(dateObj.getTime())) return res.status(400).json({ error: 'A valid invoice date is required' });

  const normalizedItems = items.map(item => {
    return {
      description: item.description,
      quantity: item.quantity,
      unit_price: item.unit_price,
      unit: item.unit || 'kg',
      amount: Number((item.quantity * item.unit_price).toFixed(2))
    };
  });

  const subtotal = Number(normalizedItems.reduce((sum, item) => sum + item.amount, 0).toFixed(2));
  const tax_amount = Number(((subtotal * tax_rate) / 100).toFixed(2));
  const total_amount = Number((subtotal + tax_amount).toFixed(2));
  const dateStr = dateObj.toISOString().split('T')[0].replace(/-/g, '');
  let invoice_id;

  try {
    invoice_id = await generateInvoiceId(dateStr);

    const { error: invErr } = await supabase.from('invoices').insert([{
      invoice_id, date, buyer_id, subtotal, tax_rate, tax_amount, total_amount
    }]);

    if (invErr) throw invErr;

    const itemsToInsert = normalizedItems.map(item => ({
      invoice_id,
      description: item.description,
      quantity: item.quantity,
      unit_price: item.unit_price,
      amount: item.amount,
      unit: item.unit || 'kg'
    }));

    const { error: itemsErr } = await supabase.from('invoice_items').insert(itemsToInsert);
    if (itemsErr) {
      await supabase.from('invoices').delete().eq('invoice_id', invoice_id);
      throw itemsErr;
    }

    res.status(201).json({
      invoice_id,
      date: dateObj.toISOString(),
      subtotal,
      tax_rate,
      tax_amount,
      total_amount,
      message: 'Invoice generated successfully'
    });
  } catch (err) {
    if (invoice_id) {
      await supabase.from('invoice_items').delete().eq('invoice_id', invoice_id);
      await supabase.from('invoices').delete().eq('invoice_id', invoice_id);
    }
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/invoices/:id', async (req, res) => {
  const invoice_id = req.params.id;
  try {
    await supabase.from('invoice_items').delete().eq('invoice_id', invoice_id);
    const { error } = await supabase.from('invoices').delete().eq('invoice_id', invoice_id);
    if (error) throw error;
    res.json({ message: 'Invoice deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
