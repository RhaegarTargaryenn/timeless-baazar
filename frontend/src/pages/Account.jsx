import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  LogOut,
  Phone,
  Package,
  MapPin,
  IdCard,
  Wallet,
  HelpCircle,
  Store,
  Sun,
  Moon,
  CheckCircle2,
  Download,
  ShieldCheck,
} from '../components/icons';
import toast from 'react-hot-toast';

import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { usePwaInstall } from '../lib/pwaInstall';
import SquishSwitch from '../components/reactbits/SquishSwitch';
import { BandButton, useCanGoBack } from '../components/PageHeader';
import WordHero from '../components/WordHero';
import { EASE } from '../lib/motion';
import { MOODS } from '../lib/moods';
import { cx } from '../components/ui';

/**
 * Account: a greeting, the two places people come here for, then the rest.
 *
 * Rows that lead to another screen carry a right chevron; rows whose content is
 * short enough to sit here expand in place. There is no promo-code or
 * notifications row, because the shop has neither to show.
 */

const SHOP_PHONES = ['9266667069', '9654653719'];

/** Where each browser hides its own install command, for when ours is absent. */
const INSTALL_STEPS = {
  ios: "In Safari, tap the Share button at the bottom, then choose 'Add to Home Screen'.",
  android:
    "In Chrome, open the ⋮ menu at the top right and choose 'Install app' (or 'Add to Home screen').",
  desktop:
    "In Chrome, click the install icon at the right of the address bar, or open the ⋮ menu and choose 'Install'.",
  other: "Use your browser's menu and look for 'Install app' or 'Add to Home Screen'.",
};

