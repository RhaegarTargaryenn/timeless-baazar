import React, { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  animate,
  AnimatePresence,
  motion,
  useDragControls,
  useIsPresent,
  useMotionValue,
  useTransform,
} from 'framer-motion';
import { Minus, Plus, X } from './icons';

import useCartStore from '../store/cartStore';
import { Price } from './ProductCard';
import { Bowl, tileColour } from './ProductPhoto';
import Rupees from './Rupees';
import RubberSegment from './reactbits/RubberSegment';
import { formatRupees } from '../lib/api';
import { flyToCart } from '../lib/flyToCart';
import { spring } from '../lib/motion';
import { cx } from './ui';

/** "500 g" -> 500, "1 kg" -> 1000. Null for anything not sold by weight. */
const gramsOf = (label) => {
  const match = /^([\d.]+)\s*(kg|g)$/i.exec((label ?? '').trim());
  return match ? Number(match[1]) * (match[2].toLowerCase() === 'kg' ? 1000 : 1) : null;
};

const DRAWER = [0.32, 0.72, 0, 1];

const Sheet = ({ product, origin, onClose }) => {
  const variants = product.variants ?? [];
  const images = product.images ?? [];

  const [variantId, setVariantId] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const addItem = useCartStore((state) => state.addItem);
  const drag = useDragControls();
  const flight = useRef(null);
  const panel = useRef(null);
  const height = useRef(700);
  const lastMove = useRef({ at: 0, speed: 0 });
  const present = useIsPresent();

  // Where the sheet is. The dark behind it is read from the same number, so it
  // clears exactly as far as the sheet has been pulled, even mid-gesture.
  const y = useMotionValue(60);
  const shown = useMotionValue(0);
  const dim = useTransform([y, shown], ([at, on]) => on * Math.min(1, Math.max(0, 1 - at / height.current)));
  const bowl = useRef(null);

  const variant =
    variants.find((v) => v._id === variantId) ?? variants[variants.length - 1] ?? null;

  useLayoutEffect(() => {
    height.current = panel.current?.offsetHeight ?? height.current;
    const rise = animate(y, 0, { duration: 0.42, ease: DRAWER });
    const darken = animate(shown, 1, { duration: 0.22 });
    return () => {
      rise.stop();
      darken.stop();
    };
  }, [y, shown]);

  const onDrag = (_, info) => {
    if (!info.delta.y) return;
    const now = performance.now();
    lastMove.current = {
      speed: (info.delta.y / Math.max(now - lastMove.current.at, 8)) * 1000,
      at: now,
    };
  };

  // Let go: a pull past a third, or a flick down, closes it. A flick back up wins.
  const onDragEnd = (event, info) => {
    const cancelled = event.type === 'pointercancel';
    const rested = performance.now() - lastMove.current.at > 50;
    const speed = cancelled || rested ? 0 : lastMove.current.speed;
    if (!cancelled && speed > -200 && (info.offset.y > height.current / 3 || speed > 500)) onClose();
    else animate(y, 0, { type: 'spring', duration: 0.45, bounce: 0.12, velocity: speed });
  };

  // The page behind must not scroll while this is over it.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // The bowl travels from the card that was tapped to its place in the sheet.
  useLayoutEffect(() => {
    const node = flight.current;
    if (!node || !origin?.width) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const rest = node.getBoundingClientRect();
    const dx = origin.left + origin.width / 2 - (rest.left + rest.width / 2);
    const dy = origin.top + origin.height / 2 - (rest.top + rest.height / 2);
    const flown = node.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${origin.width / rest.width})` },
        { transform: 'none' },
      ],
      { duration: 460, easing: `cubic-bezier(${DRAWER.join(',')})` }
    );
    return () => flown.cancel();
  }, [origin]);

  // Half a kilo is a smaller bowl than a kilo.
  const heaviest = Math.max(...variants.map((v) => gramsOf(v.label) ?? 0));
  const grams = gramsOf(variant?.label);
  const size = grams && heaviest ? 0.72 + 0.28 * (grams / heaviest) : 1;

  const handleAdd = () => {
    if (!variant) return;
    addItem(product, variant, quantity);
    flyToCart(bowl.current);
    onClose();
  };

  return (
    <div
      className={cx(
        'fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center',
        // On its way out it must not swallow the next tap.
        !present && 'pointer-events-none'
      )}
    >
      <motion.div
        style={{ opacity: dim }}
        onClick={onClose}
        className="absolute inset-0 bg-black/45"
      />
      <motion.div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={product.name}
        drag="y"
        dragListener={false}
        dragControls={drag}
        dragConstraints={{ top: 0 }}
        dragElastic={0.08}
        dragMomentum={false}
        onDrag={onDrag}
        onDragEnd={onDragEnd}
        style={{ y, '--tile': tileColour(images[0]) ?? undefined }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        // A spring, so it leaves at the speed the finger gave it.
        exit={{ y: height.current + 40, transition: { type: 'spring', duration: 0.32, bounce: 0 } }}
        transition={{ duration: 0.14 }}
        className="relative w-full sm:max-w-[460px] max-h-[94dvh] flex flex-col overflow-hidden tile product-sheet rounded-t-[32px] sm:rounded-[32px]"
      >
        <div
          onPointerDown={(event) => drag.start(event)}
          style={{ touchAction: 'none' }}
          className="relative shrink-0 h-[340px] max-h-[42dvh] flex items-end justify-center cursor-grab active:cursor-grabbing"
        >
          <span className="sheet-rings" />
          <span className="absolute top-2.5 left-1/2 -ml-5 w-10 h-1 rounded-full bg-black/20 dark:bg-white/30" />
          {images[0] && (
            <div ref={flight} className="relative h-[92%] aspect-square">
              <motion.div
                initial={false}
                animate={{ scale: size }}
                transition={spring.layout}
                style={{ originY: 0.9 }}
                className="w-full h-full"
              >
                <span className="bowl-shadow" />
                <Bowl ref={bowl} src={images[0]} alt={product.name} large className="relative w-full h-full" />
              </motion.div>
            </div>
          )}
          <button
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onClose}
            aria-label="Close"
            className="press absolute top-3 right-3 w-11 h-11 rounded-full sheet-glass text-ink flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="sheet-glass relative min-h-0 flex flex-col mx-3 mb-[max(0.75rem,env(safe-area-inset-bottom))] rounded-[28px]">
          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-5 pb-4 text-center">
            <h2 className="text-[28px] leading-[32px]">{product.name}</h2>
            {product.nameHindi && (
              <p lang="hi" className="text-[18px] text-ink-muted">
                {product.nameHindi}
              </p>
            )}

            {variants.length > 0 && (
              <RubberSegment
                aria-label="Size"
                className="size-picker mt-4 w-full"
                items={variants.map((option) => ({
                  value: option._id,
                  label: (
                    <span className="block text-center">
                      <span className="block text-[14px] leading-[20px] text-ink-muted">
                        {option.label}
                      </span>
                      <span className="inline-flex items-baseline gap-1.5">
                        <Price paise={option.price} className="text-[19px]" />
                        {option.mrp != null && option.mrp > option.price && (
                          <span className="text-[13px] text-ink-muted line-through tabular">
                            {formatRupees(option.mrp)}
                          </span>
                        )}
                      </span>
                    </span>
                  ),
                }))}
                value={variant._id}
                onChange={setVariantId}
                height={72}
                radius={22}
                trackColor="var(--sheet-well)"
                thumbColor="var(--sheet-thumb)"
                textColor="rgb(var(--ink))"
                activeTextColor="rgb(var(--ink))"
              ringColor="var(--sheet-pick)"
              />
            )}

            {product.description && (
              <p className="mt-4 text-[15px] leading-[23px] text-ink-muted">{product.description}</p>
            )}
          </div>

          <div className="shrink-0 flex gap-2.5 px-4 pb-4">
            {variant ? (
              <>
                <div className="h-[60px] flex items-center rounded-full bg-[var(--sheet-well)] text-ink">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    aria-label="Reduce quantity"
                    className="press w-12 max-[359px]:w-10 h-full flex items-center justify-center disabled:opacity-35"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="min-w-[22px] text-center text-[18px] font-semibold tabular">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                    aria-label="Increase quantity"
                    className="press w-12 max-[359px]:w-10 h-full flex items-center justify-center"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleAdd}
                  className="press flex-1 h-[60px] px-5 max-[359px]:px-4 rounded-full bg-brand-600 text-white text-[18px] max-[359px]:text-[16px] whitespace-nowrap font-semibold flex items-center justify-between"
                >
                  Add to cart
                  <Rupees paise={variant.price * quantity} />
                </button>
              </>
            ) : (
              <p className="flex-1 h-[60px] flex items-center justify-center text-ink-muted">
                Out of stock
              </p>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

/**
 * Product details: a sheet you can throw away downwards.
 *
 * An overlay rather than a route, so closing returns the customer to the exact
 * spot on the shelf. A portal, so it escapes the card's stacking context; the
 * wrapper stops its clicks bubbling back up to that card.
 */
const ProductDetailsModal = memo(({ product, origin, isOpen, onClose }) => {
  // Keep `onClose` stable for the sheet's effects.
  const latest = useRef(onClose);
  latest.current = onClose;
  const close = useRef(() => latest.current()).current;

  return createPortal(
    <div onClick={(event) => event.stopPropagation()}>
      <AnimatePresence>
        {isOpen && product && <Sheet product={product} origin={origin} onClose={close} />}
      </AnimatePresence>
    </div>,
    document.body
  );
});

ProductDetailsModal.displayName = 'ProductDetailsModal';

export default ProductDetailsModal;
