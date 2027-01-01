import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, ArrowRight, Tag, X, MapPin, Wallet } from '../components/icons';
import toast from 'react-hot-toast';

import { useAuth } from '../context/AuthContext';
import VerifyEmailGate from '../components/VerifyEmailGate';
import useCartStore from '../store/cartStore';
import { api, formatRupees } from '../lib/api';
import AddressManager from '../components/AddressManager';
import PaymentMethod from '../components/PaymentMethod';
import PageHeader from '../components/PageHeader';
import ProductPhoto from '../components/ProductPhoto';
import { MOODS } from '../lib/moods';
import OrderAccepted from '../components/OrderAccepted';
import { Price } from '../components/ProductCard';
import { spring, tap, EASE } from '../lib/motion';
import { haptic } from '../lib/haptics';
import { cx } from '../components/ui';

const STEPS = [
  { id: 1, label: 'Address', icon: MapPin },
  { id: 2, label: 'Payment', icon: Wallet },
];

const Checkout = () => {
  const navigate = useNavigate();
  const { items, getTotal, clearCart, toOrderItems } = useCartStore();
  const { isVerified } = useAuth();

  // The cart is its own page now, so checkout starts at the address. The old
  // first step just re-listed what /cart already shows.
  const [step, setStep] = useState(1);
  const [isProcessing, setIsProcessing] = useState(false);

  const [selectedAddress, setSelectedAddress] = useState(null);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [discountCode, setDiscountCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [orderNumber, setOrderNumber] = useState('');

  /**
   * An order has been placed. A ref, not state, and that is the whole point.
   *
   * The guard below sends an empty cart back to /cart. Placing an order empties
   * the cart, so the guard has to know not to fire -- and it cannot learn that
   * from `orderNumber`, because the two updates land in different React lanes.
   * `clearCart()` is a Zustand store write, which reaches React through
   * `useSyncExternalStore` at **sync** priority; `setOrderNumber` is ordinary
   * state at **default** priority. Sync wins, so there is one render in between
   * where the cart is already empty and `orderNumber` is still ''. The effect
   * ran in that gap and replaced the route with /cart before the success screen
   * could mount -- the order was created, the toast fired, and the customer was
   * dropped on an empty cart having never seen it.
   *
   * A ref is written synchronously and is visible to that in-between render, so
   * there is no gap to race.
   */
  const orderPlaced = useRef(false);

  useEffect(() => {
    if (items.length === 0 && !orderPlaced.current) navigate('/cart', { replace: true });
  }, [items, navigate]);

  // All paise. Indicative — the server recomputes every figure from its own
  // catalogue when the order is placed.
  const subtotal = getTotal();
  const discount = appliedCoupon?.discount ?? 0;
  const total = subtotal - discount;

  /**
   * Coupons are checked by the API.
   *
   * The old version compared the typed text to the string 'SAVE10' in the
   * browser: readable in devtools, valid forever, reusable without limit. The
   * server also says *why* a code failed, which beats "invalid code".
   */
  const applyCoupon = async () => {
    const code = discountCode.trim().toUpperCase();
    if (!code) return;

    setCheckingCoupon(true);
    try {
      const result = await api.post('/coupons/validate', { code, subtotal });
      setAppliedCoupon({ code: result.coupon.code, discount: result.discount });
      haptic('select');
      toast.success(`${formatRupees(result.discount)} off applied`);
    } catch (error) {
      haptic('warning');
      toast.error(error.message);
    } finally {
      setCheckingCoupon(false);
    }
  };

  const placeOrder = async () => {
    if (!selectedAddress || !selectedPayment) return;
    setIsProcessing(true);

    try {
      /**
       * Notice what is not sent: prices, subtotal, total.
       *
       * The request says only what was chosen and how many. The server resolves
       * every price from the live catalogue, re-checks the coupon, computes the
       * total, and writes the Google Sheet with retries.
       */
      const { order } = await api.post('/orders', {
        items: toOrderItems(),
        address: {
          label: selectedAddress.label,
          street: selectedAddress.street,
          street2: selectedAddress.street2 ?? '',
          village: selectedAddress.village ?? '',
          city: selectedAddress.city,
          state: selectedAddress.state,
          zipCode: selectedAddress.zipCode,
          country: selectedAddress.country ?? 'India',
          phone: selectedAddress.phone ?? '',
        },
        couponCode: appliedCoupon?.code ?? null,
        paymentMethod: 'cod',
      });

      // Before clearCart(), always: the guard above reads this ref during the
      // render that Zustand's sync update triggers.
      orderPlaced.current = true;
      setOrderNumber(order.orderNumber);
      clearCart();
      // The one pattern the customer is meant to notice. This is the moment the
      // whole flow exists for, and it lands with the order-accepted screen.
      haptic('success');
    } catch (error) {
      /*
        Show what the server actually said, fields included.

        A 409 means the catalogue moved under the customer -- something went out
        of stock, or a price changed. A 400 comes back as the bare sentence
        "Some fields need fixing." with the offending fields in `details`, and
        the toast used to throw those away: the one case where the customer is
        genuinely stuck was also the one where nothing on screen said why.

        The full error goes to the console too, status and all, so a failure can
        be read off a phone plugged into a laptop without guessing.
      */
      const fields = Array.isArray(error.details)
        ? error.details.map((detail) => `${detail.field}: ${detail.message}`).join(', ')
        : '';

      console.error('[checkout] order failed', {
        status: error.status,
        message: error.message,
        details: error.details,
      });

      haptic('error');
      toast.error(fields ? `${error.message} (${fields})` : error.message);
      setIsProcessing(false);
    }
  };

  const next = () => {
    if (step === 1) {
      if (!selectedAddress) {
        haptic('warning');
        toast.error('Pick a delivery address');
        return;
      }
      haptic('select');
      setStep(2);
      return;
    }
    if (!selectedPayment) {
      haptic('warning');
      toast.error('Pick a payment method');
      return;
    }
    placeOrder();
  };

  // Google accounts arrive verified. An unverified email/password account is
  // stopped here rather than at login — see VerifyEmailGate for why.
  if (!isVerified) return <VerifyEmailGate />;

  // ── Success ─────────────────────────────────────────────────────────────
  if (orderNumber) {
    return (
      <OrderAccepted
        orderNumber={orderNumber}
        onTrack={() => navigate('/track-order')}
        onHome={() => navigate('/')}
      />
    );
  }

  // ── Steps ────────────────────────────────────────────────────────────────
  return (
    // Clipped: a step entering from the side must not widen the page on a phone.
    <div className="min-h-screen bg-surface overflow-x-clip">
      {/*
        Back walks the steps before it leaves the flow -- on step 2 it returns
        to the address, and only from step 1 does it drop out to wherever the
        customer came from.
      */}
      <PageHeader
        title="Checkout"
        mood={MOODS.sun}
        onBack={() => (step > 1 ? setStep(step - 1) : navigate(-1))}
        below={
          <ol className="flex gap-2 px-4 pb-3">
            {STEPS.map(({ id, label, icon: Icon }) => {
              const done = step > id;
              const active = step === id;
              return (
                <li key={id} className="flex-1">
                  <button
                    type="button"
                    onClick={() => setStep(id)}
                    disabled={!done}
                    aria-current={active ? 'step' : undefined}
                    className={cx(
                      'relative w-full h-12 rounded-full flex items-center justify-center gap-2 text-[16px] font-semibold',
                      active ? 'text-[#1d2419]' : 'bg-surface-sunken text-ink-muted'
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="checkout-step"
                        transition={spring.layout}
                        style={{ backgroundColor: MOODS.sun }}
                        className="absolute inset-0 rounded-full"
                      />
                    )}
                    {done ? (
                      <Check className="relative w-5 h-5 text-brand-600" />
                    ) : (
                      <Icon className="relative w-5 h-5" />
                    )}
                    <span className="relative">{label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        }
      />

      <div className="max-w-3xl mx-auto px-4 pt-3 pb-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.24, ease: EASE }}
          >
            {step === 1 ? (
              <AddressManager
                onSelectAddress={setSelectedAddress}
                selectedAddressId={selectedAddress?._id}
              />
            ) : (
              <>
                <PaymentMethod
                  onSelectMethod={setSelectedPayment}
                  selectedMethod={selectedPayment}
                />

                {/* Coupon */}
                <div className="mt-6">
                  <p className="text-[17px] font-bold text-ink mb-2">Have a code?</p>
                  {appliedCoupon ? (
                    <div className="flex items-center gap-3 p-3 rounded-2xl bg-brand-50 dark:bg-brand-950/40 border border-brand-200 dark:border-brand-900">
                      <Tag className="w-4 h-4 text-brand-700 dark:text-brand-400 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-ink font-mono">
                          {appliedCoupon.code}
                        </p>
                        <p className="text-xs text-brand-700 dark:text-brand-400">
                          {formatRupees(appliedCoupon.discount)} off
                        </p>
                      </div>
                      <motion.button
                        whileTap={tap}
                        onClick={() => {
                          setDiscountCode('');
                          setAppliedCoupon(null);
                        }}
                        aria-label="Remove code"
                        className="w-8 h-8 rounded-full bg-surface-raised flex items-center justify-center text-ink-muted"
                      >
                        <X className="w-4 h-4" />
                      </motion.button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        value={discountCode}
                        onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
                        placeholder="Enter code"
                        className="flex-1 min-w-0 h-[52px] px-5 rounded-full bg-surface-sunken border border-transparent text-[16px] text-ink font-mono tracking-wide placeholder:font-sans placeholder:tracking-normal placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
                      />
                      <motion.button
                        whileTap={tap}
                        onClick={applyCoupon}
                        disabled={checkingCoupon || !discountCode.trim()}
                        className="press px-6 h-[52px] rounded-full bg-brand-600 text-white text-[16px] font-semibold disabled:opacity-40"
                      >
                        {checkingCoupon ? '...' : 'Apply'}
                      </motion.button>
                    </div>
                  )}
                </div>

                {/* Summary */}
                <motion.div layout className="mt-6 p-5 rounded-tile bg-surface-sunken">
                  <div className="mb-4 flex -space-x-4">
                    {items.slice(0, 7).map((item) => (
                      <ProductPhoto
                        key={`${item.productId}-${item.variantId}`}
                        src={item.image}
                        alt={item.name}
                        className="w-14 rounded-full ring-[3px] ring-surface-sunken"
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[16px]">
                    <span className="text-ink-muted">Subtotal</span>
                    <span className="font-semibold text-ink tabular">
                      {formatRupees(subtotal)}
                    </span>
                  </div>
                  {discount > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="flex items-center justify-between text-[16px] mt-2 text-brand-700 dark:text-brand-400"
                    >
                      <span>Discount</span>
                      <span className="font-semibold tabular">−{formatRupees(discount)}</span>
                    </motion.div>
                  )}
                  <div className="flex items-center justify-between text-[16px] mt-2">
                    <span className="text-ink-muted">Delivery</span>
                    <span className="font-semibold text-brand-600">Free</span>
                  </div>
                  <div className="h-px bg-line my-3" />
                  <div className="flex items-center justify-between">
                    <span className="text-[18px] font-bold text-ink">Total</span>
                    <Price paise={total} className="text-[24px]" />
                  </div>
                </motion.div>
              </>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="sticky bottom-[max(1rem,env(safe-area-inset-bottom))] mt-6 z-20">
          <motion.button
            whileTap={tap}
            onClick={next}
            disabled={isProcessing}
            className="w-full h-[60px] rounded-full bg-brand-600 text-white text-[17px] font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isProcessing ? (
              <>
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                Placing order...
              </>
            ) : step === 1 ? (
              <>
                Continue to payment
                <ArrowRight className="w-4 h-4" />
              </>
            ) : (
              <>
                Place order
                <span className="tabular">{formatRupees(total)}</span>
              </>
            )}
          </motion.button>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
