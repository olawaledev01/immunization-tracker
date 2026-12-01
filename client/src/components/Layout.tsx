import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { CalendarRange, LayoutDashboard, LineChart, Menu, Syringe, Users, X } from 'lucide-react';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/patients', label: 'Patients', icon: Users, end: false },
  { to: '/reports', label: 'Reports', icon: LineChart, end: false },
  { to: '/schedule', label: 'Vaccine schedule', icon: CalendarRange, end: false },
];

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <span className="grid size-9 place-items-center rounded-xl bg-brand text-white shadow-sm">
        <Syringe className="size-5" aria-hidden />
      </span>
      <div className="leading-tight">
        <p className="font-semibold text-ink">ImmuniTrack</p>
        <p className="text-xs text-ink-3">Immunization records</p>
      </div>
    </div>
  );
}

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="mt-8 space-y-1" aria-label="Main">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isActive ? 'bg-brand-soft text-brand' : 'text-ink-2 hover:bg-surface-2 hover:text-ink'
            }`
          }
        >
          <Icon className="size-[18px]" aria-hidden />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="min-h-screen lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-line bg-surface px-4 py-6 lg:flex">
        <Brand />
        <Nav />
        <div className="mt-auto rounded-xl bg-surface-2 p-4 text-xs text-ink-2">
          <p className="font-medium text-ink">Schedule basis</p>
          <p className="mt-1">WHO EPI routine childhood schedule. Check it against your national guidelines.</p>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface/90 px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        <button className="btn-ghost p-2" onClick={() => setMenuOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={menuOpen}>
          {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </header>
      {menuOpen && (
        <div className="no-print fixed inset-x-0 top-[61px] z-20 border-b border-line bg-surface px-4 pb-4 shadow-lg lg:hidden">
          <Nav onNavigate={() => setMenuOpen(false)} />
        </div>
      )}

      <main className="mx-auto max-w-6xl min-w-0 px-4 py-8 sm:px-6 lg:px-10">
        <Outlet />
      </main>
    </div>
  );
}
