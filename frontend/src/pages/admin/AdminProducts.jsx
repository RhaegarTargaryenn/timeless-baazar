import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Pencil, Check, X, Loader2, SearchX, WifiOff } from '../../components/icons';
import toast from 'react-hot-toast';

import PageHeader from '../../components/PageHeader';
import { Price } from '../../components/ProductCard';
import ProductPhoto from '../../components/ProductPhoto';
import SearchField from '../../components/SearchField';
import {
  Button,
  EmptyState,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
  cx,
} from '../../components/ui';
import { api, formatRupees, paiseToRupees, rupeesToPaise } from '../../lib/api';
import { describeCategory, searchProducts } from '../../lib/categories';
import { expireCatalogue } from '../../lib/catalogue';
import { haptic } from '../../lib/haptics';
import { MOODS } from '../../lib/moods';
import { gridContainer, gridItem } from '../../lib/motion';
import { Body, DepartmentChips, Filter, RowsSkeleton, Toggle, useWide } from './kit';

/**
 * Edit one variant's price without leaving the list.
 *
 * This is the screen's whole reason for existing. The client's actual routine
 * is "arhar dal is 140 now" — that should be three taps, not open a form, find
 * the field, scroll, save. Everything else here is secondary to making this
 * fast.
 */
const PriceCell = ({ product, variant, onSaved }) => {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(paiseToRupees(variant.price)));
  const [saving, setSaving] = useState(false);

  const cancel = () => {
    setValue(String(paiseToRupees(variant.price)));
    setEditing(false);
  };

  const save = async () => {
    const paise = rupeesToPaise(value);

    if (paise <= 0) {
      toast.error('Enter a price above zero');
      return;
    }
    if (paise === variant.price) {
      setEditing(false);
      return;
    }

    setSaving(true);
    try {
      // PATCH replaces the variants array, so every variant is sent back with
      // only this one's price changed. Sending just the edited variant would
      // drop the others.
      const { product: updated } = await api.patch(`/products/${product._id}`, {
        variants: product.variants.map((v) => ({
          _id: v._id,
          label: v.label,
          price: v._id === variant._id ? paise : v.price,
          mrp: v.mrp,
          isActive: v.isActive,
        })),
      });

      expireCatalogue();
      toast.success(`${product.name}, ${variant.label} is now ${formatRupees(paise)}`);
      onSaved(updated);
      setEditing(false);
    } catch (error) {
      toast.error(error.message);
      setValue(String(paiseToRupees(variant.price)));
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          haptic('tap');
          setEditing(true);
        }}
        aria-label={`Change the price of ${product.name}, ${variant.label}`}
        className="press h-11 px-4 rounded-full bg-surface-raised flex items-center gap-2"
      >
        <span className="text-[14px] text-ink-muted">{variant.label}</span>
        <Price paise={variant.price} className="text-[17px]" />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <label className="h-11 pl-4 pr-1 rounded-full bg-surface-raised ring-2 ring-brand-600 flex items-center gap-1.5">
        <span className="text-[14px] text-ink-muted whitespace-nowrap">{variant.label}</span>
        <span className="text-[17px] font-bold text-ink">₹</span>
        <input
          type="number"
          inputMode="decimal"
          autoFocus
          onFocus={(event) => event.target.select()}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') save();
            if (event.key === 'Escape') cancel();
          }}
          disabled={saving}
          aria-label={`New price for ${product.name}, ${variant.label}, in rupees`}
          className="price-input w-[76px] h-9 bg-transparent text-[17px] font-bold tabular text-ink focus:outline-none"
        />
      </label>
      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="press w-11 h-11 rounded-full bg-brand-600 text-white flex items-center justify-center disabled:opacity-60"
        aria-label="Save price"
      >
        {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
      </button>
      <button
        type="button"
        onClick={cancel}
        disabled={saving}
        className="press w-11 h-11 rounded-full bg-surface-raised text-ink-muted flex items-center justify-center"
        aria-label="Cancel"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

const Prices = ({ product, onChanged }) => (
  <div className="flex flex-wrap items-center gap-1.5">
    {product.variants.map((variant) => (
      <PriceCell key={variant._id} product={product} variant={variant} onSaved={onChanged} />
    ))}
  </div>
);

/**
 * Whether customers can see it. This goes through the dedicated `/visibility`
 * route rather than a general PATCH, so flipping a switch can never carry a
 * stale form's fields along with it and overwrite a price.
 */
const OnShop = ({ product, onChanged }) => (
  <Toggle
    checked={product.isActive}
    label={`${product.name} on the shop`}
    onChange={async (next) => {
      try {
        await api.patch(`/products/${product._id}/visibility`, { isActive: next });
        expireCatalogue();
        toast.success(next ? `${product.name} is on the shop` : `${product.name} is hidden`);
        onChanged({ ...product, isActive: next });
      } catch (error) {
        toast.error(error.message);
      }
    }}
  />
);

const Photo = ({ product, className }) => (
  <ProductPhoto
    src={product.images?.[0]}
    className={cx(
      'shrink-0 rounded-2xl transition-[filter,opacity] duration-200',
      !product.isActive && 'grayscale opacity-50',
      className
    )}
  />
);

const ProductRow = ({ product, onChanged }) => (
  <motion.article variants={gridItem} className="p-3 rounded-tile bg-surface-sunken">
    <div className="flex items-center gap-3">
      <Link
        to={`/admin/products/${product._id}`}
        aria-label={`Edit ${product.name}`}
        className="press flex-1 min-w-0 flex items-center gap-3"
      >
        <Photo product={product} className="w-[72px]" />
        <span className="min-w-0">
          <span className="block text-[17px] leading-[21px] font-bold text-ink line-clamp-2">
            {product.name}
          </span>
          <span className="block text-[14px] text-ink-muted truncate">
            {product.isActive ? product.nameHindi || product.category?.name : 'Hidden from the shop'}
          </span>
        </span>
      </Link>
      <OnShop product={product} onChanged={onChanged} />
    </div>
    <div className="mt-3">
      <Prices product={product} onChanged={onChanged} />
    </div>
  </motion.article>
);

/**
 * The catalogue as a table, for a desktop: a row per product puts far more of
 * it in one screenful, which is what "arhar dal is 140 now" needs.
 */
const ProductTable = ({ products, onChanged }) => (
  <Table>
    <THead>
      <TR>
        <TH>Product</TH>
        <TH>Department</TH>
        <TH>Prices</TH>
        <TH>On the shop</TH>
        <TH />
      </TR>
    </THead>
    <TBody>
      {products.map((product) => (
        <TR key={product._id}>
          <TD>
            <div className="flex items-center gap-3">
              <Photo product={product} className="w-14" />
              <div className="min-w-0">
                <p className="text-[16px] font-semibold">{product.name}</p>
                <p className="text-[14px] text-ink-muted">{product.nameHindi}</p>
              </div>
            </div>
          </TD>
          <TD className="text-ink-muted">{describeCategory(product.category).short}</TD>
          <TD>
            <Prices product={product} onChanged={onChanged} />
          </TD>
          <TD>
            <OnShop product={product} onChanged={onChanged} />
          </TD>
          <TD align="right">
            <Link
              to={`/admin/products/${product._id}`}
              aria-label={`Edit ${product.name}`}
              className="press inline-flex w-11 h-11 rounded-full bg-surface-raised items-center justify-center text-ink"
            >
              <Pencil className="w-[18px] h-[18px]" />
            </Link>
          </TD>
        </TR>
      ))}
    </TBody>
  </Table>
);

const AdminProducts = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [visibility, setVisibility] = useState('all'); // all | live | hidden
  const wide = useWide();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [productData, categoryData] = await Promise.all([
        api.get('/products?all=true&limit=100'),
        api.get('/categories?all=true'),
      ]);
      setProducts(productData.products);
      setCategories(categoryData.categories);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /**
   * Replace one product in place after an edit.
   *
   * Cheaper than refetching, and it keeps the list from jumping under the
   * client's finger right after they tapped something.
   */
  const handleChanged = useCallback((updated) => {
    setProducts((current) =>
      current.map((product) => (product._id === updated._id ? { ...product, ...updated } : product))
    );
  }, []);

  // The shop's own search, so "chawal" finds rice here too.
  const found = useMemo(() => searchProducts(products, search), [products, search]);

  const matchesVisibility = useCallback(
    (product) => {
      if (visibility === 'live') return product.isActive;
      if (visibility === 'hidden') return !product.isActive;
      return true;
    },
    [visibility]
  );

  const filtered = useMemo(
    () =>
      found.filter(
        (product) =>
          matchesVisibility(product) &&
          (categoryFilter === 'all' || product.category?.slug === categoryFilter)
      ),
    [found, matchesVisibility, categoryFilter]
  );

  const visibilityCounts = useMemo(
    () => ({
      all: products.length,
      live: products.filter((product) => product.isActive).length,
      hidden: products.filter((product) => !product.isActive).length,
    }),
    [products]
  );

  /**
   * How many products each department chip would show **given the filter above
   * it**, not in the catalogue overall.
   *
   * This is what makes the two rows one control rather than two unrelated ones:
   * switch the top row to "Hidden" and the category numbers become how many
   * hidden products each category holds. A count that ignored the row above it
   * would send the client tapping into empty categories.
   */
  const categoryCounts = useMemo(() => {
    const counts = { all: 0 };
    for (const product of found) {
      if (!matchesVisibility(product)) continue;
      counts.all += 1;
      const slug = product.category?.slug;
      if (slug) counts[slug] = (counts[slug] ?? 0) + 1;
    }
    return counts;
  }, [found, matchesVisibility]);

  // A category with nothing in it under the current filter is noise, so it goes
  // -- unless it is the one selected, which must stay visible to be undone.
  const visibleCategories = useMemo(
    () =>
      categories
        .map((category) => ({ ...category, count: categoryCounts[category.slug] ?? 0 }))
        .filter((category) => category.count > 0 || categoryFilter === category.slug),
    [categories, categoryCounts, categoryFilter]
  );

  return (
    <>
      <PageHeader
        title="Products"
        mood={MOODS.mint}
        back={false}
        wide
        right={
          <Link
            to="/admin/products/new"
            onClick={() => haptic('tap')}
            className="press h-11 pl-3.5 pr-5 rounded-full bg-[#1d2419] text-white text-[16px] font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-5 h-5" />
            Add
          </Link>
        }
      />
      <Body className="space-y-3">
        <div className="grid gap-3 lg:grid-cols-2 lg:items-center">
          <SearchField value={search} onChange={setSearch} />
          <Filter
            label="On the shop or hidden"
            options={[
              { id: 'all', label: 'All', count: visibilityCounts.all },
              { id: 'live', label: 'On the shop', count: visibilityCounts.live },
              { id: 'hidden', label: 'Hidden', count: visibilityCounts.hidden },
            ]}
            value={visibility}
            onChange={setVisibility}
          />
        </div>

        {/* The counts here follow the choice above. */}
        <DepartmentChips
          id="admin-products"
          categories={visibleCategories}
          all={{ count: categoryCounts.all }}
          value={categoryFilter}
          onChange={setCategoryFilter}
          className="-mx-4 px-4"
        />

        {loading ? (
          <RowsSkeleton label="Loading products" className="h-[140px] lg:h-[80px]" />
        ) : error ? (
          <EmptyState
            icon={<WifiOff className="w-9 h-9 icon-big" />}
            title="Could not load the products"
            message={error}
            action={<Button onClick={load}>Try again</Button>}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<SearchX className="w-9 h-9 icon-big" />}
            title="Nothing here"
            message={
              search.trim() ? `No product matches "${search.trim()}".` : 'Try another choice above.'
            }
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('all');
                  setVisibility('all');
                }}
              >
                Show everything
              </Button>
            }
          />
        ) : (
          <>
            <p className="px-1 text-[14px] text-ink-muted">
              Tap a price to change it. The shop shows it straight away.
            </p>
            {wide ? (
              <ProductTable products={filtered} onChanged={handleChanged} />
            ) : (
              <motion.div
                variants={gridContainer}
                initial="initial"
                animate="animate"
                className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start"
              >
                {filtered.map((product) => (
                  <ProductRow key={product._id} product={product} onChanged={handleChanged} />
                ))}
              </motion.div>
            )}
          </>
        )}
      </Body>
    </>
  );
};

export default AdminProducts;
