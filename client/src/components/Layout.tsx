import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Award, BarChart3, FileText, IdCard, LayoutDashboard, LogOut, Moon, ScrollText, Settings, Sun, Swords, Users, UserRound } from 'lucide-react';
import { useAuth, useTheme } from '../context/AppContext';
import { Crest, Wordmark } from './Brand';
import { cx } from '../lib/format';

const ADMIN_NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, code: '01', end: true },
  { to: '/hunters', label: 'Hunters', icon: Users, code: '02' },
  { to: '/missions', label: 'Missions', icon: Swords, code: '03' },
  { to: '/licenses', label: 'Hunter Licenses', icon: IdCard, code: '04' },
  { to: '/rankings', label: 'Rankings & Achievements', icon: Award, code: '05' },
  { to: '/statistics', label: 'Statistics', icon: BarChart3, code: '06' },
  { to: '/reports', label: 'Reports Center', icon: FileText, code: '07' },
  { to: '/admin', label: 'Settings & Admin', icon: Settings, code: '08' },
];
const HUNTER_NAV = [
  { to: '/', label: 'My Dossier', icon: UserRound, code: '01', end: true },
  { to: '/missions', label: 'My Missions', icon: Swords, code: '02' },
  { to: '/rankings', label: 'Rankings & Achievements', icon: Award, code: '03' },
  { to: '/account', label: 'Account', icon: Settings, code: '04' },
];

export function Layout() {
  const { user, isAdmin, logout, settings } = useAuth();
  const { theme, toggle } = useTheme();
  const nav = isAdmin ? ADMIN_NAV : HUNTER_NAV;
  const loc = useLocation();

  return (
    <div className="flex h-full">
      <aside className="no-print sticky top-0 flex h-screen w-[76px] lg:w-[264px] shrink-0 flex-col border-r border-line bg-[color-mix(in_oklab,var(--bg-2)_88%,transparent)] backdrop-blur">
        <div className="px-5 pt-6 pb-5">
          <div className="hidden lg:block"><Wordmark name={settings?.associationName} motto={settings?.motto} /></div><div className="lg:hidden flex justify-center"><Crest size={28} /></div>
        </div>
        <div className="gold-rule mx-5" />
        <div className="hidden lg:block px-5 pt-4 pb-2 eyebrow !text-[9.5px]">{isAdmin ? 'Registry · Administration' : 'Registry · Field Agent'}</div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-0.5">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} title={n.label}
              className={({ isActive }) => cx('group relative flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13.5px] transition-colors',
                isActive ? 'bg-surface-2 text-ink' : 'text-ink-2 hover:text-ink hover:bg-surface-2/60')}>
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-gold shadow-[0_0_12px_var(--gold)]" />}
                  <n.icon size={17} className={isActive ? 'text-gold' : 'text-muted group-hover:text-ink-2'} />
                  <span className="hidden lg:inline flex-1 truncate">{n.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-line p-3">
          <div className="flex flex-col lg:flex-row items-center gap-2 lg:gap-3 rounded-xl px-2 py-2">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-surface-3 font-display text-sm font-bold text-gold">{user?.name.slice(0, 1)}</div>
            <div className="hidden lg:block min-w-0 flex-1 leading-tight">
              <div className="truncate text-[13px] font-medium">{user?.name}</div>
              <div className="truncate eyebrow !text-[9px] !tracking-[0.18em]">{user?.role === 'ADMIN' ? 'Administrator' : 'Hunter'}</div>
            </div>
            <button onClick={toggle} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} aria-label="Toggle theme" className="grid h-8 w-8 place-items-center rounded-lg text-ink-2 hover:bg-surface-3 hover:text-ink cursor-pointer">
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button onClick={logout} title="Sign out" aria-label="Sign out" className="grid h-8 w-8 place-items-center rounded-lg text-ink-2 hover:bg-surface-3 hover:text-scarlet cursor-pointer">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 overflow-x-hidden">
        <div key={loc.pathname} className="mx-auto max-w-[1440px] px-5 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
        <footer className="no-print mx-auto max-w-[1440px] px-8 pb-6 flex items-center gap-2 text-[11px] text-muted">
          <ScrollText size={12} /> {settings?.associationName ?? 'Hunter Association'} · Internal registry system · Unauthorised access is a licensing offence.
        </footer>
      </main>
    </div>
  );
}
