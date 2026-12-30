import React, { startTransition, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Router, UNSAFE_createBrowserHistory as createBrowserHistory } from 'react-router-dom';

import { loadPage } from '../lib/pages';

/**
 * BrowserRouter, plus the two things a phone app does between screens:
 *
 * - the next screen slides in from the side you are heading to, over the one
 *   you are leaving, while the tab bar stays still (`index.css` has the motion);
 * - a new screen opens at its top, and going back lands where you were.
 *
 * It uses the browser's View Transitions. Where those are missing the screen
 * simply changes. Never disables a tap while the motion plays.
 */
const TABS = [
  ['/', '/products', '/cart', '/track-order', '/account'],
  ['/admin', '/admin/orders', '/admin/products', '/admin/coupons'],
];

const headingBack = (action, from, to) => {
  const row = TABS.find((tabs) => tabs.includes(from) && tabs.includes(to));
  if (row) return row.indexOf(to) < row.indexOf(from);
  return action === 'POP';
};

const SmoothRouter = ({ children }) => {
  const [history] = useState(() => createBrowserHistory({ window, v5Compat: true }));
  const [state, setState] = useState({ action: history.action, location: history.location });
  const latest = useRef(history.location);

  useLayoutEffect(() => {
    const scrolls = new Map();
    let swiped = false;
    window.history.scrollRestoration = 'manual';

    // iPhone's edge swipe already animates the page; a second slide would follow it.
    const onPop = (event) => {
      swiped = Boolean(event.hasUAVisualTransition);
    };
    window.addEventListener('popstate', onPop);

    const stop = history.listen(({ action, location }) => {
      const from = latest.current;
      latest.current = location;
      scrolls.set(from.key, window.scrollY);
      const still = action === 'POP' && swiped;
      swiped = false;

      // A filter or a department in the address, not a new screen.
      if (from.pathname === location.pathname) {
        startTransition(() => setState({ action, location }));
        return;
      }

      const show = () => {
        // Tapped on to somewhere else in the meantime.
        if (latest.current !== location) return;
        flushSync(() => setState({ action, location }));
        window.scrollTo(0, action === 'POP' ? scrolls.get(location.key) ?? 0 : 0);
      };

      const go = () => {
        if (latest.current !== location) return;
        if (still || !document.startViewTransition) {
          show();
          return;
        }
        document.documentElement.dataset.heading = headingBack(action, from.pathname, location.pathname)
          ? 'back'
          : 'on';
        const transition = document.startViewTransition(show);
        // Cut short by the next tap: expected, not an error.
        transition.ready.catch(() => {});
        transition.finished.catch(() => {});
      };

      // The old screen stays up until the next one's code is here.
      loadPage(location.pathname).then(go, go);
    });

    return () => {
      stop();
      window.removeEventListener('popstate', onPop);
    };
  }, [history]);

  return (
    <Router location={state.location} navigationType={state.action} navigator={history}>
      {children}
    </Router>
  );
};

export default SmoothRouter;
