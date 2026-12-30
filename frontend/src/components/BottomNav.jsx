import React, { useDeferredValue } from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';

import useCartStore from '../store/cartStore';
import { haptic } from '../lib/haptics';
import { spring } from '../lib/motion';
import { Home, Compass, ShoppingCart, Package, User } from './icons';
import { cx } from './ui';

/**
 * The phone's tab bar: a flat shelf across the bottom edge. The selected tab
 * fills in, and its pill slides over from the tab you left. It stays quiet so the
 * food above it, and the cart bar that sits on it, carry the colour.
 */
const TABS = [
  { to: '/', label: 'Home', Icon: Home, end: true },
  { to: '/products', label: 'Explore', Icon: Compass },
  { to: '/cart', label: 'Cart', Icon: ShoppingCart, badge: true },
  { to: '/track-order', label: 'Orders', Icon: Package },
  { to: '/account', label: 'Account', Icon: User },
];

const BottomNav = () => {
  const count = useDeferredValue(
    useCartStore((state) => state.items.reduce((sum, item) => sum + item.quantity, 0))
  );

  return (
    <nav className="sm:hidden fixed inset-x-0 bottom-0 z-40 bg-surface-raised border-t border-line pb-[env(safe-area-inset-bottom)]">
      <ul className="flex h-16">
        {TABS.map(({ to, label, Icon, end, badge }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              end={end}
              onClick={() => haptic('tap')}
              className={({ isActive }) =>
                cx(
                  'h-full flex flex-col items-center justify-center gap-0.5 text-[12px] transition-colors',
                  isActive
                    ? 'text-brand-600 dark:text-brand-400 font-semibold'
                    : 'text-ink-muted font-medium'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative px-4 py-0.5">
                    {isActive && (
                      <motion.span
                        layoutId="tab-pill"
                        transition={spring.layout}
                        className="absolute inset-0 rounded-full bg-brand-600/10 dark:bg-brand-600/30"
                      />
                    )}
                    <Icon className="relative w-6 h-6" weight={isActive ? 'fill' : 'duotone'} />
                    {badge && count > 0 && (
                      <motion.span
                        key={count}
                        initial={{ scale: 0.6 }}
                        animate={{ scale: 1 }}
                        transition={spring.snappy}
                        className="absolute -top-1 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-coral text-white text-[11px] font-semibold flex items-center justify-center"
                      >
                        {count > 9 ? '9+' : count}
                      </motion.span>
                    )}
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default BottomNav;
