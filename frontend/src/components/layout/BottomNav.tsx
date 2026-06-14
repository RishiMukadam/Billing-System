import { FilePlus, History, LayoutDashboard, Mail, Users } from 'lucide-react';

interface BottomNavProps {
  view: string;
  setView: (view: string) => void;
}

const BottomNav = ({ view, setView }: BottomNavProps) => {
  const items = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'new', label: 'New Bill', icon: FilePlus },
    { id: 'history', label: 'History', icon: History },
    { id: 'buyers', label: 'Buyers', icon: Users },
    { id: 'receivers', label: 'Emails', icon: Mail },
  ];

  return (
    <nav className="bottom-nav">
      {items.map(({ id, label, icon: Icon }) => (
        <button key={id} className={`nav-item ${view === id ? 'active' : ''}`} onClick={() => setView(id)}>
          <Icon size={23} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
};

export default BottomNav;
