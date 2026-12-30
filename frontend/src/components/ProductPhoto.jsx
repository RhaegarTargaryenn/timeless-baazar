import React, { forwardRef } from 'react';

import tiles from '../lib/productTiles.json';
import { Package } from './icons';
import { cx } from './ui';

/**
 * Product pictures.
 *
 * The shop's bundled photos are white bowls on grey. `public/Products/cut/` has
 * each bowl cut out of its background at two sizes, and `productTiles.json` maps
 * it to a tile colour taken from the food itself. Anything else, such as a photo
 * the shop uploads later, is shown whole on a plain tile.
 */
// These files are cached for a year. Raise it whenever a cut-out changes.
const CUT_VERSION = 2;

const keyOf = (src) => {
  const name = /^\/Products\/([^/]+)\.jpg$/i.exec(src ?? '')?.[1];
  return name && tiles[name] ? name : null;
};

export const tileColour = (src) => tiles[keyOf(src)] ?? null;

/** Just the picture, with no tile behind it. */
export const Bowl = forwardRef(({ src, alt = '', large = false, className, ...rest }, ref) => {
  const key = keyOf(src);
  return (
    <img
      ref={ref}
      src={key ? `/Products/cut/${encodeURIComponent(key)}${large ? '-lg' : ''}.webp?v=${CUT_VERSION}` : src}
      alt={alt}
      width={large ? 800 : 380}
      height={large ? 800 : 380}
      decoding="async"
      draggable={false}
      className={cx('object-contain select-none', className)}
      {...rest}
    />
  );
});
Bowl.displayName = 'Bowl';

const ProductPhoto = forwardRef(({ src, alt = '', className, bowlClassName }, ref) => (
  <span
    style={{ '--tile': tileColour(src) ?? undefined }}
    className={cx('tile block aspect-square overflow-hidden', className)}
  >
    {src ? (
      <Bowl
        ref={ref}
        src={src}
        alt={alt}
        loading="lazy"
        className={cx('w-full h-full', bowlClassName)}
      />
    ) : (
      <span className="w-full h-full flex items-center justify-center text-ink-faint">
        <Package className="w-8 h-8" weight="regular" />
      </span>
    )}
  </span>
));
ProductPhoto.displayName = 'ProductPhoto';

export default ProductPhoto;
