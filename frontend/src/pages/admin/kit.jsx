import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';

import { X } from '../../components/icons';
import { Bowl } from '../../components/ProductPhoto';
import RubberSegment from '../../components/reactbits/RubberSegment';
import SquishSwitch from '../../components/reactbits/SquishSwitch';
import { Skeleton, cx } from '../../components/ui';
import { describeCategory } from '../../lib/categories';
import { haptic } from '../../lib/haptics';
import { fade, sheetMotion, spring } from '../../lib/motion';

/** The pieces the admin screens share. */

export const inputClass =
  'w-full h-[52px] px-4 rounded-2xl bg-surface-sunken border border-transparent text-[16px] text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500';

/** Page content, under the band. */
export const Body = ({ className, children }) => (
  <div className={cx('max-w-6xl mx-auto px-4', className)}>{children}</div>
);

export const Field = ({ label, hint, error, as: Tag = 'label', className, children }) => (
  <Tag className={cx('block', className)}>
    <span className="block mb-1.5 text-[14px] font-semibold text-ink-muted">{label}</span>
    {children}
    {(error || hint) && (
      <span className={cx('block mt-1.5 text-[13px]', error ? 'text-coral' : 'text-ink-muted')}>
        {error || hint}
      </span>
    )}
  </Tag>
);

/** One choice out of a few, each with how many it holds. */
export const Filter = ({ label, options, value, onChange, className }) => (
  <RubberSegment
    aria-label={label}
    className={cx('size-picker w-full', className)}
    items={options.map((option) => ({
      value: option.id,
      label: (
        <span className="block text-center">
          <span className="block text-[19px] leading-[24px] font-bold tabular">{option.count}</span>
          <span className="block text-[13px] leading-[17px]">{option.label}</span>
        </span>
      ),
    }))}
    value={value}
    onChange={(next) => {
      haptic('tap');
      onChange(next);
    }}
    height={64}
    radius={22}
    trackColor="rgb(var(--surface-sunken))"
    thumbColor="rgb(var(--surface-raised))"
    textColor="rgb(var(--ink-muted))"
    activeTextColor="rgb(var(--ink))"
  />
);

/**
 * An on/off switch for something the server keeps. It moves at once and goes
 * back by itself if the change does not go through.
 */
export const Toggle = ({ checked, onChange, label }) => {
  const [pending, setPending] = useState(null);

  const change = async (next) => {
    if (pending !== null) return;
    haptic('tap');
    setPending(next);
    try {
      await onChange(next);
    } finally {
      setPending(null);
    }
  };

  return (
    <SquishSwitch
      checked={pending ?? checked}
      onChange={change}
      ariaLabel={label}
      width={56}
      height={34}
      radius={17}
      trackColor="rgb(var(--ink-faint) / 0.45)"
      trackOnColor="rgb(var(--brand-600))"
      thumbColor="#ffffff"
      thumbOnColor="#ffffff"
    />
  );
};

/** The departments as a row of bowls, the chosen one in its own colour. */
export const DepartmentChips = ({ id, categories, value, onChange, all, className }) => (
  <div className={cx('flex gap-1 overflow-x-auto scrollbar-hide', className)}>
    {[...(all ? [{ slug: 'all', count: all.count }] : []), ...categories].map((category) => {
      const every = category.slug === 'all';
      const { short, hero, mood } = describeCategory(category);
      const selected = value === category.slug;
      return (
        <button
          key={category.slug}
          type="button"
          aria-pressed={selected}
          onClick={() => {
            haptic('tap');
            onChange(category.slug, category);
          }}
          className={cx(
            'press relative shrink-0 h-11 pr-4 rounded-full flex items-center gap-1.5 text-[16px] font-semibold whitespace-nowrap',
            every ? 'pl-4' : 'pl-1.5',
            selected ? (every ? 'text-surface' : 'text-[#1d2419]') : 'text-ink-muted'
          )}
        >
          {selected && (
            <motion.span
              layoutId={`${id}-chip`}
              transition={spring.layout}
              style={{ backgroundColor: every ? 'rgb(var(--ink))' : mood }}
              className="absolute inset-0 rounded-full"
            />
          )}
          {!every && <Bowl src={hero} className="relative w-9 h-9" />}
          <span className="relative">{every ? 'All' : short}</span>
          {category.count != null && (
            <span className="relative text-[14px] font-medium opacity-70 tabular">
              {category.count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);

/** A form that rises from the bottom, or sits in the middle when wide. */
export const Sheet = ({ open, onClose, title, onSubmit, children }) => {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
        >
          <motion.div
            {...fade}
            onClick={onClose}
            className="absolute inset-0 bg-black/50"
            aria-hidden
          />
          <motion.form
            {...sheetMotion}
            onSubmit={onSubmit}
            className="relative w-full sm:max-w-md bg-surface rounded-t-[32px] sm:rounded-[32px] max-h-[92vh] flex flex-col"
          >
            <div className="shrink-0 flex items-center gap-3 px-5 pt-5 pb-1">
              <h2 className="flex-1 text-[23px] font-bold text-ink">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="press w-11 h-11 rounded-full bg-surface-sunken flex items-center justify-center text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {children}
          </motion.form>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

/** Rows on their way, each a little fainter than the last. */
export const RowsSkeleton = ({ label, count = 5, className = 'h-[132px]' }) => (
  <div role="status" aria-label={label} className="grid gap-3 md:grid-cols-2 lg:grid-cols-1">
    {Array.from({ length: count }).map((_, index) => (
      <Skeleton
        key={index}
        className={cx('rounded-tile', className)}
        style={{ opacity: 1 - index * 0.16 }}
      />
    ))}
  </div>
);

/** True on a desktop, where tables replace the cards. Only one is ever drawn. */
export const useWide = () => {
  const query = '(min-width: 1024px)';
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setWide(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return wide;
};
