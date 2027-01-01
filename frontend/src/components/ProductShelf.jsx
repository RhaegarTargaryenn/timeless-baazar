import React, { memo, useRef, useState } from 'react';

import { AddControl, Price } from './ProductCard';
import ProductDetailsModal from './ProductDetailsModal';
import { Bowl, tileColour } from './ProductPhoto';
import { Package } from './icons';
import { Skeleton, cx } from './ui';

/**
 * One product: a glass card with its bowl floating in it.
 *
 * `wide` is the lead card of a department. It takes the whole row and says why.
 */
const GlassCard = memo(({ product, wide = false, note }) => {
  const [origin, setOrigin] = useState(null);
  const [opened, setOpened] = useState(false);
  const photo = useRef(null);

  const variants = product.variants ?? [];
  const variant = variants[variants.length - 1] ?? null;
  const off =
    variant?.mrp > variant?.price
      ? Math.round(((variant.mrp - variant.price) / variant.mrp) * 100)
      : 0;
  const src = product.images?.[0];

  return (
    <>
      <article
        onClick={() => {
          setOpened(true);
          setOrigin(photo.current?.getBoundingClientRect() ?? {});
        }}
        style={{
          '--tile': tileColour(src) ?? undefined,
          // The glow: its two radii and its centre, always 10px clear of the edge.
          '--rx': wide ? '25cqi' : 'calc(50cqi - 10px)',
          '--ry': wide ? '74px' : 'min(36cqi, 104px)',
          '--x': wide ? 'calc(75cqi - 10px)' : '50cqi',
          '--y': 'calc(var(--ry) + 10px)',
        }}
        className={cx(
          'glass-card press group relative min-w-0 h-full cursor-pointer',
          !variant && 'opacity-50'
        )}
      >
        <div
          className={cx(
            'glass relative h-full rounded-[28px]',
            wide ? 'min-h-[168px] p-4 pr-[50%] flex flex-col justify-center' : 'px-3.5 pb-3.5 pt-[calc(min(86cqi,240px)-14px)]'
          )}
        >
          <span
            className={cx(
              'hover-shadow absolute h-5',
              wide ? 'right-[calc(10cqi+10px)] bottom-1 w-[30cqi]' : 'left-[20%] top-[calc(min(86cqi,240px)-36px)] w-[60%]'
            )}
          />
          {note && <p className="mb-1.5 text-[14px] leading-[18px] text-ink-muted">{note}</p>}
          <h3
            className={cx(
              'font-bold tracking-normal line-clamp-2',
              wide ? 'text-[22px] leading-[25px]' : 'text-[16px] leading-[20px]'
            )}
          >
            {product.name}
          </h3>
          {product.nameHindi && (
            <p lang="hi" className="text-[14px] leading-[21px] text-ink-muted line-clamp-1">
              {product.nameHindi}
            </p>
          )}
          {variant ? (
            <div className="mt-1.5">
              <p className="flex flex-wrap items-baseline gap-x-1.5">
                <Price paise={variant.price} className={wide ? 'text-[28px]' : 'text-[21px]'} />
                <span className="text-[14px] text-ink-muted">{variant.label}</span>
              </p>
              {off > 0 && <p className="text-[14px] font-bold text-brand-600">{off}% off</p>}
            </div>
          ) : (
            <p className="mt-1.5 text-[14px] text-ink-muted">Out of stock</p>
          )}
        </div>

        <div
          className={cx(
            'hover-bowl absolute aspect-square pointer-events-none',
            wide ? 'right-[calc(25cqi+10px-min(24cqi,100px))] -top-5 w-[min(48cqi,200px)]' : 'inset-x-0 mx-auto -top-6 w-[86%] max-w-[240px]'
          )}
        >
          {src ? (
            <Bowl ref={photo} src={src} large={wide} loading="lazy" className="bowl-lift w-full h-full" />
          ) : (
            <Package ref={photo} className="w-12 h-12 mx-auto mt-16 text-ink-faint" />
          )}
        </div>

        {variant && (
          <div
            className={cx(
              'absolute right-2.5',
              // Beside the bowl's foot, so the stepper never covers the price.
              wide ? 'bottom-2.5' : 'top-[calc(min(86cqi,240px)-64px)]'
            )}
          >
            <AddControl product={product} variant={variant} photo={photo} />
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
GlassCard.displayName = 'GlassCard';

// Straight rows; a last row that is not full sits in the middle.
const ROWS =
  'flex flex-wrap justify-center gap-x-3 sm:gap-x-5 gap-y-4 sm:gap-y-5 pt-4 sm:pt-5 pb-9';
const CELL =
  'w-[calc((100%-12px)/2)] sm:w-[calc((100%-40px)/3)] lg:w-[calc((100%-80px)/5)]';

const ProductShelf = ({ lead, products, note }) => (
  <>
    {lead && (
      <div className="pt-5 sm:max-w-xl sm:mx-auto [container-type:inline-size]">
        <GlassCard product={lead} wide note={note} />
      </div>
    )}
    <div className={ROWS}>
      {products.map((product) => (
        <div key={product._id} className={cx('[container-type:inline-size]', CELL)}>
          <GlassCard product={product} />
        </div>
      ))}
    </div>
  </>
);

/** The same shapes, while the products are on their way. */
export const ProductShelfSkeleton = () => (
  <>
    <Skeleton className="mt-5 h-[168px] rounded-[28px] sm:max-w-xl sm:mx-auto" />
    <div className={ROWS}>
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className={CELL}>
          <Skeleton className="h-[200px] rounded-[28px]" />
        </div>
      ))}
    </div>
  </>
);

export default ProductShelf;
