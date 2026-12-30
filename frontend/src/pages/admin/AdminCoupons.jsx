import React, { forwardRef, useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Ticket, Trash2, WifiOff } from '../../components/icons';
import toast from 'react-hot-toast';

import PageHeader from '../../components/PageHeader';
import RubberSegment from '../../components/reactbits/RubberSegment';
import { Badge, Button, EmptyState, cx } from '../../components/ui';
import { api, formatRupees, rupeesToPaise } from '../../lib/api';
import { MOODS } from '../../lib/moods';
import { EASE, spring } from '../../lib/motion';
import { Body, Field, RowsSkeleton, Sheet, Toggle, inputClass } from './kit';

const emptyForm = {
  code: '',
  type: 'percent',
  value: '',
  minOrder: '',
  maxDiscount: '',
  usageLimit: '',
  perUserLimit: '1',
  expiresAt: '',
};

/** What the form holds, as the API wants it: money in paise, blanks as none. */
const toCoupon = (form) => ({
  code: form.code.trim().toUpperCase(),
  type: form.type,
  // Percent is a plain number; a flat discount is money, so it converts.
  value: form.type === 'percent' ? Number(form.value) : rupeesToPaise(form.value),
  minOrder: form.minOrder ? rupeesToPaise(form.minOrder) : 0,
  maxDiscount: form.type === 'percent' && form.maxDiscount ? rupeesToPaise(form.maxDiscount) : null,
  usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
  perUserLimit: form.perUserLimit ? Number(form.perUserLimit) : null,
  // To the end of that day, here. A bare date means 5:30 that morning.
  expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null,
});

/** When the discount applies, in a customer's words. */
const describe = (coupon) => {
  const parts = [];
  parts.push(coupon.minOrder > 0 ? `Orders over ${formatRupees(coupon.minOrder)}` : 'Any order');
  if (coupon.maxDiscount) parts.push(`up to ${formatRupees(coupon.maxDiscount)} off`);
  return parts.join(', ');
};

/** Why a code that is switched on still will not work, if so. */
const problemOf = (coupon) => {
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) return 'Ended';
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) return 'Used up';
  return null;
};

const usageOf = (coupon) => {
  const used =
    coupon.usageLimit != null
      ? `Used ${coupon.usedCount} of ${coupon.usageLimit}`
      : `Used ${coupon.usedCount} time${coupon.usedCount === 1 ? '' : 's'}`;
  // One that has ended says so on its badge.
  if (!coupon.expiresAt || new Date(coupon.expiresAt) < new Date()) return used;
  const day = new Date(coupon.expiresAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
  return `${used}, ends ${day}`;
};

/** The offer as a paper ticket: the discount on the stub, the code beside it. */
const TicketFace = ({ coupon, live = true, children }) => {
  const amount =
    coupon.type === 'percent' ? `${coupon.value || 0}%` : formatRupees(coupon.value || 0);
  return (
    <div className="ticket flex rounded-tile bg-surface-sunken overflow-hidden">
      <div
        style={live ? { backgroundColor: MOODS.pink } : undefined}
        className={cx(
          'w-[112px] shrink-0 px-2 flex flex-col items-center justify-center transition-colors duration-200',
          live ? 'text-[#1d2419]' : 'bg-ink/[0.06] text-ink-muted'
        )}
      >
        <span
          className={cx(
            'font-bold tabular leading-none',
            amount.length > 5 ? 'text-[22px]' : amount.length > 3 ? 'text-[28px]' : 'text-[34px]'
          )}
        >
          {amount}
        </span>
        <span className="mt-1 text-[16px] font-semibold">off</span>
      </div>
      <div className="flex-1 min-w-0 p-4 border-l-2 border-dashed border-surface">{children}</div>
    </div>
  );
};

const CouponCard = forwardRef(({ coupon, onToggle, onDelete }, ref) => {
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const problem = problemOf(coupon);

  const toggle = async (next) => {
    try {
      await api.patch(`/coupons/${coupon._id}`, { isActive: next });
      onToggle({ ...coupon, isActive: next });
    } catch (error) {
      toast.error(error.message);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await api.delete(`/coupons/${coupon._id}`);
      toast.success(`${coupon.code} is deleted`);
      onDelete(coupon._id);
    } catch (error) {
      toast.error(error.message);
      setDeleting(false);
    }
  };

  return (
    <motion.div
      ref={ref}
      layout="position"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.18, ease: EASE } }}
      transition={spring.layout}
    >
      <TicketFace coupon={coupon} live={coupon.isActive && !problem}>
        <div className="flex items-center gap-3">
          <p className="flex-1 min-w-0 text-[19px] leading-[24px] font-bold tracking-wide text-ink break-all">
            {coupon.code}
          </p>
          <Toggle checked={coupon.isActive} onChange={toggle} label={`${coupon.code} switched on`} />
        </div>
        <p className="mt-1 text-[15px] leading-[20px] text-ink">{describe(coupon)}</p>

        {asking ? (
          <div className="mt-2 h-10 flex items-center gap-1.5">
            <p className="flex-1 text-[15px] font-semibold text-ink">Delete it?</p>
            <Button size="sm" variant="secondary" onClick={() => setAsking(false)}>
              Keep
            </Button>
            <Button size="sm" variant="danger" loading={deleting} onClick={remove}>
              Delete
            </Button>
          </div>
        ) : (
          <div className="mt-2 h-10 flex items-center gap-2">
            {problem && <Badge tone="amber">{problem}</Badge>}
            <p className="flex-1 min-w-0 text-[14px] text-ink-muted truncate">{usageOf(coupon)}</p>
            <button
              type="button"
              onClick={() => setAsking(true)}
              aria-label={`Delete ${coupon.code}`}
              className="press -mr-1.5 w-10 h-10 rounded-full text-ink-muted flex items-center justify-center"
            >
              <Trash2 className="w-[18px] h-[18px]" />
            </button>
          </div>
        )}
      </TicketFace>
    </motion.div>
  );
});
CouponCard.displayName = 'CouponCard';

