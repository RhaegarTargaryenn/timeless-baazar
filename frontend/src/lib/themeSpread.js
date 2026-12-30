/**
 * Changes the theme as a circle of light that opens from what was tapped and
 * runs over the whole screen.
 *
 * The idea is Magic UI's Animated Theme Toggler (MIT, magicui.design): the
 * browser's View Transitions, with the new screen cut to a growing circle. The
 * glowing rim is ours; `.theme-rim` in `index.css` draws it.
 *
 * Where View Transitions are missing, or motion is turned down, the theme
 * simply changes.
 */
const DURATION = 750;
/** Opens slowly, then rushes. */
const EASING = 'cubic-bezier(0.6, 0, 0.3, 1)';
/** Where the rim's brightest line sits, as px from its centre at scale 1. */
const RIM_EDGE = 105;

let latest = null;

const measure = (name) => {
  const style = getComputedStyle(document.documentElement, `::view-transition-group(${name})`);
  const matrix = new DOMMatrix(style.transform === 'none' ? '' : style.transform);
  return {
    x: matrix.e,
    y: matrix.f,
    width: parseFloat(style.width),
    height: parseFloat(style.height),
  };
};

export const spreadTheme = (from, apply) => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!from || still || !document.startViewTransition) {
    apply();
    return;
  }

  const box = from.getBoundingClientRect();
  let centre = { x: box.left + box.width / 2, y: box.top + box.height / 2 };

  const root = document.documentElement;
  const rim = document.createElement('div');
  rim.className = 'theme-rim';
  rim.style.left = `${centre.x}px`;
  rim.style.top = `${centre.y}px`;

  root.classList.add('theme-spread');
  const transition = document.startViewTransition(() => {
    document.querySelector('.theme-rim')?.remove();
    document.body.append(rim);
    apply();
  });
  latest = transition;

  transition.ready
    .then(() => {
      // The snapshot can be taller than the page: on a phone it takes in the
      // address bar. The rim's own box says where the tap is inside it.
      let screen = measure('root');
      const rimBox = measure('theme-rim');
      if (screen.width && rimBox.width) {
        centre = { x: rimBox.x + rimBox.width / 2, y: rimBox.y + rimBox.height / 2 };
      } else {
        screen = { width: window.innerWidth, height: window.innerHeight };
      }

      const radius = Math.hypot(
        Math.max(centre.x, screen.width - centre.x),
        Math.max(centre.y, screen.height - centre.y)
      );
      // Percentages, not px: Chrome misplaces px here on scaled Windows screens.
      const at = `${(centre.x / screen.width) * 100}% ${(centre.y / screen.height) * 100}%`;
      const full = (radius / (Math.hypot(screen.width, screen.height) / Math.SQRT2)) * 100;
      const timing = { duration: DURATION, easing: EASING, fill: 'both' };

      root.animate(
        { clipPath: [`circle(0% at ${at})`, `circle(${full}% at ${at})`] },
        { ...timing, pseudoElement: '::view-transition-new(root)' }
      );
      root.animate(
        { transform: ['scale(0)', `scale(${radius / RIM_EDGE})`] },
        { ...timing, pseudoElement: '::view-transition-new(theme-rim)' }
      );
    })
    // Cut short by the next tap: expected, not an error.
    .catch(() => {});

  const tidy = () => {
    rim.remove();
    if (latest === transition) root.classList.remove('theme-spread');
  };
  transition.finished.then(tidy, tidy);
};
