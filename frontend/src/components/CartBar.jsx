import React, { useDeferredValue } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';

import useCartStore from '../store/cartStore';
import { EASE, spring } from '../lib/motion';
import { ChevronRight } from './icons';
import ProductPhoto from './ProductPhoto';
import Rupees from './Rupees';

/**
 * The bag so far: the bowls you picked, a running total, one tap to the cart.
 * Bowls added from a card fly here. Phones only; the desktop header has the cart.
 */
const CartBar = () => {
  // A beat behind on purpose: the button you tapped answers first.
  const items = useDeferredValue(useCartStore((state) => state.items));
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <AnimatePresence initial={false}>
      {count > 0 && (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ duration: 0.32, ease: EASE }}
          className="cart-bar sm:hidden fixed inset-x-3 z-30 bottom-[calc(4.5rem+env(safe-area-inset-bottom))]"
        >
          <Link
            to="/cart"
            className="press h-16 pl-2.5 pr-4 rounded-[22px] bg-brand-600 text-white flex items-center gap-3 shadow-lift"
          >
            <span data-cart-target className="flex -space-x-5">
              <AnimatePresence initial={false} mode="popLayout">
                {items.slice(-3).map((item) => (
                  <motion.span
                    key={`${item.productId}-${item.variantId}`}
                    layout
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.8, opacity: 0 }}
                    transition={spring.snappy}
                    className="block w-11 h-11"
                  >
                    <ProductPhoto
                      src={item.image}
                      className="w-11 rounded-full ring-2 ring-brand-600"
                    />
                  </motion.span>
                ))}
              </AnimatePresence>
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[18px] leading-[22px] font-bold">
                <Rupees paise={total} />
              </span>
              <span className="block text-[13px] leading-[16px] text-white/85 tabular">
                {count} {count === 1 ? 'item' : 'items'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-[16px] font-semibold">
              View cart
              <ChevronRight className="w-4 h-4" />
            </span>
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CartBar;
