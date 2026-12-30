import React, { forwardRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Minus, Plus, X, ShoppingBag, Trash2 } from '../components/icons';

import useCartStore from '../store/cartStore';
import { Price } from '../components/ProductCard';
import ProductPhoto from '../components/ProductPhoto';
import Rupees from '../components/Rupees';
import { Button, EmptyState, cx } from '../components/ui';
import PageHeader, { BandButton } from '../components/PageHeader';
import { MOODS } from '../lib/moods';
import { haptic } from '../lib/haptics';
import { pageIn, spring, tap, gridItem, gridContainer, EASE } from '../lib/motion';

/**
 * The cart: one row per line, with the checkout button always in reach.
 */

// forwardRef because AnimatePresence's popLayout measures the row it removes.
const CartLine = forwardRef(({ item }, ref) => {
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);

  return (
    <motion.div
      ref={ref}
      variants={gridItem}
      layout
      exit={{ opacity: 0, x: -40, transition: { duration: 0.18 } }}
      transition={spring.layout}
      className="flex gap-3 sm:gap-4 py-4 border-b border-line"
    >
      <ProductPhoto src={item.image} className="w-[88px] self-start shrink-0 rounded-[20px]" />

      <div className="flex-1 min-w-0">
        <div className="flex items-start gap-2">
          <h3 className="flex-1 min-w-0 text-[16px] font-medium tracking-normal text-ink leading-[20px] line-clamp-2">
            {item.name}
          </h3>
          <motion.button
            whileTap={tap}
            onClick={() => removeItem(item.productId, item.variantId)}
            aria-label={`Remove ${item.name}`}
            className="shrink-0 -mt-2.5 -mb-3 -mr-2.5 w-10 h-10 flex items-center justify-center text-ink-faint hover:text-coral transition-colors"
          >
            <X className="w-[18px] h-[18px]" />
          </motion.button>
        </div>

        <p className="mt-0.5 text-[14px] leading-[18px] text-ink-muted line-clamp-1">
          {item.variantLabel}
          {item.nameHindi ? `, ${item.nameHindi}` : ''}
        </p>

        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="h-10 flex items-center rounded-full bg-brand-600 text-white">
            <button
              type="button"
              onClick={() => updateQuantity(item.productId, item.variantId, item.quantity - 1)}
              aria-label="Reduce quantity"
              className="w-10 h-full flex items-center justify-center"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="min-w-[20px] text-center text-[15px] font-semibold tabular">
              {item.quantity}
            </span>
            <button
              type="button"
              onClick={() => updateQuantity(item.productId, item.variantId, item.quantity + 1)}
              aria-label="Increase quantity"
              className="w-10 h-full flex items-center justify-center"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <Price
            paise={item.price * item.quantity}
            className="shrink-0 text-[16px] sm:text-[18px] tracking-[0.1px]"
          />
        </div>
      </div>
    </motion.div>
  );
});

CartLine.displayName = 'CartLine';

const Cart = () => {
  const navigate = useNavigate();
  const items = useCartStore((state) => state.items);
  const getTotal = useCartStore((state) => state.getTotal);
  const clearCart = useCartStore((state) => state.clearCart);

  /**
   * Emptying the cart sits behind a confirm, and an inline one.
   *
   * A "Clear all" existed on this screen before and was removed because it
   * opened a `window.confirm` -- a system dialog that looks nothing like the
   * app, blocks the page, and reads as a browser warning rather than a question
   * the shop is asking. This is the pattern AdminOrders uses to cancel an
   * order: the control swaps for the question in place.
   */
  const [confirming, setConfirming] = useState(false);

  /*
    Only worth offering with more than one line -- with a single row its own X
    already does the job, and a second control for the same outcome is clutter.
    Removing rows by hand while the strip is open can drop the cart below that,
    so the state is closed here rather than left stranded over a list it no
    longer applies to.
  */
  const canClearAll = items.length > 1;

  useEffect(() => {
    if (!canClearAll) setConfirming(false);
  }, [canClearAll]);

  const subtotal = getTotal();

  const handleClear = () => {
    /*
      `clearCart` is deliberately silent in the store: it also runs on a
      successful order, where Checkout already fires `success` and a second
      buzz on top of it reads as a rattle. A clear the customer asked for does
      want an answer, so the feedback lives at this call site.
    */
    haptic('warning');
    clearCart();
    setConfirming(false);
  };

  return (
    <motion.div {...pageIn} className="min-h-screen bg-surface flex flex-col">
      {/* ── Header ───────────────────────────────────────────────────────── */}
      <PageHeader
        title="My cart"
        mood={MOODS.mint}
        right={
          canClearAll && (
            <BandButton
              label={confirming ? 'Keep my items' : 'Remove everything from the cart'}
              aria-expanded={confirming}
              onClick={() => {
                haptic('tap');
                setConfirming((open) => !open);
              }}
            >
              <Trash2 className="w-5 h-5" />
            </BandButton>
          )
        }
        /*
          The question goes inside the bar, not after it: the slot holding the
          icon is 40px wide and a sentence with two buttons does not fit there,
          and rendered as a sibling the strip would need its own sticky offset
          -- this bar's height as a magic number. `overflow-hidden` on the
          collapsing wrapper keeps the rows from showing through as it opens.
        */
        below={
          <AnimatePresence initial={false}>
            {confirming && (
              <motion.div
                key="clear-confirm"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: EASE }}
                className="overflow-hidden"
              >
                <div className="flex items-center gap-2 mx-4 mb-2 pl-4 pr-2 py-2 rounded-[20px] bg-surface-sunken">
                  <p className="flex-1 text-[15px] text-ink">
                    Remove all {items.length} items?
                  </p>
                  <Button size="sm" variant="secondary" onClick={() => setConfirming(false)}>
                    Keep
                  </Button>
                  <Button size="sm" variant="danger" onClick={handleClear}>
                    Clear all
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="w-10 h-10" weight="duotone" />}
          title="Your cart is empty"
          message="Add some dal, rice or masala and it will show up here."
          action={<Button to="/products">Start shopping</Button>}
        />
      ) : (
        <>
          {/*
            The last row's own hairline is hidden, so the list does not end on a
            rule immediately above the button.
          */}
          <motion.div
            variants={gridContainer}
            initial="initial"
            animate="animate"
            className="flex-1 w-full max-w-3xl mx-auto px-4 [&>div:last-child]:border-b-0"
          >
            <AnimatePresence mode="popLayout">
              {items.map((item) => (
                <CartLine key={`${item.productId}-${item.variantId}`} item={item} />
              ))}
            </AnimatePresence>
          </motion.div>

          {/*
            Sticky rather than pinned: the design's button sits at the foot of
            the screen, and on a long cart it has to stay reachable without the
            customer scrolling to the end. It clears the bottom nav.
          */}
          <div
            className={cx(
              'sticky bottom-0 z-20 w-full max-w-3xl mx-auto bg-surface px-4 pt-3',
              'pb-[calc(4.75rem+env(safe-area-inset-bottom))] sm:pb-5'
            )}
          >
            <motion.button
              whileTap={tap}
              onClick={() => navigate('/checkout')}
              className="w-full h-[60px] px-6 rounded-full bg-brand-600 text-white text-[17px] font-semibold flex items-center justify-between"
            >
              {/* Indicative only: the server recomputes every price when the order is placed. */}
              <Rupees paise={subtotal} />
              Go to checkout
            </motion.button>
          </div>
        </>
      )}
    </motion.div>
  );
};

export default Cart;
