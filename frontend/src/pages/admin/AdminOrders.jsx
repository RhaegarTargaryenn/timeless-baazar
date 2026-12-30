import React, { forwardRef, useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

import { Receipt, Check, ChevronDown, Phone, MapPin, WifiOff } from '../../components/icons';
import PageHeader from '../../components/PageHeader';
import { Price } from '../../components/ProductCard';
import ProductPhoto from '../../components/ProductPhoto';
import {
  Badge,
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
import { api, formatRupees } from '../../lib/api';
import { haptic } from '../../lib/haptics';
import { MOODS } from '../../lib/moods';
import { EASE, gridContainer, gridItem, spring } from '../../lib/motion';
import { Body, Filter, RowsSkeleton, useWide } from './kit';

/**
 * Orders, for the shop.
 *
 * The client reads orders off a Google Sheet today and rings customers back
 * from it. This screen is meant to replace that habit, so it is built around
 * the two things that routine actually needs: **who to call**, and **what to
 * put in the bag**. Everything else is secondary.
 *
 * Three states: `placed`, `completed` and `cancelled`. See ORDER_STATUSES in
 * `backend/src/models/Order.js` for why the original six became these.
 *
 * `cancelled` is an end state beside `completed`, never a stage on the way to
 * it -- nothing here draws the three as a progress bar. Cancelling is rare and
 * destructive, so unlike "Mark done" it lives one level down in the expanded
 * panel and asks first. Every move is reversible: reopening puts the order back
 * to `placed`, which also hands the customer back their coupon use.
 */

const FILTERS = [
  { id: 'placed', label: 'To do' },
  { id: 'completed', label: 'Done' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'all', label: 'All' },
];

const STATUS = {
  placed: { label: 'To do', tone: 'amber' },
  completed: { label: 'Done', tone: 'brand' },
  cancelled: { label: 'Cancelled', tone: 'red' },
};

const formatWhen = (value) => {
  const date = new Date(value);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();

  const time = date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });

  // "Today, 4:20 pm" is what the client needs on the busy rows; older ones get
  // a date instead, because the time of day stops mattering.
  if (sameDay) return `Today, ${time}`;

  return `${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${time}`;
};

/**
 * The note written into the order's history, and what the toast says. The notes
 * are the shop's only record of who did what.
 */
const NOTES = {
  completed: 'Completed by shop',
  cancelled: 'Cancelled by shop',
  placed: 'Reopened by shop',
};

const MESSAGES = {
  completed: 'is done',
  cancelled: 'is cancelled',
  placed: 'is back in To do',
};

const nameOf = (order) => order.userName || order.address?.label || 'Customer';
const countOf = (order) => order.items.reduce((sum, item) => sum + item.quantity, 0);

/**
 * Moving one order between states, shared by the card and the table row.
 *
 * A finished order leaves the list, so the toast carries an Undo: at a counter,
 * with one hand, the wrong row gets tapped.
 */
