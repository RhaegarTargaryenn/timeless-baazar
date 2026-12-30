import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, MailCheck, RefreshCw } from './icons';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { MOODS } from '../lib/moods';
import { BandButton } from './PageHeader';
import WordHero from './WordHero';

/**
 * Shown in place of checkout when an email/password account has not confirmed
 * its address yet.
 *
 * Verification used to be enforced at login, which meant a brand-new customer
 * was signed out and left staring at a spam folder. Here they have already
 * browsed, filled a cart, and have a reason to finish the step — and the two
 * things they need (resend, re-check) are on screen.
 *
 * Google accounts never reach this: Firebase reports them verified.
 */
const VerifyEmailGate = () => {
  const navigate = useNavigate();
  const { user, refreshUser, resendVerificationEmail } = useAuth();
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);

  const handleRecheck = async () => {
    setChecking(true);
    try {
      const fresh = await refreshUser();
      if (fresh?.emailVerified) {
        toast.success('Email verified. Taking you to checkout.');
      } else {
        toast('Still not verified. Click the link in your email, then try again.');
      }
    } catch {
      toast.error('Could not check right now.');
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    setSending(true);
    try {
      await resendVerificationEmail();
      toast.success('Verification email sent.');
    } catch (err) {
      toast.error(
        err?.code === 'auth/too-many-requests'
          ? 'Too many requests. Wait a few minutes and try again.'
          : 'Could not send the email.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <WordHero
      mood={MOODS.sky}
      word="बस एक कदम"
      wordClassName="text-[clamp(52px,17vw,110px)]"
      action={
        <BandButton label="Go back" onClick={() => navigate(-1)}>
          <ChevronLeft className="w-5 h-5" />
        </BandButton>
      }
      picture={
        <span className="mt-16 sm:mt-24 w-[104px] h-[104px] rounded-full bg-white flex items-center justify-center">
          <MailCheck className="w-14 h-14" weight="duotone" />
        </span>
      }
      title="Confirm your email"
      subtitle={user?.email}
    >
      <div className="max-w-sm mx-auto pb-10 text-center">
        <p className="text-[16px] leading-[23px] text-ink">
          Open the link we sent you, then come back here. Your cart is saved.
        </p>
        <p className="mt-2 text-[15px] leading-[21px] text-ink-muted">
          Not in your inbox? Look in Spam or Promotions.
        </p>

        <button
          type="button"
          onClick={handleRecheck}
          disabled={checking}
          className="press mt-6 w-full h-[60px] rounded-full bg-brand-600 text-white text-[17px] font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {checking && <RefreshCw className="w-5 h-5 animate-spin" />}
          {checking ? 'Checking...' : 'I have confirmed it'}
        </button>
        <button
          type="button"
          onClick={handleResend}
          disabled={sending}
          className="press mt-3 w-full h-14 rounded-full bg-surface-sunken text-ink text-[16px] font-semibold disabled:opacity-60"
        >
          {sending ? 'Sending...' : 'Send the email again'}
        </button>
      </div>
    </WordHero>
  );
};

export default VerifyEmailGate;
