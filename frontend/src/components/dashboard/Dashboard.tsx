import { FilePlus, FileText, IndianRupee, Users } from 'lucide-react';
import { useEffect, useState } from 'react';

interface DashboardProps {
  API_URL: string;
  onNewInvoice: () => void;
}

interface Stats {
  totalInvoices: number;
  totalRevenue: number;
  totalBuyers: number;
}

const Dashboard = ({ API_URL, onNewInvoice }: DashboardProps) => {
  const [stats, setStats] = useState<Stats>({ totalInvoices: 0, totalRevenue: 0, totalBuyers: 0 });

  useEffect(() => {
    void fetch(`${API_URL}/stats`)
      .then(response => response.ok ? response.json() : Promise.reject())
      .then(setStats)
      .catch(() => undefined);
  }, [API_URL]);

  return (
    <div>
      <span className="eyebrow">Kirti Traders</span>
      <h1>Billing Dashboard</h1>
      <button className="new-invoice-hero" onClick={onNewInvoice}>
        <span><FilePlus size={28} /></span>
        <div><strong>Create New Invoice</strong><small>Make and print a bill in a few steps</small></div>
      </button>
      <div className="stats-grid">
        <div className="stat-card"><IndianRupee size={24} /><span className="stat-value">₹{Number(stats.totalRevenue || 0).toLocaleString('en-IN')}</span><span className="stat-label">Total billed</span></div>
        <div className="stat-card"><FileText size={24} /><span className="stat-value">{stats.totalInvoices || 0}</span><span className="stat-label">Invoices</span></div>
        <div className="stat-card"><Users size={24} /><span className="stat-value">{stats.totalBuyers || 0}</span><span className="stat-label">Buyers</span></div>
      </div>
    </div>
  );
};

export default Dashboard;
