import { Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ReceiverEmail } from '../../types';
import { readJson } from '../../api';

interface ReceiverEmailsProps {
  receivers: ReceiverEmail[];
  fetchReceivers: () => Promise<void>;
  API_URL: string;
}

const ReceiverEmails = ({ receivers, fetchReceivers, API_URL }: ReceiverEmailsProps) => {
  const [receiver, setReceiver] = useState<ReceiverEmail>({ name: '', email: '' });
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const saveReceiver = async () => {
    setMessage('');
    setSaving(true);
    try {
      const response = await fetch(`${API_URL}/receiver-emails`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(receiver),
      });
      const result = await readJson<{ message?: string }>(response, 'Could not save receiver');
      setReceiver({ name: '', email: '' });
      setMessage(result.message || 'Receiver saved');
      await fetchReceivers();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save receiver.');
    } finally {
      setSaving(false);
    }
  };

  const deleteReceiver = async (id?: number) => {
    if (!id || !window.confirm('Delete this receiver email?')) return;
    const response = await fetch(`${API_URL}/receiver-emails/${id}`, { method: 'DELETE' });
    if (response.ok) await fetchReceivers();
  };

  return (
    <div>
      <span className="eyebrow">Email list</span>
      <h1>Receivers</h1>
      <section className="card">
        <h3>Add Receiver Email</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Name</label>
            <input value={receiver.name} onChange={event => setReceiver({ ...receiver, name: event.target.value })} placeholder="Person or company name" />
          </div>
          <div className="form-group">
            <label>Email</label>
            <input type="email" value={receiver.email} onChange={event => setReceiver({ ...receiver, email: event.target.value })} placeholder="receiver@example.com" />
          </div>
        </div>
        <button className="btn-primary btn-full form-action" onClick={saveReceiver} disabled={saving}><Save size={18} /> {saving ? 'Saving...' : 'Save Receiver'}</button>
      </section>
      {message && <div className="history-message">{message}</div>}
      <div className="history-list">
        {receivers.length === 0 && <div className="empty-state">No receiver emails saved yet.</div>}
        {receivers.map(savedReceiver => (
          <article key={savedReceiver.id || savedReceiver.email} className="history-card">
            <div className="history-info">
              <h4>{savedReceiver.name}</h4>
              <p>{savedReceiver.email}</p>
            </div>
            <div className="history-actions">
              <div>
                <button className="danger-icon" aria-label="Delete receiver" onClick={() => void deleteReceiver(savedReceiver.id)}><Trash2 size={20} /></button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export default ReceiverEmails;
