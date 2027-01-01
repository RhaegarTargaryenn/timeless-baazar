import React, { startTransition, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Router, UNSAFE_createBrowserHistory as createBrowserHistory } from 'react-router-dom';

import { loadPage } from '../lib/pages';

/**
 * BrowserRouter, plus the two things a phone app does between screens:
 *
 * - the motion says where you went: one tab to another is a quick fade, a step
 *   further in slides over from the right, and a step back slides away again.
 *   The tab bar stays still (`index.css` has the motion);
 * - a new screen opens at its top, and going back lands where you were.
 *
 * It uses the browser's View Transitions. Where those are missing the screen
 * simply changes. Never disables a tap while the motion plays.
 */
const TABS = ['/', '/products', '/cart', '/track-order', '/admin', '/admin/orders', '/admin/products', '/admin/coupons'];

const isAdmin = (path) => path.startsWith('/admin');

/** 'tab' between equals, 'on' for a step further in, 'back' for a step out. */
const headingOf = (action, from, to) => {
  const byAction = action === 'POP' ? 'back' : 'on';
  // Into the admin panel, or out of it.
  if (isAdmin(from) !== isAdmin(to)) return byAction;
  const fromTab = TABS.includes(from);
  const toTab = TABS.includes(to);
  if (fromTab && toTab) return 'tab';
  if (fromTab !== toTab) return toTab ? 'back' : 'on';
  // Two inner screens: a back arrow is a link, so the address decides.
  if (from.startsWith(`${to}/`)) return 'back';
  return to.startsWith(`${from}/`) ? 'on' : byAction;
};

const SmoothRouter = ({ children }) => {
  const [history] = useState(() => createBrowserHistory({ window, v5Compat: true }));
  const [state, setState] = useState({ action: history.action, location: history.location });
  const latest = useRef(history.location);

  useLayoutEffect(() => {
    const scrolls = new Map();
    let swiped = false;
    let running = null;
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
        const { dataset } = document.documentElement;
        dataset.heading = headingOf(action, from.pathname, location.pathname);
        const transition = document.startViewTransition(show);
        running = transition;
        // Cut short by the next tap: expected, not an error.
        transition.ready.catch(() => {});
        transition.finished
          .catch(() => {})
          .then(() => {
            // Gone afterwards, so that changing the theme does not inherit it.
            if (running === transition) delete dataset.heading;
          });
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