/** A big coloured door to another screen. */
const Door = ({ icon: Icon, label, hint, mood, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    style={{ backgroundColor: mood }}
    className="press relative h-[136px] p-4 rounded-tile overflow-hidden text-left text-[#1d2419] flex flex-col items-start justify-start"
  >
    <span className="text-[20px] leading-[24px] font-bold">{label}</span>
    <span className="text-[14px]">{hint}</span>
    <Icon className="icon-big absolute right-3 bottom-3 w-[60px] h-[60px]" />
  </button>
);

/** `control` names a switch in `end`: the whole row is then its label. */
const Row = ({ icon: Icon, mood, label, onClick, expanded, end, control, children }) => {
  const Head = control ? 'label' : 'button';
  return (
    <div>
      <Head
        {...(control
          ? { htmlFor: control }
          : {
              type: 'button',
              onClick,
              'aria-expanded': children ? Boolean(expanded) : undefined,
            })}
        className={cx('w-full h-[68px] flex items-center gap-3.5 text-left cursor-pointer', !control && 'press')}
      >
        <span
          style={{ backgroundColor: mood }}
          className="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center text-[#1d2419]"
        >
          <Icon className="w-6 h-6" />
        </span>
        <span className="flex-1 text-[17px] font-semibold text-ink">{label}</span>
        {end ??
          (children ? (
            <ChevronDown
              className={cx(
                'w-[18px] h-[18px] shrink-0 text-ink-muted transition-transform duration-200',
                expanded && 'rotate-180'
              )}
            />
          ) : (
            <ChevronRight className="w-[18px] h-[18px] shrink-0 text-ink-muted" />
          ))}
      </Head>

      {children && (
        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="overflow-hidden"
            >
              <div className="pb-4 pl-[62px] pr-2 text-[15px] leading-[22px] text-ink-muted">
                {children}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
};

const Account = () => {
  const navigate = useNavigate();
  const { user, profile, isAdmin, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { canInstall, isInstalled, promptInstall, platform } = usePwaInstall();
  const canGoBack = useCanGoBack();
  const [openRow, setOpenRow] = useState(null);

  const toggle = (id) => setOpenRow((current) => (current === id ? null : id));

  const name = profile?.name || user?.displayName || 'Your account';
  const email = user?.email ?? '';
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  const handleInstall = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') toast.success('Installing. Look on your home screen');
    if (outcome === 'unavailable') toggle('install');
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      toast.success('Signed out');
      navigate('/');
    } catch {
      toast.error('Could not sign out. Try again.');
    }
  };

  const avatar = 'w-[104px] h-[104px] rounded-full ring-[6px] ring-white';

  return (
    <WordHero
      mood={MOODS.lilac}
      word="नमस्ते"
      action={
        canGoBack && (
          <BandButton label="Go back" onClick={() => navigate(-1)} className="sm:hidden">
            <ChevronLeft className="w-5 h-5" />
          </BandButton>
        )
      }
      picture={
        user?.photoURL ? (
          <img
            src={user.photoURL}
            alt=""
            referrerPolicy="no-referrer"
            className={cx(avatar, 'object-cover')}
          />
        ) : (
          <span
            className={cx(
              avatar,
              'flex items-center justify-center bg-[#5B3FB0] text-white text-[36px] font-bold'
            )}
          >
            {initials || '?'}
          </span>
        )
      }
      title={name}
      subtitle={email}
    >
      <div className="max-w-2xl mx-auto pb-[calc(7rem+env(safe-area-inset-bottom))] sm:pb-12">
        <div className="grid grid-cols-2 gap-3">
          <Door
            icon={Package}
            label="Orders"
            hint="Track and look back"
            mood={MOODS.sky}
            onClick={() => navigate('/track-order')}
          />
          <Door
            icon={MapPin}
            label="Addresses"
            hint="Where we deliver"
            mood={MOODS.peach}
            onClick={() => navigate('/account/addresses')}
          />
        </div>

        <div className="mt-5">
          <Row
            icon={IdCard}
            mood={MOODS.lilac}
            label="My details"
            expanded={openRow === 'details'}
            onClick={() => toggle('details')}
          >
            <dl className="space-y-1.5">
              {[
                ['Name', name],
                ['Email', email || 'Not set'],
                ['Verified', user?.emailVerified ? 'Yes' : 'Not yet, we will ask at checkout'],
              ].map(([term, value]) => (
                <div key={term} className="flex gap-2">
                  <dt className="w-20 shrink-0">{term}</dt>
                  <dd className="text-ink break-all">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3">
              These come from the account you signed in with. To change them, sign in with a
              different account.
            </p>
          </Row>

          <Row
            icon={Wallet}
            mood={MOODS.mint}
            label="Payment"
            expanded={openRow === 'payment'}
            onClick={() => toggle('payment')}
          >
            <p className="text-ink">Cash on delivery</p>
            <p className="mt-1">
              The shop takes payment at the door. There is nothing to save here, and no card
              details are ever stored.
            </p>
          </Row>

          <Row
            icon={HelpCircle}
            mood={MOODS.sun}
            label="Help"
            expanded={openRow === 'help'}
            onClick={() => toggle('help')}
          >
            <p>Call the shop and someone will pick up during opening hours.</p>
            <div className="flex flex-wrap gap-2 mt-3">
              {SHOP_PHONES.map((number) => (
                <a
                  key={number}
                  href={`tel:${number}`}
                  className="press inline-flex items-center gap-2 h-11 px-4 rounded-full bg-surface-sunken text-ink text-[15px] font-semibold tabular"
                >
                  <Phone className="w-[18px] h-[18px]" />
                  {number}
                </a>
              ))}
            </div>
          </Row>

          <Row
            icon={Store}
            mood={MOODS.pink}
            label="About the shop"
            expanded={openRow === 'about'}
            onClick={() => toggle('about')}
          >
            <p>
              Timeless Baazar is a real grocery shop delivering daal, rice, flour, spices and
              everyday staples across Delhi NCR.
            </p>
            <p className="mt-2">
              Prices are set by the shop and can change. The total you are charged is always
              worked out fresh when the order is placed.
            </p>
            <p className="mt-2 text-[13px]">
              Icons:{' '}
              <a
                href="https://www.figma.com/community/file/1166831539721848736"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                Solar by 480 Design
              </a>
              ,{' '}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                CC BY 4.0
              </a>
            </p>
          </Row>

          <Row
            icon={isDark ? Moon : Sun}
            label="Dark mode"
            mood={isDark ? MOODS.lilac : MOODS.sky}
            control="dark-mode"
            end={
              <SquishSwitch
                id="dark-mode"
                checked={isDark}
                onChange={() => toggleTheme(document.getElementById('dark-mode'))}
                width={56}
                height={34}
                radius={17}
                trackColor="rgb(var(--line))"
                trackOnColor="rgb(var(--brand-600))"
                thumbColor="#ffffff"
                thumbOnColor="#ffffff"
                ariaLabel="Dark mode"
              />
            }
          />

          {/*
            The permanent way in: iOS never offers a native prompt, so without
            one this row opens onto where the browser keeps its own command.
          */}
          <Row
            icon={isInstalled ? CheckCircle2 : Download}
            mood={MOODS.peach}
            label={isInstalled ? 'App installed' : 'Install the app'}
            expanded={openRow === 'install'}
            onClick={canInstall ? handleInstall : () => toggle('install')}
          >
            {canInstall ? null : isInstalled ? (
              <p>You are already using the installed app.</p>
            ) : (
              <>
                <p className="text-ink">{INSTALL_STEPS[platform]}</p>
                <p className="mt-2">
                  It keeps the shop one tap away and opens without the browser bar.
                </p>
              </>
            )}
          </Row>

          {isAdmin && (
            <Row
              icon={ShieldCheck}
              mood={MOODS.mint}
              label="Admin panel"
              onClick={() => navigate('/admin')}
            />
          )}
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="press mt-6 w-full h-14 rounded-full bg-surface-sunken text-ink text-[17px] font-semibold flex items-center justify-center gap-2.5"
        >
          <LogOut className="w-5 h-5" />
          Log out
        </button>
      </div>
    </WordHero>
  );
};

export default Account;