const useOrderStatus = (order, onChanged) => {
  const [saving, setSaving] = useState(false);

  const move = async (next, undoTo) => {
    setSaving(true);
    try {
      const { order: updated } = await api.patch(`/orders/${order.orderNumber}/status`, {
        status: next,
        note: NOTES[next],
      });

      // Cancelling is not a success. It gets the heavier "something happened"
      // pattern rather than the one the customer's order confirmation uses.
      haptic(next === 'completed' ? 'success' : next === 'cancelled' ? 'warning' : 'impact');
      onChanged(updated);
      toast.success(
        (shown) => (
          <span className="flex items-center gap-3">
            {nameOf(order)} {MESSAGES[next]}
            {undoTo && (
              <button
                type="button"
                onClick={() => {
                  toast.dismiss(shown.id);
                  move(undoTo);
                }}
                className="-my-2 py-2 px-1 font-bold underline underline-offset-4"
              >
                Undo
              </button>
            )}
          </span>
        ),
        { duration: undoTo ? 6000 : 3000 }
      );
    } catch (error) {
      haptic('error');
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  return { setStatus: (next) => move(next, order.status), saving };
};

/** What to put in the bag, at a glance. */
const Bowls = ({ items, small = false, ring }) => {
  const size = small ? 'w-10' : 'w-14';
  return (
    <span className={cx('flex', small ? '-space-x-3' : '-space-x-4')}>
      {items.slice(0, 4).map((item, index) => (
        <ProductPhoto
          key={index}
          src={item.image}
          className={cx(size, 'shrink-0 rounded-full ring-[3px]', ring)}
        />
      ))}
      {items.length > 4 && (
        <span
          className={cx(
            size,
            'shrink-0 aspect-square rounded-full ring-[3px] bg-surface-raised flex items-center justify-center text-[14px] font-semibold text-ink',
            ring
          )}
        >
          +{items.length - 4}
        </span>
      )}
    </span>
  );
};

/** Ringing the customer is what the shop does most with an order. */
const Call = ({ phone, className }) => (
  <a
    href={`tel:${phone}`}
    aria-label={`Call ${phone}`}
    onClick={(event) => {
      event.stopPropagation();
      haptic('tap');
    }}
    style={{ backgroundColor: MOODS.mint }}
    className={cx(
      'press shrink-0 w-12 h-12 rounded-full text-[#1d2419] flex items-center justify-center',
      className
    )}
  >
    <Phone className="w-5 h-5" />
  </a>
);

/** Items, address and money: everything needed to hand the order over. */
const OrderDetail = ({ order, saving, onCancel }) => {
  const [asking, setAsking] = useState(false);
  const { address } = order;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_300px] lg:gap-10">
      <div>
        <ul className="space-y-3">
          {order.items.map((item, index) => (
            <li
              key={`${item.productId ?? index}-${item.variantId ?? index}`}
              className="flex items-center gap-3"
            >
              <ProductPhoto src={item.image} className="w-14 shrink-0 rounded-2xl" />
              <div className="flex-1 min-w-0">
                <p className="text-[16px] leading-[20px] font-semibold text-ink">{item.name}</p>
                <p className="text-[14px] text-ink-muted">
                  {item.variantLabel} × {item.quantity}
                </p>
              </div>
              <Price paise={item.price * item.quantity} className="shrink-0 text-[16px]" />
            </li>
          ))}
        </ul>

        {/* Only the lines that say something: no "₹0 off", no "free" delivery. */}
        <div className="mt-4 pt-4 border-t border-line space-y-2 text-[15px]">
          {order.discount > 0 && (
            <>
              <div className="flex justify-between text-ink-muted">
                <span>Subtotal</span>
                <span className="tabular">{formatRupees(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-brand-600 font-semibold">
                <span>Discount{order.coupon?.code ? ` (${order.coupon.code})` : ''}</span>
                <span className="tabular">−{formatRupees(order.discount)}</span>
              </div>
            </>
          )}
          <div className="flex items-center justify-between">
            <span className="text-[17px] font-bold text-ink">Total</span>
            <Price paise={order.total} className="text-[21px]" />
          </div>
        </div>
      </div>

      <div className="space-y-4 text-[15px] leading-[21px]">
        {address && (
          <div className="flex gap-3">
            <MapPin className="w-5 h-5 shrink-0 text-ink-muted" />
            <div className="min-w-0 text-ink">
              <p className="font-semibold">{address.label}</p>
              <p>{[address.street, address.street2, address.village].filter(Boolean).join(', ')}</p>
              <p className="text-ink-muted">
                {address.city}, {address.state} {address.zipCode}
              </p>
              {address.phone && <p className="text-ink-muted tabular">{address.phone}</p>}
              {order.userEmail && <p className="text-ink-muted truncate">{order.userEmail}</p>}
            </div>
          </div>
        )}

        {/*
          Cancelling writes a customer's order off, so it sits behind opening the
          order and then behind a question.
        */}
        {order.status !== 'cancelled' &&
          (asking ? (
            <div className="flex items-center gap-2">
              <p className="flex-1 font-semibold text-ink">Cancel this order?</p>
              <Button size="sm" variant="secondary" onClick={() => setAsking(false)}>
                Keep
              </Button>
              <Button size="sm" variant="danger" loading={saving} onClick={onCancel}>
                Cancel it
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                haptic('tap');
                setAsking(true);
              }}
              className="press h-10 font-semibold text-coral"
            >
              Cancel this order
            </button>
          ))}
      </div>
    </div>
  );
};

/**
 * One order, on a phone: who, what and how much, the call button, and one big
 * button to finish it. Read at arm's length, used with one thumb.
 */
