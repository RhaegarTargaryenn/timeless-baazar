import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { WifiOff, SlidersHorizontal, SearchX } from '../components/icons';

import ProductCard, { PRODUCT_GRID, ProductCardSkeleton } from '../components/ProductCard';
import { Bowl } from '../components/ProductPhoto';
import TiltedCard from '../components/reactbits/TiltedCard';
import SearchField from '../components/SearchField';
import { useProducts } from '../hooks/useProducts';
import { EmptyState, Button, WakingNotice, cx } from '../components/ui';
import PageHeader, { BandButton } from '../components/PageHeader';
import { MOODS } from '../lib/moods';
import { spring, tap } from '../lib/motion';
import { describeCategory, searchProducts } from '../lib/categories';

/**
 * Explore -- two screens on one route.
 *
 * With nothing selected it is the wall of departments; pick one, or type, and
 * it becomes a product list. Which one shows is driven entirely by the URL, so
 * the back arrow, a shared link and the browser's own back button all agree.
 */

const GUTTER = 'px-4 max-w-7xl mx-auto';

const Products = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { products, categories, loading, error, isStale, waking, reload } = useProducts();

  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setSearch(params.get('search') ?? '');
    setCategory(params.get('category') ?? 'all');
    setFilterOpen(false);
  }, [location.search]);

  const setParam = useCallback(
    (key, value) => {
      const params = new URLSearchParams(location.search);
      if (!value || value === 'all') params.delete(key);
      else params.set(key, value);
      navigate(`/products${params.toString() ? `?${params}` : ''}`, { replace: true });
      if (key === 'category') window.scrollTo(0, 0);
    },
    [location.search, navigate]
  );

  const filtered = useMemo(
    () =>
      searchProducts(
        category === 'all'
          ? products
          : products.filter((product) => product.category?.slug === category),
        search
      ),
    [products, category, search]
  );

  // Browsing is the state with no category and no query. Anything else is a
  // result list, and gets the back arrow and the category's own title.
  const browsing = category === 'all' && !search.trim();
  const activeCategory = categories.find((item) => item.slug === category);
  const title = browsing
    ? 'Explore'
    : activeCategory?.name ?? (search.trim() ? `"${search.trim()}"` : 'Products');

  /*
   * Shown only when the API is unreachable but a cached catalogue is on screen.
   * Render's free tier sleeps, so this is ordinary — a quiet line, not an error
   * page.
   */
  const staleBanner = (
    <AnimatePresence>
      {isStale && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="overflow-hidden"
        >
          <div className="flex items-center gap-2 px-3.5 py-2.5 mb-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-2xl">
            <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <p className="text-xs text-amber-800 dark:text-amber-300">
              Showing recently saved prices — reconnecting.
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div className="min-h-screen bg-surface pb-44 sm:pb-10">
      {/* ── Header ───────────────────────────────────────────────────────── */}
      {/*
        Inside a category, back means the category grid -- not wherever history
        happens to point, which after a filter change is the same screen again.
      */}
      <PageHeader
        title={title}
        onBack={browsing ? undefined : () => navigate('/products')}
        mood={activeCategory ? describeCategory(activeCategory).mood : MOODS.sun}
        right={
          !browsing && (
            <BandButton
              label="Filter by category"
              aria-expanded={filterOpen}
              onClick={() => setFilterOpen((open) => !open)}
            >
              <SlidersHorizontal className="w-5 h-5" />
            </BandButton>
          )
        }
      />

      {/*
        The filter is a category switcher, not a new faceted-search feature:
        being in one category and wanting the next one is the only filtering
        this catalogue supports today.
      */}
      <AnimatePresence initial={false}>
        {filterOpen && !browsing && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            <div className="flex gap-2 overflow-x-auto scrollbar-hide px-4 pt-4 pb-1">
              {[{ slug: 'all', name: 'All' }, ...categories].map((option) => {
                const active = category === option.slug;
                return (
                  <motion.button
                    key={option.slug}
                    whileTap={tap}
                    onClick={() => setParam('category', option.slug)}
                    className={cx(
                      'relative shrink-0 h-10 px-4 rounded-full border text-[14px] font-semibold whitespace-nowrap transition-colors',
                      active ? 'border-brand-600 text-white' : 'border-line text-ink-muted'
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="filter-pill"
                        transition={spring.layout}
                        className="absolute inset-0 rounded-full bg-brand-600"
                      />
                    )}
                    <span className="relative">{option.name}</span>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/*
        Always here, not only while browsing: typing a letter turns the page
        into results, and hiding the box then took it away mid-word.
      */}
      <div className={cx('pt-1', GUTTER)}>
        <div className="sm:max-w-md sm:mx-auto">
          <SearchField
            value={search}
            onChange={(value) => {
              setSearch(value);
              setParam('search', value);
            }}
          />
        </div>
      </div>

      <div className={cx('mt-5', GUTTER)}>
        {staleBanner}

        {waking && loading ? (
          <WakingNotice />
        ) : loading ? (
          <div className={PRODUCT_GRID}>
            {Array.from({ length: 6 }).map((_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </div>
        ) : error ? (
          <EmptyState
            icon={<WifiOff className="w-9 h-9 icon-big" />}
            title="Could not load the shop"
            message={error}
            action={<Button onClick={reload}>Try again</Button>}
          />
        ) : browsing ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {categories.map((item, index) => {
              const { mood, hero } = describeCategory(item);
              // The first and last run the full width, so six tiles read as a
              // shop front rather than a table.
              const wide = index === 0 || index === categories.length - 1;
              return (
                <TiltedCard
                  key={item._id}
                  className={cx('dept-tilt h-[176px] sm:h-[220px]', wide && 'col-span-2')}
                  containerHeight=""
                  imageWidth="100%"
                  imageHeight="100%"
                  radius={24}
                  rotateAmplitude={wide ? 5 : 9}
                  scaleOnHover={1.02}
                  perspective={900}
                  shadow={0.35}
                  intro={false}
                  gyroscope={false}
                  showTooltip={false}
                >
                  <button
                    type="button"
                    onClick={() => setParam('category', item.slug)}
                    style={{ backgroundColor: mood }}
                    className="press group relative w-full h-full p-4 rounded-tile overflow-hidden text-left text-[#1d2419] flex flex-col justify-start"
                  >
                    <span className="relative z-10 block text-[20px] leading-[23px] font-bold">
                      {item.name}
                    </span>
                    {item.nameHindi && (
                      <span lang="hi" className="relative z-10 block text-[16px]">
                        {item.nameHindi}
                      </span>
                    )}
                    <Bowl
                      src={hero}
                      className={cx(
                        'bowl-lift absolute',
                        wide
                          ? '-right-2 -bottom-10 w-[230px] h-[230px] sm:w-[280px] sm:h-[280px]'
                          : '-right-6 -bottom-9 w-[160px] h-[160px] sm:w-[200px] sm:h-[200px]'
                      )}
                    />
                  </button>
                </TiltedCard>
              );
            })}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<SearchX className="w-9 h-9 icon-big" />}
            title="Nothing matched"
            message={
              search
                ? `No products for "${search}". Try a shorter word.`
                : 'This category is empty right now.'
            }
            action={
              <Button variant="secondary" onClick={() => navigate('/products')}>
                Back to categories
              </Button>
            }
          />
        ) : (
          <div className={PRODUCT_GRID}>
            {filtered.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Products;
