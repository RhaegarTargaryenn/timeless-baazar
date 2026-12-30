/**
 * Send a copy of the product's bowl into the cart.
 *
 * It answers "where did that go?": the bowl leaves the card you tapped and lands
 * on whatever is marked `data-cart-target`. Two nested elements, one per axis,
 * give the path its curve. Nothing waits for it, so tapping fast is always safe.
 */
export const flyToCart = (image) => {
  if (!image || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const from = image.getBoundingClientRect();

  // The first item added is what makes the cart bar appear, a few frames later.
  let tries = 20;
  const launch = () => {
    const target = [...document.querySelectorAll('[data-cart-target]')].find(
      (node) => node.offsetWidth > 0
    );
    if (!target) {
      tries -= 1;
      if (tries > 0) requestAnimationFrame(launch);
      return;
    }
    const to = target.getBoundingClientRect();

    const across = document.createElement('div');
    const down = document.createElement('img');
    down.src = image.currentSrc || image.src;
    down.alt = '';
    across.setAttribute('aria-hidden', 'true');
    across.style.cssText = `position:fixed;z-index:70;pointer-events:none;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`;
    down.style.cssText = 'width:100%;height:100%;object-fit:contain';
    across.append(down);
    document.body.append(across);

    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const scale = Math.max(0.12, to.height / from.height);
    const timing = { duration: 520, fill: 'forwards' };

    across.animate([{ transform: 'none' }, { transform: `translateX(${dx}px)` }], {
      ...timing,
      easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    });
    down
      .animate(
        [
          { transform: 'none', opacity: 1 },
          { opacity: 1, offset: 0.85 },
          { transform: `translateY(${dy}px) scale(${scale})`, opacity: 0 },
        ],
        { ...timing, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' }
      )
      .finished.catch(() => {})
      .then(() => across.remove());
  };
  requestAnimationFrame(() => requestAnimationFrame(launch));
};
