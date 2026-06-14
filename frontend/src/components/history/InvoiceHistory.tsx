import { Mail, Printer, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { InvoiceSummary, ReceiverEmail } from '../../types';

interface InvoiceHistoryProps {
  invoices: InvoiceSummary[];
  receivers: ReceiverEmail[];
  fetchInvoices: () => Promise<void>;
  handleRePrint: (invoiceId: string) => Promise<void>;
  API_URL: string;
}

const InvoiceHistory = ({ invoices, receivers, fetchInvoices, handleRePrint, API_URL }: InvoiceHistoryProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [message, setMessage] = useState('');
  const [sendingId, setSendingId] = useState('');
  const [emailInvoiceId, setEmailInvoiceId] = useState('');
  const [selectedEmail, setSelectedEmail] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [buyerFilter, setBuyerFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const query = searchQuery.toLowerCase();
  const buyerNames = Array.from(new Set(invoices.map(invoice => invoice.buyer_name).filter(Boolean))).sort();
  const filteredInvoices = invoices.filter(invoice => {
    const invoiceTime = new Date(invoice.date).getTime();
    const fromTime = fromDate ? new Date(fromDate).getTime() : null;
    const toTime = toDate ? new Date(`${toDate}T23:59:59`).getTime() : null;
    const matchesSearch = invoice.invoice_id.toLowerCase().includes(query) || (invoice.buyer_name || '').toLowerCase().includes(query);
    const matchesBuyer = !buyerFilter || invoice.buyer_name === buyerFilter;
    const matchesFrom = !fromTime || invoiceTime >= fromTime;
    const matchesTo = !toTime || invoiceTime <= toTime;
    return matchesSearch && matchesBuyer && matchesFrom && matchesTo;
  });

  const deleteInvoice = async (invoiceId: string) => {
    if (!window.confirm('Delete this invoice permanently?')) return;
    const response = await fetch(`${API_URL}/invoices/${invoiceId}`, { method: 'DELETE' });
    if (response.ok) await fetchInvoices();
  };

  const openEmailPanel = (invoice: InvoiceSummary) => {
    setEmailInvoiceId(invoice.invoice_id);
    setSelectedEmail(invoice.buyer_email || receivers[0]?.email || '');
    setManualEmail('');
    setMessage('');
  };

  const emailInvoice = async (invoice: InvoiceSummary) => {
    const receiver = (manualEmail || selectedEmail).trim();
    if (!receiver) return setMessage('Choose or enter a receiver email.');
    setSendingId(invoice.invoice_id);
    setMessage('');
    try {
      const response = await fetch(`${API_URL}/invoices/${invoice.invoice_id}/email`, {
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
      setMessage(response.ok ? result.message || `Invoice emailed to ${receiver}` : result.error || 'Could not send email');
      if (response.ok) {
        setEmailInvoiceId('');
        setManualEmail('');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not connect to the email service.');
    } finally {
      setSendingId('');
    }
  };

  return (
    <div>
      <span className="eyebrow">Saved bills</span>
      <h1>Invoice History</h1>
      <div className="search-bar">
        <Search size={19} />
        <input placeholder="Search buyer or invoice number" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} />
      </div>
      <div className="filter-grid">
        <div className="form-group">
          <label>Buyer</label>
          <select value={buyerFilter} onChange={event => setBuyerFilter(event.target.value)}>
            <option value="">All buyers</option>
            {buyerNames.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>From</label>
          <input type="date" value={fromDate} onChange={event => setFromDate(event.target.value)} />
        </div>
        <div className="form-group">
          <label>To</label>
          <input type="date" value={toDate} onChange={event => setToDate(event.target.value)} />
        </div>
        <button className="btn-secondary clear-filters" onClick={() => { setSearchQuery(''); setBuyerFilter(''); setFromDate(''); setToDate(''); }}>Clear</button>
      </div>
      {message && <div className="history-message">{message}</div>}
      <div className="history-list">
        {filteredInvoices.length === 0 && <div className="empty-state">No invoices found.</div>}
        {filteredInvoices.map(invoice => (
          <article key={invoice.invoice_id} className="history-card">
            <div className="history-info">
              <h4>{invoice.buyer_name || 'Buyer'}</h4>
              <p>#{invoice.invoice_id} · {new Date(invoice.date).toLocaleDateString('en-IN')}</p>
            </div>
            <div className="history-actions">
              <strong>₹{Number(invoice.total_amount).toFixed(2)}</strong>
              <div>
                <button aria-label="Print invoice" onClick={() => void handleRePrint(invoice.invoice_id)}><Printer size={20} /></button>
                <button aria-label="Email invoice" disabled={sendingId === invoice.invoice_id} onClick={() => openEmailPanel(invoice)}><Mail size={20} /></button>
                <button className="danger-icon" aria-label="Delete invoice" onClick={() => void deleteInvoice(invoice.invoice_id)}><Trash2 size={20} /></button>
              </div>
            </div>
            {emailInvoiceId === invoice.invoice_id && (
              <div className="email-chooser">
                <div className="form-group">
                  <label>Choose saved receiver</label>
                  <select value={selectedEmail} onChange={event => setSelectedEmail(event.target.value)}>
                    <option value="">Select receiver</option>
                    {invoice.buyer_email && <option value={invoice.buyer_email}>Buyer: {invoice.buyer_email}</option>}
                    {receivers.map(receiver => <option key={receiver.id || receiver.email} value={receiver.email}>{receiver.name} - {receiver.email}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Or enter manually</label>
                  <input type="email" value={manualEmail} onChange={event => setManualEmail(event.target.value)} placeholder="receiver@example.com" />
                </div>
                <div className="chooser-actions">
                  <button className="btn-primary" onClick={() => void emailInvoice(invoice)} disabled={sendingId === invoice.invoice_id}>{sendingId === invoice.invoice_id ? 'Sending...' : 'Send Email'}</button>
                  <button className="btn-secondary" onClick={() => setEmailInvoiceId('')}>Cancel</button>
                </div>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
};

export default InvoiceHistory;
