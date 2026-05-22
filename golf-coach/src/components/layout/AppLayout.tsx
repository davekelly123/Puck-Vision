import { NavLink, Outlet } from 'react-router-dom';
import { Home, Flag, Dumbbell, BarChart3, Settings } from 'lucide-react';

const navItems = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/caddie', label: 'Caddie', icon: Flag },
  { to: '/trainer', label: 'Trainer', icon: Dumbbell },
  { to: '/stats', label: 'Stats', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-bg">
      <main className="flex-1 pb-20 max-w-3xl mx-auto w-full px-4 pt-4">
        <Outlet />
      </main>
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-ink/10 shadow-md">
        <div className="max-w-3xl mx-auto grid grid-cols-5">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-2 text-xs font-medium ${
                  isActive ? 'text-primary' : 'text-ink/60'
                }`
              }
            >
              <Icon size={20} />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
