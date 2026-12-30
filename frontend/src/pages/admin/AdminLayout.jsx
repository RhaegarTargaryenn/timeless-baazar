import React from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';

import { Package, Ticket, Store, LogOut, Receipt, Home, Moon, Sun } from '../../components/icons';
import TabBar from '../../components/TabBar';
import { BandButton } from '../../components/PageHeader';
import { IconButton, cx } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const TABS = [
  // `end` because this one sits at the index route: without it every /admin/*
  // path counts as a match and Home stays lit on every screen.
  { to: '/admin', label: 'Home', Icon: Home, end: true },
  { to: '/admin/orders', label: 'Orders', Icon: Receipt },
  { to: '/admin/products', label: 'Products', Icon: Package },
  { to: '/admin/coupons', label: 'Offers', Icon: Ticket },
];

/** Dark mode, the shop, sign out. In the top bar when wide, on Home's band on a phone. */
export const AdminActions = ({ band = false }) => {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const Press = band ? BandButton : IconButton;

  return (
    <>
      <Press
        label={isDark ? 'Light mode' : 'Dark mode'}
        onClick={(event) => toggleTheme(event.currentTarget)}
      >
        {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
      </Press>
      <Press label="View the shop" onClick={() => navigate('/')}>
        <Store className="w-5 h-5" />
      </Press>
      <Press label="Sign out" onClick={signOut}>
        <LogOut className="w-5 h-5" />
      </Press>
    </>
  );
};

/**
 * Shell for the admin panel. It dresses like the shop: each screen paints its
 * own coloured band, with the tab bar below on a phone and a top bar when wide.
 */
const AdminLayout = () => (
  <div className="min-h-screen bg-surface pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-10">
    <header className="hidden sm:block sticky top-0 z-40 bg-surface-raised border-b border-line">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-3">
        <Link to="/admin" className="flex items-center gap-2.5">
          <span className="w-9 h-9 shrink-0 rounded-[10px] bg-brand-50 flex items-center justify-center">
            <img src="/design/logo-carrot.svg" alt="" className="w-[21px] h-6" />
          </span>
          <span className="text-lg font-semibold text-ink tracking-tight whitespace-nowrap">
            Shop admin
          </span>
        </Link>

        <nav className="flex items-center gap-1 ml-4">
          {TABS.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cx(
                  'px-3 py-2 rounded-xl text-sm font-semibold transition-colors',
                  isActive
                    ? 'text-brand-600 bg-brand-50 dark:bg-brand-950/40'
                    : 'text-ink-muted hover:text-ink'
                )
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-0.5">
          <AdminActions />
        </div>
      </div>
    </header>

    <main>
      <Outlet />
    </main>

    <TabBar tabs={TABS} />
  </div>
);

export default AdminLayout;