const OrderCard = forwardRef(({ order, onChanged }, ref) => {
  const [open, setOpen] = useState(false);
  const { setStatus, saving } = useOrderStatus(order, onChanged);
  const waiting = order.status === 'placed';
  const status = STATUS[order.status];

  return (
    <motion.article
      ref={ref}
      variants={gridItem}
      layout="position"
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.18, ease: EASE } }}
      transition={spring.layout}
      className="p-4 rounded-tile bg-surface-sunken"
    >
      <div className="flex items-center justify-between gap-3">
        <Bowls items={order.items} ring="ring-surface-sunken" />
        {!waiting && (
          <Badge tone={status.tone} className="!px-3 !py-1 !text-[13px]">
            {status.label}
          </Badge>
        )}
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[19px] leading-[24px] font-bold text-ink truncate">{nameOf(order)}</p>
          <p className="text-[14px] text-ink-muted">
            {formatWhen(order.createdAt)}, {countOf(order)} item{countOf(order) === 1 ? '' : 's'}
          </p>
        </div>
        <Price paise={order.total} className="shrink-0 text-[21px]" />
      </div>

      <div className="mt-4 flex items-center gap-2">
        {order.address?.phone && <Call phone={order.address.phone} />}
        <Button
          variant={waiting ? 'primary' : 'secondary'}
          loading={saving}
          onClick={() => setStatus(waiting ? 'completed' : 'placed')}
          className="flex-1 !px-3"
        >
          {!saving && waiting && <Check className="w-5 h-5" />}
          {waiting ? 'Mark done' : 'Reopen'}
        </Button>
        <button
          type="button"
          onClick={() => {
            haptic('tap');
            setOpen((value) => !value);
          }}
          aria-expanded={open}
          aria-label={open ? 'Hide details' : 'Show details'}
          className="press shrink-0 w-12 h-12 rounded-full bg-surface-raised text-ink flex items-center justify-center"
        >
          <ChevronDown
            className={cx('w-5 h-5 transition-transform duration-200', open && 'rotate-180')}
          />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE }}
            className="overflow-hidden"
          >
            <p className="pt-5 pb-4 text-[14px] text-ink-muted tabular">{order.orderNumber}</p>
            <OrderDetail order={order} saving={saving} onCancel={() => setStatus('cancelled')} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
});
OrderCard.displayName = 'OrderCard';

/**
 * The same orders as a table, for a desktop, where the job is running down the
 * list. A row opens in place, so the shop never loses its position.
 */
const OrderTable = ({ orders, onChanged }) => {
  const [openId, setOpenId] = useState(null);

  return (
    <Table>
      <THead>
        <TR>
          <TH>Customer</TH>
          <TH>Items</TH>
          <TH>When</TH>
          <TH align="right">Total</TH>
          <TH>Status</TH>
          <TH />
        </TR>
      </THead>
      <TBody>
        {orders.map((order) => (
          <OrderRow
            key={order._id}
            order={order}
            open={openId === order._id}
            onToggle={() => setOpenId((current) => (current === order._id ? null : order._id))}
            onChanged={onChanged}
          />
        ))}
      </TBody>
    </Table>
  );
};

const OrderRow = ({ order, open, onToggle, onChanged }) => {
  const { setStatus, saving } = useOrderStatus(order, onChanged);
  const waiting = order.status === 'placed';
  const status = STATUS[order.status];

  return (
    <>
      <TR interactive onClick={onToggle} className={cx(open && '!border-b-0')}>
        <TD>
          <div className="flex items-center gap-3">
            {order.address?.phone && <Call phone={order.address.phone} className="!w-10 !h-10" />}
            <div className="min-w-0">
              <p className="font-semibold truncate">{nameOf(order)}</p>
              <p className="text-[13px] text-ink-muted tabular">
                {order.address?.phone ?? 'No phone number'}
              </p>
            </div>
          </div>
        </TD>
        <TD>
          <div className="flex items-center gap-3">
            <Bowls small items={order.items} ring="ring-surface-sunken" />
            <span className="text-ink-muted tabular">{countOf(order)}</span>
          </div>
        </TD>
        <TD className="whitespace-nowrap">
          <p>{formatWhen(order.createdAt)}</p>
          <p className="text-[13px] text-ink-muted tabular">{order.orderNumber}</p>
        </TD>
        <TD align="right">
          <Price paise={order.total} className="text-[17px]" />
        </TD>
        <TD>
          <Badge tone={status.tone} className="!px-3 !py-1 !text-[13px]">
            {status.label}
          </Badge>
        </TD>
        <TD align="right" onClick={(event) => event.stopPropagation()}>
          <div className="flex items-center justify-end gap-2">
            <Button
              size="sm"
              variant={waiting ? 'primary' : 'secondary'}
              loading={saving}
              onClick={() => setStatus(waiting ? 'completed' : 'placed')}
            >
              {waiting ? 'Mark done' : 'Reopen'}
            </Button>
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={open}
              aria-label={open ? 'Hide details' : 'Show details'}
              className="press w-10 h-10 rounded-full bg-surface-raised flex items-center justify-center"
            >
              <ChevronDown
                className={cx('w-4 h-4 transition-transform duration-200', open && 'rotate-180')}
              />
            </button>
          </div>
        </TD>
      </TR>

      {open && (
        <TR>
          <TD colSpan={6} className="!pt-2 !pb-6">
            <OrderDetail order={order} saving={saving} onCancel={() => setStatus('cancelled')} />
          </TD>
        </TR>
      )}
    </>
  );
};

