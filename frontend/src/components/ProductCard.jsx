import React, { memo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Minus } from './icons';

import useCartStore from '../store/cartStore';
import ProductDetailsModal from './ProductDetailsModal';
import ProductPhoto from './ProductPhoto';
import { flyToCart } from '../lib/flyToCart';
import { EASE } from '../lib/motion';
import { cx, Skeleton } from './ui';

export const PRODUCT_GRID =
  'grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-5';

/** Whole rupees almost everywhere here, so paise only show when there are any. */
export const Price = ({ paise, className }) => {
  const paisePart = paise % 100;

  return (
    <span className={cx('font-bold text-ink tabular leading-none', className)}>
      ₹{Math.floor(paise / 100).toLocaleString('en-IN')}
      {paisePart > 0 && (
        <sup className="text-[0.65em] font-bold ml-px">{String(paisePart).padStart(2, '0')}</sup>
      )}
    </span>
  );
};

/**
 * A round plus that opens leftwards into − 1 + once the item is in the cart.
 * The plus never moves, so a second tap in the same spot adds another.
 */
const AddControl = ({ product, variant, photo }) => {
  const addItem = useCartStore((state) => state.addItem);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const quantity = useCartStore(
    (state) =>
      state.items.find(
        (item) => item.productId === product._id && item.variantId === variant._id
      )?.quantity ?? 0
  );
  const inCart = quantity > 0;

  // The whole card opens the details, so taps here must not reach it.
  const act = (run) => (event) => {
    event.stopPropagation();
    run();
  };

  return (
    <div
      onClick={(event) => event.stopPropagation()}
      className="relative h-11 flex items-center justify-end text-white"
    >
      <AnimatePresence initial={false}>
        {inCart && (
          <motion.div
            initial={{ clipPath: 'inset(0 0 0 70% round 22px)', opacity: 0 }}
            animate={{ clipPath: 'inset(0 0 0 0% round 22px)', opacity: 1 }}
            exit={{ clipPath: 'inset(0 0 0 70% round 22px)', opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="absolute right-0 inset-y-0 w-[116px] rounded-full bg-brand-600 flex items-center"
          >
            <button
              type="button"
              onClick={act(() => updateQuantity(product._id, variant._id, quantity - 1))}
              aria-label={`Remove one ${product.name}`}
              className="press w-11 h-11 flex items-center justify-center"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="flex-1 text-center text-[16px] font-semibold tabular" aria-live="polite">
              {quantity}
            </span>
            <span className="w-11" />
          </motion.div>
        )}
      </AnimatePresence>
      <button
        type="button"
        onClick={act(() => {
          if (inCart) updateQuantity(product._id, variant._id, quantity + 1);
          else addItem(product, variant, 1);
          flyToCart(photo.current);
        })}
        aria-label={inCart ? `Add one more ${product.name}` : `Add ${product.name} to cart`}
        className="press relative w-11 h-11 rounded-full bg-brand-600 flex items-center justify-center"
      >
        <Plus className="w-5 h-5" />
      </button>
    </div>
  );
};

export const ProductCardSkeleton = () => (
  <div>
    <Skeleton className="aspect-square rounded-tile" />
    <Skeleton className="h-5 w-2/3 mt-3 rounded-md" />
    <Skeleton className="h-4 w-1/2 mt-2 rounded-md" />
  </div>
);

/**
 * A product: its bowl on a tile the colour of the food.
 *
 * `wide` is the lead card of a department. It takes the whole row and says why
 * it is there.
 */
const ProductCard = memo(({ product, wide = false, note }) => {
  const [origin, setOrigin] = useState(null);
  // The sheet is only built for a card once that card has been tapped.
  const [opened, setOpened] = useState(false);
  const photo = useRef(null);

  // The API already strips variants the shop marked out of stock.
  const variants = product.variants ?? [];
  const variant = variants[variants.length - 1] ?? null;

  // A badge only where the shop entered a real list price.
  const hasDiscount = variant?.mrp != null && variant.mrp > variant.price;

  const price = variant ? (
    <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
      <Price paise={variant.price} className={wide ? 'text-[26px]' : 'text-[19px]'} />
      <span className="text-[14px] text-ink-muted">{variant.label}</span>
      {hasDiscount && (
        <span className="text-[13px] text-ink-muted line-through tabular">
          ₹{Math.round(variant.mrp / 100)}
        </span>
      )}
    </p>
  ) : (
    <p className="mt-1.5 text-[14px] text-ink-muted">Out of stock</p>
  );

  const name = (
    <>
      <h3
        className={cx(
          'font-semibold tracking-normal line-clamp-2',
          wide ? 'text-[20px] leading-[23px] sm:text-[24px] sm:leading-[28px]' : 'text-[16px] leading-[20px]'
        )}
      >
        {product.name}
      </h3>
      {product.nameHindi && (
        <p lang="hi" className="text-[14px] leading-[21px] text-ink-muted line-clamp-1">
          {product.nameHindi}
        </p>
      )}
    </>
  );

  const add = variant && <AddControl product={product} variant={variant} photo={photo} />;

  return (
    <>
      <article
        onClick={() => {
          setOpened(true);
          setOrigin(photo.current?.getBoundingClientRect() ?? {});
        }}
        className={cx('group min-w-0 cursor-pointer', wide && 'col-span-2', !variant && 'opacity-50')}
      >
        <div className="relative">
          <ProductPhoto
            ref={photo}
            src={product.images?.[0]}
            className={cx('rounded-tile', wide && '!aspect-[2/1]')}
            bowlClassName={cx('bowl-lift', wide && 'ml-auto !w-[54%]')}
          />
          {wide && (
            <div className="absolute inset-y-0 left-0 w-[46%] pl-4 sm:pl-6 flex flex-col justify-center">
              {note && <p className="mb-1.5 text-[14px] leading-[18px] text-ink-muted">{note}</p>}
              {name}
              {price}
            </div>
          )}
          {hasDiscount && !wide && (
            <span className="absolute top-3 left-3 px-2.5 py-1.5 rounded-full bg-ink text-surface text-[12px] leading-none font-semibold">
              {Math.round(((variant.mrp - variant.price) / variant.mrp) * 100)}% off
            </span>
          )}
          <div className="absolute right-2 bottom-2">{add}</div>
        </div>
        {!wide && (
          <div className="pt-2.5 px-1">
            {name}
            {price}
          </div>
        )}
      </article>

      {opened && (
        <ProductDetailsModal
          product={product}
          origin={origin}
          isOpen={origin !== null}
          onClose={() => setOrigin(null)}
        />
      )}
    </>
  );
});

ProductCard.displayName = 'ProductCard';

export default ProductCard;