const AdminCoupons = () => {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { coupons: list } = await api.get('/coupons');
      setCoupons(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const closeForm = useCallback(() => setShowForm(false), []);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (event) => {
    event.preventDefault();

    if (!form.code.trim() || !form.value) {
      toast.error('A code and a discount are needed');
      return;
    }

    setSaving(true);
    try {
      const payload = toCoupon(form);

      const { coupon } = await api.post('/coupons', payload);
      toast.success(`${coupon.code} is ready to use`);
      setCoupons((current) => [coupon, ...current]);
      setForm(emptyForm);
      setShowForm(false);
    } catch (error) {
      toast.error(error.details?.map((d) => d.message).join('. ') ?? error.message);
    } finally {
      setSaving(false);
    }
  };

  const text = (key, props) => (
    <input
      value={form[key]}
      onChange={(event) => setForm({ ...form, [key]: event.target.value })}
      className={inputClass}
      {...props}
    />
  );
  const number = (key, placeholder) =>
    text(key, { type: 'number', inputMode: 'decimal', step: 'any', placeholder });

  return (
    <>
      <PageHeader
        title="Offers"
        mood={MOODS.pink}
        back={false}
        wide
        right={
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="press h-11 pl-3.5 pr-5 rounded-full bg-[#1d2419] text-white text-[16px] font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-5 h-5" />
            New
          </button>
        }
      />
      <Body>
        {loading ? (
          <RowsSkeleton label="Loading offers" count={3} className="h-[128px]" />
        ) : error ? (
          <EmptyState
            icon={<WifiOff className="w-9 h-9 icon-big" />}
            title="Could not load the offers"
            message={error}
            action={<Button onClick={load}>Try again</Button>}
          />
        ) : coupons.length === 0 ? (
          <EmptyState
            icon={<Ticket className="w-10 h-10 icon-big" />}
            title="No offers yet"
            message="Make a code, and customers can type it at checkout."
            action={<Button onClick={() => setShowForm(true)}>Make an offer</Button>}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
            <AnimatePresence mode="popLayout">
              {coupons.map((coupon) => (
                <CouponCard
                  key={coupon._id}
                  coupon={coupon}
                  onToggle={(updated) =>
                    setCoupons((c) => c.map((x) => (x._id === updated._id ? updated : x)))
                  }
                  onDelete={(deletedId) => setCoupons((c) => c.filter((x) => x._id !== deletedId))}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </Body>

      <Sheet open={showForm} onClose={closeForm} title="New offer" onSubmit={submit}>
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* The ticket fills in as you type. */}
          <TicketFace coupon={toCoupon(form)}>
            <p className="text-[19px] leading-[24px] font-bold tracking-wide text-ink break-all">
              {form.code || 'YOURCODE'}
            </p>
            <p className="mt-1 text-[15px] leading-[20px] text-ink">{describe(toCoupon(form))}</p>
          </TicketFace>

          <Field label="Code">
            {text('code', {
              onChange: (event) => setForm({ ...form, code: event.target.value.toUpperCase() }),
              placeholder: 'DIWALI20',
              autoCapitalize: 'characters',
              autoComplete: 'off',
              className: cx(inputClass, 'font-semibold tracking-wide'),
            })}
          </Field>

          <div className="grid grid-cols-2 gap-3 items-end">
            <Field as="div" label="Discount in">
              <RubberSegment
                aria-label="Discount in"
                className="size-picker w-full"
                items={[
                  { value: 'percent', label: '%' },
                  { value: 'flat', label: '₹' },
                ]}
                value={form.type}
                onChange={(type) => setForm((current) => ({ ...current, type }))}
                height={52}
                radius={16}
                trackColor="rgb(var(--surface-sunken))"
                thumbColor="rgb(var(--surface-raised))"
                textColor="rgb(var(--ink-muted))"
                activeTextColor="rgb(var(--ink))"
              />
            </Field>
            <Field label={form.type === 'percent' ? 'Percent off' : 'Rupees off'}>
              {number('value', form.type === 'percent' ? '20' : '50')}
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Orders over (₹)">{number('minOrder', 'Any')}</Field>
            {form.type === 'percent' && (
              <Field label="At most (₹ off)">{number('maxDiscount', 'No limit')}</Field>
            )}
          </div>
          {form.type === 'percent' && !form.maxDiscount && (
            <p className="-mt-1.5 text-[14px] leading-[19px] text-ink-muted">
              Set "At most", or a very large order takes off more than you meant.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Uses in all">{number('usageLimit', 'No limit')}</Field>
            <Field label="Per customer">{number('perUserLimit', 'No limit')}</Field>
          </div>
          <Field label="Last day">{text('expiresAt', { type: 'date' })}</Field>
        </div>
        <div className="shrink-0 px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <Button type="submit" size="lg" fullWidth loading={saving} className="!h-[60px]">
            Create the offer
          </Button>
        </div>
      </Sheet>
    </>
  );
};

export default AdminCoupons;
