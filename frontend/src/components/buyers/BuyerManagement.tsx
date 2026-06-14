import { Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Buyer } from '../../types';
import { readJson } from '../../api';

interface BuyerManagementProps {
  buyers: Buyer[];
  fetchBuyers: () => Promise<void>;
  API_URL: string;
}

const emptyBuyer = (): Buyer => ({ name: '', gst_id: '', contact: '', address: '', email: '' });

const BuyerManagement = ({ buyers, fetchBuyers, API_URL }: BuyerManagementProps) => {
  const [buyer, setBuyer] = useState<Buyer>(emptyBuyer());
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const saveBuyer = async () => {
    setMessage('');
    setSaving(true);
    try {
      const url = buyer.id ? `${API_URL}/buyers/${buyer.id}` : `${API_URL}/buyers`;
      const response = await fetch(url, {
        method: buyer.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buyer),
      });
      const result = await readJson<{ message?: string }>(response, 'Could not save buyer');
      setBuyer(emptyBuyer());
      setMessage(result.message || 'Buyer saved');
      await fetchBuyers();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save buyer.');
    } finally {
      setSaving(false);
    }
  };

  const deleteBuyer = async (id?: number) => {
    if (!id || !window.confirm('Delete this buyer? Buyers with invoices cannot be deleted.')) return;
    const response = await fetch(`${API_URL}/buyers/${id}`, { method: 'DELETE' });
    const text = await response.text();
    const result = text ? JSON.parse(text) : {};
    setMessage(response.ok ? result.message : result.error || 'Could not delete buyer');
    if (response.ok) await fetchBuyers();
  };

  return (
    <div>
      <span className="eyebrow">Buyer records</span>
      <h1>Buyers</h1>
      <section className="card">
        <h3>{buyer.id ? 'Edit Buyer' : 'Add Buyer'}</h3>
        <div className="form-grid">
          <div className="form-group"><label>Name</label><input value={buyer.name} onChange={event => setBuyer({ ...buyer, name: event.target.value })} /></div>
          <div className="form-group"><label>GSTIN</label><input value={buyer.gst_id} onChange={event => setBuyer({ ...buyer, gst_id: event.target.value })} /></div>
          <div className="form-group"><label>Contact</label><input value={buyer.contact} onChange={event => setBuyer({ ...buyer, contact: event.target.value })} /></div>
          <div className="form-group"><label>Email</label><input type="email" value={buyer.email} onChange={event => setBuyer({ ...buyer, email: event.target.value })} /></div>
          <div className="form-group wide-field"><label>Address</label><input value={buyer.address} onChange={event => setBuyer({ ...buyer, address: event.target.value })} /></div>
        </div>
        <div className="form-actions">
          <button className="btn-primary" onClick={saveBuyer} disabled={saving}><Save size={18} /> {saving ? 'Saving...' : 'Save Buyer'}</button>
          {buyer.id && <button className="btn-secondary" onClick={() => setBuyer(emptyBuyer())}>Cancel Edit</button>}
        </div>
      </section>
      {message && <div className="history-message">{message}</div>}
      <div className="history-list">
        {buyers.length === 0 && <div className="empty-state">No buyers saved yet.</div>}
        {buyers.map(savedBuyer => (
          <article key={savedBuyer.id || savedBuyer.name} className="history-card">
            <div className="history-info" onClick={() => setBuyer({ ...savedBuyer, email: savedBuyer.email || '' })}>
              <h4>{savedBuyer.name}</h4>
              <p>{savedBuyer.gst_id || 'No GSTIN'} · {savedBuyer.contact || 'No contact'}</p>
              {savedBuyer.email && <p>{savedBuyer.email}</p>}
            </div>
            <div className="history-actions">
              <div>
                <button className="danger-icon" aria-label="Delete buyer" onClick={() => void deleteBuyer(savedBuyer.id)}><Trash2 size={20} /></button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export default BuyerManagement;