const EMPTY = {
  placed: {
    title: 'All caught up',
    message: 'Every order has been handed over. New ones appear here.',
  },
  completed: { title: 'Nothing done yet', message: 'Orders you mark done move here.' },
  cancelled: { title: 'None cancelled', message: 'Orders you cancel move here.' },
  all: { title: 'No orders yet', message: 'Orders customers place appear here.' },
};

const AdminOrders = () => {
  const [orders, setOrders] = useState([]);
  const [counts, setCounts] = useState({ all: 0, placed: 0, completed: 0, cancelled: 0 });
  const [filter, setFilter] = useState('placed');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const wide = useWide();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get('/orders/admin/all?limit=100');
      setOrders(data.orders);
      setCounts(data.counts ?? { all: data.total, placed: 0, completed: 0, cancelled: 0 });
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
   * Swap the changed order in place and adjust the counts locally.
   *
   * A refetch would be simpler but it reorders the list under the client's
   * finger the instant they tap "Mark done", which on a phone means the next
   * row jumps into where their thumb already is.
   */
  const handleChanged = useCallback((updated) => {
    let previous;

    setOrders((current) =>
      current.map((order) => {
        if (order._id !== updated._id) return order;
        previous = order.status;
        return { ...order, ...updated };
      })
    );

    // Decrement whichever bucket it left and increment the one it joined, rather
    // than assuming a two-way toggle -- with three statuses an order can move
    // from cancelled straight back to placed.
    setCounts((current) => {
      if (!previous || previous === updated.status) return current;
      return {
        ...current,
        [previous]: Math.max(0, (current[previous] ?? 0) - 1),
        [updated.status]: (current[updated.status] ?? 0) + 1,
      };
    });
  }, []);

  // Filtering client-side: the whole book is one request at this shop's volume,
  // and it keeps a tab switch instant rather than a round trip.
  const visible = useMemo(
    () => (filter === 'all' ? orders : orders.filter((order) => order.status === filter)),
    [orders, filter]
  );

  return (
    <>
      <PageHeader title="Orders" mood={MOODS.sky} back={false} wide />
      <Body className="space-y-4">
        {/* Counts come from the server, so they cover every order, not this page. */}
        <Filter
          className="lg:max-w-[560px]"
          label="Which orders"
          options={FILTERS.map((option) => ({ ...option, count: counts[option.id] ?? 0 }))}
          value={filter}
          onChange={setFilter}
        />

        {loading ? (
          <RowsSkeleton label="Loading orders" className="h-[184px] lg:h-[68px]" />
        ) : error ? (
          <EmptyState
            icon={<WifiOff className="w-9 h-9 icon-big" />}
            title="Could not load the orders"
            message={error}
            action={<Button onClick={load}>Try again</Button>}
          />
        ) : visible.length === 0 ? (
          <EmptyState icon={<Receipt className="w-10 h-10 icon-big" />} {...EMPTY[filter]} />
        ) : wide ? (
          <OrderTable orders={visible} onChanged={handleChanged} />
        ) : (
          <motion.div
            key={filter}
            variants={gridContainer}
            initial="initial"
            animate="animate"
            className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start"
          >
            <AnimatePresence mode="popLayout">
              {visible.map((order) => (
                <OrderCard key={order._id} order={order} onChanged={handleChanged} />
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </Body>
    </>
  );
};

export default AdminOrders;
