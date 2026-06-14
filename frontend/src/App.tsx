import { useCallback, useEffect, useState } from 'react';
import { Download, FilePlus, History, LayoutDashboard, Mail, Plus, Trash2, Users } from 'lucide-react';
import Dashboard from './components/dashboard/Dashboard';
import InvoiceHistory from './components/history/InvoiceHistory';
import BottomNav from './components/layout/BottomNav';
import ReceiverEmails from './components/receivers/ReceiverEmails';
import BuyerManagement from './components/buyers/BuyerManagement';
import type { Buyer, Invoice, InvoiceItem, InvoiceSummary, ReceiverEmail } from './types';
import { readJson } from './api';
import './App.css';

const configuredApiUrl = import.meta.env.VITE_API_URL?.replace(/\/$/, '');
const API_URL = configuredApiUrl
  ? `${configuredApiUrl.startsWith('http') ? configuredApiUrl : `https://${configuredApiUrl}`}/api`
  : `http://${window.location.hostname}:5000/api`;

const emptyBuyer = (): Buyer => ({ name: '', gst_id: '', contact: '', address: '', email: '' });
const emptyItem = (): InvoiceItem => ({
  description: '',
  quantity: 1,
  unit: 'kg',
  unit_price: 0,
  amount: 0,
});

function App() {
  const [view, setView] = useState('dashboard');
  const [buyers, setBuyers] = useState<Buyer[]>([]);
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [receivers, setReceivers] = useState<ReceiverEmail[]>([]);
  const [selectedBuyer, setSelectedBuyer] = useState<Buyer>(emptyBuyer);
  const [items, setItems] = useState<InvoiceItem[]>([emptyItem()]);
  const [taxRate, setTaxRate] = useState(18);
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [invoiceToPrint, setInvoiceToPrint] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(false);
  const [emailing, setEmailing] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [emailPanelOpen, setEmailPanelOpen] = useState(false);
  const [selectedReceiverEmail, setSelectedReceiverEmail] = useState('');
  const [manualReceiverEmail, setManualReceiverEmail] = useState('');

  const fetchBuyers = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/buyers`);
      const savedBuyers = await readJson<Buyer[]>(res, 'Could not load buyers');
      setBuyers(savedBuyers.map(buyer => ({ ...buyer, email: buyer.email || '' })));
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Could not connect to the billing server.');
    }
  }, []);

  const fetchInvoices = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/invoices`);
      setInvoices(await readJson<InvoiceSummary[]>(res, 'Could not load invoices'));
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Could not connect to the billing server.');
    }
  }, []);

  const fetchReceivers = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/receiver-emails`);
      setReceivers(await readJson<ReceiverEmail[]>(res, 'Could not load receivers'));
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Could not connect to the receiver email list.');
    }
  }, []);

  useEffect(() => {
    const loadInitialData = async () => {
      setLoadingData(true);
      await Promise.all([fetchBuyers(), fetchInvoices(), fetchReceivers()]);
      setLoadingData(false);
    };
    void loadInitialData();
  }, [fetchBuyers, fetchInvoices, fetchReceivers]);

  const subtotal = items.reduce((sum, item) => sum + item.amount, 0);
  const taxAmount = (subtotal * taxRate) / 100;
  const total = subtotal + taxAmount;

  const updateItem = (index: number, field: keyof InvoiceItem, value: string | number) => {
    setItems(current => current.map((item, itemIndex) => {
      if (itemIndex !== index) return item;
      const updated = { ...item, [field]: value };
      updated.amount = Number(updated.quantity || 0) * Number(updated.unit_price || 0);
      return updated;
    }));
  };

  const resetForm = () => {
    setSelectedBuyer(emptyBuyer());
    setItems([emptyItem()]);
    setTaxRate(18);
    setInvoiceDate(new Date().toISOString().slice(0, 10));
  };

  const saveInvoice = async () => {
    setError('');
    setSuccess('');
    const validItems = items.filter(item => item.description.trim() && item.quantity > 0 && item.unit_price >= 0);
    if (!selectedBuyer.name.trim()) return setError('Enter the buyer name.');
    if (validItems.length !== items.length) return setError('Complete every item description, quantity, and rate.');
    if (taxRate < 0 || taxRate > 100) return setError('GST rate must be between 0 and 100.');

    setLoading(true);
    try {
      const buyerResponse = await fetch(`${API_URL}/buyers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(selectedBuyer),
      });
      const buyer = await readJson<{ id: number }>(buyerResponse, 'Could not save buyer');

      const invoiceResponse = await fetch(`${API_URL}/invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: invoiceDate, buyer_id: buyer.id, items: validItems, tax_rate: taxRate }),
      });
      const savedInvoice = await readJson<Invoice>(invoiceResponse, 'Could not save invoice');

      const printable: Invoice = {
        ...selectedBuyer,
        ...savedInvoice,
        buyer_name: selectedBuyer.name,
        items: validItems,
      };
      setInvoiceToPrint(printable);
      resetForm();
      await Promise.all([fetchInvoices(), fetchBuyers()]);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save invoice.');
    } finally {
      setLoading(false);
    }
  };

  const reprintInvoice = async (id: string) => {
    setError('');
    window.open(`${API_URL}/invoices/${id}/pdf`, '_blank', 'noopener,noreferrer');
  };

  const emailInvoice = async () => {
    if (!invoiceToPrint) return;
    const receiver = (manualReceiverEmail || selectedReceiverEmail).trim();
    if (!receiver) return setError('Choose or enter a receiver email.');
    setError('');
    setSuccess('');
    setEmailing(true);
    try {
      const response = await fetch(`${API_URL}/invoices/${invoiceToPrint.invoice_id}/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: receiver.trim() }),
      });
      const text = await response.text();
      let result: { message?: string; error?: string } = {};
      try {
        result = text ? JSON.parse(text) : {};
      } catch {
        throw new Error(response.status === 404 ? 'Email service is not available. Restart the backend server.' : text || 'Could not send email');
      }
      if (!response.ok) throw new Error(result.error || 'Could not send email');
      setSuccess(result.message || `Invoice emailed to ${receiver}`);
      setEmailPanelOpen(false);
      setManualReceiverEmail('');
    } catch (emailError) {
      setError(emailError instanceof Error ? emailError.message : 'Could not send invoice email.');
    } finally {
      setEmailing(false);
    }
  };

  const openEmailPanel = (defaultEmail = '') => {
    const fallback = defaultEmail || receivers[0]?.email || '';
    setSelectedReceiverEmail(fallback);
    setManualReceiverEmail('');
    setEmailPanelOpen(true);
    setError('');
    setSuccess('');
  };

  const renderNewInvoice = () => (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">Create bill</span>
          <h1>New Invoice</h1>
        </div>
        <div className="date-field">
          <label htmlFor="invoice-date">Invoice date</label>
          <input id="invoice-date" type="date" value={invoiceDate} onChange={event => setInvoiceDate(event.target.value)} />
        </div>
      </div>

      <section className="card">
        <h3>Buyer Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Name *</label>
            <input
              list="buyers-list"
              value={selectedBuyer.name}
              onChange={event => {
                const savedBuyer = buyers.find(buyer => buyer.name === event.target.value);
                setSelectedBuyer(savedBuyer ? { ...savedBuyer } : { ...selectedBuyer, name: event.target.value });
              }}
              placeholder="Buyer or company name"
            />
            <datalist id="buyers-list">{buyers.map(buyer => <option key={buyer.id} value={buyer.name} />)}</datalist>
          </div>
          <div className="form-group"><label>GSTIN</label><input value={selectedBuyer.gst_id} onChange={event => setSelectedBuyer({ ...selectedBuyer, gst_id: event.target.value })} placeholder="Optional" /></div>
          <div className="form-group"><label>Contact</label><input inputMode="tel" value={selectedBuyer.contact} onChange={event => setSelectedBuyer({ ...selectedBuyer, contact: event.target.value })} placeholder="Phone number" /></div>
          <div className="form-group"><label>Email</label><input type="email" value={selectedBuyer.email} onChange={event => setSelectedBuyer({ ...selectedBuyer, email: event.target.value })} placeholder="Saved for sending invoices" /></div>
          <div className="form-group"><label>Address</label><input value={selectedBuyer.address} onChange={event => setSelectedBuyer({ ...selectedBuyer, address: event.target.value })} placeholder="Optional" /></div>
        </div>
      </section>

      <section className="card">
        <div className="section-heading"><h3>Invoice Items</h3><span>{items.length} item{items.length === 1 ? '' : 's'}</span></div>
        {items.map((item, index) => (
          <div key={index} className="item-card">
            <button type="button" className="remove-btn" aria-label="Remove item" onClick={() => items.length > 1 && setItems(items.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={18} /></button>
            <div className="form-group item-description"><label>Description *</label><input value={item.description} onChange={event => updateItem(index, 'description', event.target.value)} placeholder="Item name" /></div>
            <div className="item-card-row">
              <div className="form-group"><label>Qty</label><input inputMode="decimal" type="number" min="0" step="any" value={item.quantity} onChange={event => updateItem(index, 'quantity', Number(event.target.value))} /></div>
              <div className="form-group"><label>Unit</label><select value={item.unit} onChange={event => updateItem(index, 'unit', event.target.value)}><option>kg</option><option>ton</option><option>pcs</option><option>bag</option></select></div>
              <div className="form-group"><label>Rate</label><input inputMode="decimal" type="number" min="0" step="0.01" value={item.unit_price} onChange={event => updateItem(index, 'unit_price', Number(event.target.value))} /></div>
              <div className="item-amount"><label>Amount</label><strong>₹{item.amount.toFixed(2)}</strong></div>
            </div>
          </div>
        ))}
        <button type="button" className="btn-secondary btn-full" onClick={() => setItems([...items, emptyItem()])}><Plus size={18} /> Add Item</button>
      </section>

      <section className="summary-box">
        <div className="summary-row"><span>Subtotal</span><span>₹{subtotal.toFixed(2)}</span></div>
        <div className="summary-row gst-row"><label htmlFor="gst-rate">GST</label><div><input id="gst-rate" inputMode="decimal" type="number" min="0" max="100" value={taxRate} onChange={event => setTaxRate(Number(event.target.value))} /><span>%</span></div></div>
        <div className="summary-row"><span>GST Amount</span><span>₹{taxAmount.toFixed(2)}</span></div>
        <div className="summary-row total"><span>Total</span><span>₹{total.toFixed(2)}</span></div>
      </section>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}
      {emailPanelOpen && invoiceToPrint && (
        <section className="card email-panel">
          <div className="section-heading"><h3>Email Invoice #{invoiceToPrint.invoice_id}</h3><button className="link-button" onClick={() => setEmailPanelOpen(false)}>Close</button></div>
          <div className="form-grid">
            <div className="form-group">
              <label>Choose saved receiver</label>
              <select value={selectedReceiverEmail} onChange={event => setSelectedReceiverEmail(event.target.value)}>
                <option value="">Select receiver</option>
                {invoiceToPrint.email && <option value={invoiceToPrint.email}>Buyer: {invoiceToPrint.email}</option>}
                {receivers.map(receiver => <option key={receiver.id || receiver.email} value={receiver.email}>{receiver.name} - {receiver.email}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Or enter manually</label>
              <input type="email" value={manualReceiverEmail} onChange={event => setManualReceiverEmail(event.target.value)} placeholder="receiver@example.com" />
            </div>
          </div>
          <button className="btn-primary btn-full form-action" onClick={emailInvoice} disabled={emailing}><Mail size={20} /> {emailing ? 'Sending...' : 'Send Email'}</button>
        </section>
      )}
      <div className="save-bar">
        <button className="btn-primary btn-full" onClick={saveInvoice} disabled={loading}>{loading ? 'Saving invoice...' : 'Save Invoice'}</button>
        {invoiceToPrint && <button className="btn-accent print-button" onClick={() => window.open(`${API_URL}/invoices/${invoiceToPrint.invoice_id}/pdf`, '_blank', 'noopener,noreferrer')}><Download size={20} /> Print / PDF</button>}
        {invoiceToPrint && <button className="btn-secondary print-button" onClick={() => openEmailPanel(invoiceToPrint.email)} disabled={emailing}><Mail size={20} /> Email</button>}
      </div>
    </div>
  );

  return (
    <div className="app-container">
      <aside className="sidebar">
        <h2>KIRTI BILLS</h2>
        <button className={`nav-item ${view === 'dashboard' ? 'active' : ''}`} onClick={() => setView('dashboard')}><LayoutDashboard size={20} /> Dashboard</button>
        <button className={`nav-item ${view === 'new' ? 'active' : ''}`} onClick={() => setView('new')}><FilePlus size={20} /> New Invoice</button>
        <button className={`nav-item ${view === 'history' ? 'active' : ''}`} onClick={() => setView('history')}><History size={20} /> History</button>
        <button className={`nav-item ${view === 'buyers' ? 'active' : ''}`} onClick={() => setView('buyers')}><Users size={20} /> Buyers</button>
        <button className={`nav-item ${view === 'receivers' ? 'active' : ''}`} onClick={() => setView('receivers')}><Mail size={20} /> Receivers</button>
      </aside>
      <main className="main-content">
        {loadingData && <div className="status-banner">Loading latest billing data...</div>}
        {view === 'dashboard' && <Dashboard API_URL={API_URL} onNewInvoice={() => setView('new')} />}
        {view === 'new' && renderNewInvoice()}
        {view === 'history' && <InvoiceHistory invoices={invoices} receivers={receivers} fetchInvoices={fetchInvoices} handleRePrint={reprintInvoice} API_URL={API_URL} />}
        {view === 'buyers' && <BuyerManagement buyers={buyers} fetchBuyers={fetchBuyers} API_URL={API_URL} />}
        {view === 'receivers' && <ReceiverEmails receivers={receivers} fetchReceivers={fetchReceivers} API_URL={API_URL} />}
      </main>
      <BottomNav view={view} setView={setView} />
    </div>
  );
}

export default App;
