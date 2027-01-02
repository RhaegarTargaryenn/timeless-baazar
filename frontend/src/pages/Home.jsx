import React, { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';

import { useProducts } from '../hooks/useProducts';
import DepartmentStage from '../components/DepartmentStage';
import { BandButton } from '../components/PageHeader';
import ProductCard, { PRODUCT_GRID } from '../components/ProductCard';
import { Bowl } from '../components/ProductPhoto';
import ProductShelf, { ProductShelfSkeleton } from '../components/ProductShelf';
import SearchField from '../components/SearchField';
import { Moon, Phone, SearchX, Sun, User, WifiOff } from '../components/icons';
import { Button, EmptyState, WakingNotice, cx } from '../components/ui';
import { useTheme } from '../context/ThemeContext';
import { describeCategory, searchProducts } from '../lib/categories';
import { haptic } from '../lib/haptics';
import { EASE, spring } from '../lib/motion';
import { useThemeColor } from '../lib/useThemeColor';

/**
 * Home: walk through the shop by swiping.
 *
 * One department fills the stage at a time and the whole shop takes its colour.
 * `position` is the single source of that motion: a finger drags it, a tap
 * springs it, and the bowls and the colour are both read from it.
 */

/**
 * Festival banners, shown only between their dates (inclusive, India time). A
 * Janmashtami banner in December makes the shop look abandoned.
 */
const BANNERS = [
  {
    id: 'janmashtami-2026',
    from: '2026-08-28',
    until: '2026-09-05',
    alt: 'Happy Janmashtami from Timeless Baazar',
    webp: '/design/banners/janmashtami-750.webp',
    webpLarge: '/design/banners/janmashtami-1200.webp',
    jpg: '/design/banners/janmashtami-1200.jpg',
  },
];

const currentBanner = () => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  return BANNERS.find((banner) => banner.from <= today && today <= banner.until);
};

const FestiveBanner = () => {
  const banner = currentBanner();
  if (!banner) return null;

  return (
    <div className="mb-6 rounded-tile overflow-hidden bg-surface-sunken">
      <picture>
        <source
          type="image/webp"
          srcSet={`${banner.webp} 750w, ${banner.webpLarge} 1200w`}
          sizes="(min-width: 1280px) 1248px, 100vw"
        />
        <img src={banner.jpg} alt={banner.alt} width={1774} height={887} className="w-full h-auto" />
      </picture>
    </div>
  );
};

/** The cheapest thing in the department, and the reason it leads the shelf. */
const leadOf = (products) => {
  const priced = products.filter((product) => product.variants?.length);
  if (priced.length < 4) return null;
  const cost = (product) => product.variants[product.variants.length - 1].price;
  return priced.reduce((best, product) => (cost(product) < cost(best) ? product : best));
};

/** The average of two colours, most of the way to white. */
const paleBetween = (a, b) => {
  const channel = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const mixed = [0, 1, 2].map((i) =>
    Math.round(((channel(a, i) + channel(b, i)) / 2) * 0.4 + 255 * 0.6)
  );
  return `rgb(${mixed.join(', ')})`;
};

const Chips = ({ shelves, active, onSelect }) => {
  const rail = useRef(null);

  // Keep the lit chip in view when a swipe on the stage changed it.
  useEffect(() => {
    const chip = rail.current?.children[active];
    if (!chip) return;
    rail.current.scrollTo({
      left: chip.offsetLeft - (rail.current.clientWidth - chip.offsetWidth) / 2,
      behavior: 'smooth',
    });
  }, [active]);

  return (
    <nav
      ref={rail}
      aria-label="Departments"
      className="relative flex gap-1 overflow-x-auto scrollbar-hide px-4 py-3 sm:justify-center"
    >
      {shelves.map(({ category }, index) => {
        const { short, hero, mood } = describeCategory(category);
        const selected = index === active;
        return (
          <button
            key={category._id}
            type="button"
            onClick={() => onSelect(index)}
            aria-current={selected ? 'true' : undefined}
            className={cx(
              'press relative shrink-0 h-11 pl-1.5 pr-4 rounded-full flex items-center gap-1.5 text-[16px] font-semibold',
              selected ? 'text-[#1d2419]' : 'text-ink-muted'
            )}
          >
            {selected && (
              <motion.span
                layoutId="department-chip"
                transition={spring.layout}
                style={{ backgroundColor: mood }}
                className="absolute inset-0 rounded-full"
              />
            )}
            <Bowl src={hero} className="relative w-9 h-9" />
            <span className="relative">{short}</span>
          </button>
        );
      })}
    </nav>
  );
};

