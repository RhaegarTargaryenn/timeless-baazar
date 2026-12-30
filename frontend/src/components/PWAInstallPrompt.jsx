import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Download } from './icons';

import useCartStore from '../store/cartStore';
import { usePwaInstall } from '../lib/pwaInstall';
import { EASE, tap } from '../lib/motion';

/**
 * The unprompted nudge to install the app.
 *
 * It waits for the first item in the cart: asked on arrival, it covered the
 * very products the customer had come to see.
 *
 * It appears at most once per browser: dismissing or installing writes
 * `pwa-prompt-seen`, and nothing clears it. That is deliberate -- a storefront
 * that re-asks on every visit is worse than one that asks once -- so the
 * permanent way in is the "Install app" row on Account, which never hides.
 *
 * The prompt event itself is owned by `lib/pwaInstall`, not by this component;
 * see the note there for why.
 */

const SEEN_KEY = 'pwa-prompt-seen';

const PWAInstallPrompt = () => {
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();
  const [show, setShow] = useState(false);
  const hasItems = useCartStore((state) => state.items.length > 0);

  useEffect(() => {
    if (!canInstall || isInstalled || !hasItems) return undefined;

    let seen = false;
    try {
      seen = localStorage.getItem(SEEN_KEY) === 'true';
    } catch {
      // Private mode can throw on read. Treat it as unseen.
    }
    if (seen) return undefined;

    // Let the page settle before covering part of it.
    const timer = setTimeout(() => setShow(true), 3000);
    return () => clearTimeout(timer);
  }, [canInstall, isInstalled, hasItems]);

  const close = () => {
    setShow(false);
    try {
      localStorage.setItem(SEEN_KEY, 'true');
    } catch {
      // Nothing to do -- the prompt simply reappears next visit.
    }
  };

  const handleInstall = async () => {
    await promptInstall();
    close();
  };

  return (
    <AnimatePresence>
      {show && !isInstalled && (
        <motion.div
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 24, opacity: 0 }}
          transition={{ duration: 0.28, ease: EASE }}
          role="dialog"
          aria-label="Install Timeless Baazar"
          className="fixed inset-x-3 bottom-[calc(9.25rem+env(safe-area-inset-bottom))] sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[380px] z-30 rounded-tile bg-surface-raised border border-line shadow-lift py-3 pl-4 pr-3 flex items-center gap-3"
        >
          <Download className="w-5 h-5 shrink-0 text-brand-600 dark:text-brand-400" />
          <p className="flex-1 min-w-0 text-[14px] leading-[18px] text-ink">
            Keep the shop on your home screen
          </p>
          <motion.button
            type="button"
            whileTap={tap}
            onClick={handleInstall}
            className="h-11 px-5 rounded-full bg-brand-600 text-white text-[14px] font-semibold"
          >
            Install
          </motion.button>
          <button
            type="button"
            onClick={close}
            aria-label="Not now"
            className="press w-11 h-11 -mr-2 -ml-2 shrink-0 flex items-center justify-center text-ink-muted"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default PWAInstallPrompt;
