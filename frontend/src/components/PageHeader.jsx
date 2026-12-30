import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ChevronLeft } from './icons';

import { MOODS } from '../lib/moods';
import { useThemeColor } from '../lib/useThemeColor';
import { cx } from './ui';

/**
 * Whether there is anywhere to go back to.
 *
 * React Router stamps the first entry of a session with the key `default`, so
 * this is true exactly when the user reached the screen from somewhere else
 * inside the app. Opening `/cart` directly in a new tab therefore shows no back
 * button rather than one that does nothing.
 */
export const useCanGoBack = () => useLocation().key !== 'default';

/** The round button that sits on a coloured band. */
export const BandButton = ({ label, className, children, ...rest }) => (
  <button
    type="button"
    aria-label={label}
    className={cx(
      'press shrink-0 w-11 h-11 rounded-full bg-white/55 text-[#1d2419] flex items-center justify-center',
      className
    )}
    {...rest}
  >
    {children}
  </button>
);

/**
 * A screen's title on its own colour, ending in the white lip the page slides
 * under. It sticks, so back is always in reach. `below` sits on the lip. `wide` is
 * for the admin screens, whose tables need the room.
 */
const PageHeader = ({ title, mood = MOODS.sun, back = true, onBack, right, below, wide = false }) => {
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();
  const width = wide ? 'max-w-6xl' : 'max-w-3xl';
  useThemeColor(mood);

  // An explicit handler is a within-screen move (a detail view returning to its
  // list), which is always available; the history fallback is not.
  const showBack = back && (Boolean(onBack) || canGoBack);

  return (
    <header
      style={{ backgroundColor: mood }}
      className="sticky top-0 sm:top-14 z-30 transition-colors duration-300 pt-[calc(env(safe-area-inset-top)+0.75rem)]"
    >
      <div className={cx(width, 'mx-auto h-12 px-4 flex items-center gap-3')}>
        {showBack && (
          <BandButton label="Go back" onClick={() => (onBack ? onBack() : navigate(-1))}>
            <ChevronLeft className="w-5 h-5" />
          </BandButton>
        )}
        <h1 className="flex-1 min-w-0 truncate text-[25px] font-bold !text-[#1d2419]">{title}</h1>
        {right}
      </div>
      <div className="mt-3 pt-5 rounded-t-[28px] bg-surface">
        {below && <div className={cx(width, 'mx-auto')}>{below}</div>}
      </div>
    </header>
  );
};

export default PageHeader;