/** One department's products. The shelf enters from the side the swipe came from. */
const Shelf = memo(({ shelf, direction }) => {
  const lead = leadOf(shelf.products);
  return (
    <motion.div
      key={shelf.category.slug}
      initial={direction ? { opacity: 0, transform: `translateX(${direction * 36}px)` } : false}
      animate={{ opacity: 1, transform: 'translateX(0px)' }}
      transition={{ duration: 0.28, ease: EASE }}
    >
      <ProductShelf
        lead={lead}
        products={shelf.products.filter((product) => product !== lead)}
        note={lead && `Lowest price in ${describeCategory(shelf.category).short}`}
      />
    </motion.div>
  );
});
Shelf.displayName = 'Shelf';

const Results = memo(({ products }) => (
  <div className={PRODUCT_GRID}>
    {products.map((product) => (
      <ProductCard key={product._id} product={product} />
    ))}
  </div>
));
Results.displayName = 'Results';

const Home = () => {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const { products, categories, loading, error, waking, reload } = useProducts();
  const [params, setParams] = useSearchParams();
  // An old link to a search arrives with its words; see `OldShopLink`.
  const arrived = useLocation().state?.search ?? '';
  const [query, setQuery] = useState(arrived);
  // Chips and stage answer at once; the products under them follow a beat later.
  const [active, setActive] = useState(0);
  const [direction, setDirection] = useState(0);
  const shown = useDeferredValue(active);
  const search = useDeferredValue(query);
  const sheet = useRef(null);
  const dragFrom = useRef(0);
  const position = useMotionValue(0);

  const searching = search.trim() !== '';
  const results = useMemo(() => searchProducts(products, search), [products, search]);

  // A department with nothing on its shelf is left out.
  const shelves = useMemo(
    () =>
      categories
        .map((category) => ({
          category,
          products: products.filter((product) => product.category?.slug === category.slug),
        }))
        .filter((shelf) => shelf.products.length > 0),
    [categories, products]
  );
  const last = Math.max(0, shelves.length - 1);
  const moods = shelves.map((shelf) => describeCategory(shelf.category).mood);
  // Yellow straight to blue passes through mud, so each step goes via a pale tint.
  const stops = moods.length > 1 ? moods : ['#FFC83D', '#FFC83D'];
  const path = stops.flatMap((stop, i) => (i ? [paleBetween(stops[i - 1], stop), stop] : [stop]));
  const colour = useTransform(position, path.map((_, i) => i / 2), path);

  // Coming back from another screen lands on the department you left.
  const wanted = params.get('in');
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || shelves.length === 0) return;
    restored.current = true;
    const index = shelves.findIndex((shelf) => shelf.category.slug === wanted);
    if (index > 0) {
      setActive(index);
      position.set(index);
    }
  }, [shelves, wanted, position]);

  // The phone's own status bar joins in.
  useThemeColor(moods[active]);

  const goTo = (target, velocity = 0) => {
    const index = Math.min(last, Math.max(0, target));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) position.set(index);
    else animate(position, index, { type: 'spring', stiffness: 210, damping: 28, velocity });

    if (index === active) return;
    haptic('select');
    setDirection(index > active ? 1 : -1);
    setActive(index);
    setParams(index ? { in: shelves[index].category.slug } : {}, {
      replace: true,
      preventScrollReset: true,
    });
  };

  const choose = (index) => {
    setQuery('');
    goTo(index);
    // Already down in the shelf: start the new one from its top.
    const top = sheet.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) window.scrollTo({ top: window.scrollY + top - (window.innerWidth >= 640 ? 56 : 0) });
  };

  const width = () => Math.min(window.innerWidth, 560) * 0.72;
  const gesture = {
    // Not onPanStart: Motion defers it, so the first onPan would run without it.
    onPointerDown: () => {
      dragFrom.current = position.get();
    },
    onPan: (_, info) => {
      position.stop();
      const raw = dragFrom.current - info.offset.x / width();
      // Past either end it follows at a quarter speed instead of hitting a wall.
      position.set(raw < 0 ? raw / 4 : raw > last ? last + (raw - last) / 4 : raw);
    },
    onPanEnd: (_, info) => {
      const speed = -info.velocity.x / width();
      const origin = Math.round(dragFrom.current);
      const landing = Math.round(position.get() + speed * 0.18);
      goTo(Math.min(origin + 1, Math.max(origin - 1, landing)), speed);
    },
  };

  const shelf = shelves[shown];
  const next = shelves[shown + 1];

  // The picture `index.html` painted has done its job once the real one is here.
  const ready = shelves.length > 0 || Boolean(error) || waking;
  useEffect(() => {
    if (ready) document.documentElement.classList.remove('first');
  }, [ready]);

  return (
    <div className="min-h-screen bg-surface">
      <motion.header
        style={{ backgroundColor: colour }}
        className="pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-14 text-[#1d2419]"
      >
        <div className="max-w-7xl mx-auto px-4">
          <div className="sm:hidden h-11 mb-2 flex items-center justify-between gap-3">
            <h1 className="min-w-0 truncate text-[23px] font-bold !text-[#1d2419]">Timeless Baazar</h1>
            <div className="flex gap-2">
              <BandButton
                label={isDark ? 'Light mode' : 'Dark mode'}
                onClick={(event) => toggleTheme(event.currentTarget)}
              >
                {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </BandButton>
              <BandButton label="Account" onClick={() => navigate('/account')}>
                <User className="w-5 h-5" />
              </BandButton>
            </div>
          </div>
          <div className="intro-rise sm:max-w-xl sm:mx-auto sm:pt-3">
            <SearchField value={query} onChange={setQuery} />
          </div>
        </div>

        {!searching && (
          <div className="intro-rise mt-3">
            {shelves.length > 0 ? (
              <DepartmentStage shelves={shelves} active={active} position={position} {...gesture} />
            ) : (
              <div className="h-[372px] sm:h-[540px]" />
            )}
          </div>
        )}
      </motion.header>

      <div
        ref={sheet}
        style={{ '--mood': moods[active] }}
        className={cx(
          'intro-rise relative -mt-8 rounded-t-[32px] pb-44 sm:pb-16',
          searching ? 'bg-surface' : 'glass-field'
        )}
      >
        {shelves.length > 0 && !searching && (
          <div className="sticky top-0 sm:top-14 z-20 rounded-t-[32px] bg-[var(--field)]">
            <Chips shelves={shelves} active={active} onSelect={choose} />
          </div>
        )}
        {/* The chips' height, held for them so nothing jumps when they arrive. */}
        {loading && <div className="h-[68px]" />}

        <div className="max-w-7xl mx-auto px-4 pt-2 overflow-x-clip">
          {error ? (
            <EmptyState
              icon={<WifiOff className="w-9 h-9 icon-big" />}
              title="Could not load the shop"
              message={error}
              action={<Button onClick={reload}>Try again</Button>}
            />
          ) : loading ? (
            <div>
              {waking && <WakingNotice className="mb-5" />}
              <ProductShelfSkeleton />
            </div>
          ) : searching ? (
            <section aria-live="polite" className="pt-5">
              {results.length > 0 ? (
                <Results products={results} />
              ) : (
                <EmptyState
                  icon={<SearchX className="w-9 h-9 icon-big" />}
                  title={`Nothing found for "${search.trim()}"`}
                  message="Try a shorter word, or call the shop and ask for it."
                />
              )}
            </section>
          ) : (
            shelf && (
              <>
                <FestiveBanner />
                <Shelf shelf={shelf} direction={direction} />

                {next && (
                  <button
                    type="button"
                    onClick={() => choose(shown + 1)}
                    style={{ backgroundColor: describeCategory(next.category).mood }}
                    className="press relative mt-9 w-full h-28 pl-5 rounded-tile overflow-hidden text-left text-[#1d2419]"
                  >
                    <span className="block text-[15px]">Next shelf</span>
                    <span className="block text-[26px] leading-[30px] font-bold">
                      {next.category.name}
                    </span>
                    <Bowl
                      src={describeCategory(next.category).hero}
                      className="absolute -right-3 -bottom-9 w-40 h-40"
                    />
                  </button>
                )}
              </>
            )
          )}

          {/* A real shop, and customers do phone it. */}
          <section className="mt-12 sm:text-center">
            <h2 className="text-[22px] font-bold">Can’t find what you need?</h2>
            <p className="mt-0.5 mb-4 text-[15px] text-ink-muted">
              Call the shop and we’ll add it to your order
            </p>
            <div className="flex flex-wrap gap-2 sm:justify-center">
              {['9266667069', '9654653719'].map((number) => (
                <a
                  key={number}
                  href={`tel:${number}`}
                  className="press inline-flex items-center gap-2 h-12 px-4 rounded-full bg-surface-sunken text-ink text-[16px] font-semibold tabular"
                >
                  <Phone className="w-[18px] h-[18px]" />
                  {number}
                </a>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Home;
