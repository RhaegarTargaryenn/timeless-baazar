import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import Header from './components/Header';
import PWAInstallPrompt from './components/PWAInstallPrompt';
import BottomNav from './components/BottomNav';
import CartBar from './components/CartBar';
import { cx, PageSkeleton } from './components/ui';
import { IconContext } from './components/icons';
import { fetchCatalogue } from './lib/catalogue';
import { warmUpApi } from './lib/api';
import {
  Account,
  AccountAddresses,
  Cart,
  Checkout,
  Home,
  Login,
  OrderTracking,
  preloadPages,
  Products,
  Signup,
} from './lib/pages';
import './App.css';

// The admin panel ships as its own chunk: customers never download it, and it
// lives in this app rather than a separate one so the API client, auth and
// design tokens stay in one place.
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders'));
const AdminProducts = lazy(() => import('./pages/admin/AdminProducts'));
const AdminProductForm = lazy(() => import('./pages/admin/AdminProductForm'));
const AdminCoupons = lazy(() => import('./pages/admin/AdminCoupons'));

// Ask for the shop while its screen is still downloading, not after.
if (['/', '/products'].includes(window.location.pathname)) fetchCatalogue().catch(() => {});

/**
 * Shown while a lazily-loaded route chunk is in flight. On a good connection
 * this is a couple of frames; on 3G outside the shop it is a few seconds, and
 * that is the case it is drawn for.
 */
const PageLoader = () => <PageSkeleton />;

/**
 * Storefront chrome: the customer header and the install prompt.
 *
 * The admin panel deliberately renders outside this. It has its own header, and
 * stacking the customer one on top wastes the vertical space the client needs
 * on a phone.
 */
/**
 * These screens paint their own header, so the shared one would stack a second
 * bar on top of it -- on a phone. From `sm` up BottomNav is gone, so the shared
 * header is the only navigation there and has to render on every screen; these
 * paths just hide it below `sm`.
 */
const OWN_HEADER = [
  '/',
  '/products',
  '/cart',
  '/checkout',
  '/track-order',
  '/account',
  '/account/addresses',
  '/login',
  '/signup',
];

/**
 * Where the nav does not belong.
 *
 * Checkout is a focused flow -- offering a way to wander off mid-payment is
 * wrong on its own, and on the order-accepted screen the bar would sit right
 * on top of the "Back to home" button.
 *
 * Login and Signup are the other case. Three of the five tabs there lead
 * somewhere that immediately bounces back to the very screen you are standing
 * on, because they are behind `ProtectedRoute` -- a bar of buttons that return
 * you to where you already are is worse than no bar.
 *
 * Everywhere else keeps it, including the sub-pages: Delivery Address is
 * reached from Account and Orders' detail view is not a route of its own, so
 * in both places the tabs are still the way out.
 */
const NO_NAV = ['/checkout', '/login', '/signup'];

/** Where shopping happens, so where the running total and install nudge belong. */
const SHELVES = ['/', '/products'];

const StorefrontShell = ({ children }) => {
  const { pathname } = useLocation();
  const ownHeader = OWN_HEADER.includes(pathname);
  const showNav = !NO_NAV.includes(pathname);

  return (
    <div className="flex flex-col min-h-screen">
      <Header className={ownHeader ? 'hidden sm:block' : undefined} />
      {/* Every screen paints its colour edge to edge and caps its own column. */}
      <main
        className={cx(
          'flex-grow w-full',
          !ownHeader && 'pb-28 sm:pb-0'
        )}
      >
        {children}
      </main>
      {SHELVES.includes(pathname) && (
        <>
          <CartBar />
          <PWAInstallPrompt />
        </>
      )}
      {showNav && <BottomNav />}
    </div>
  );
};

const StorefrontRoutes = () => (
  <StorefrontShell>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/products" element={<Products />} />
      <Route path="/cart" element={<Cart />} />
      <Route
        path="/checkout"
        element={
          <ProtectedRoute>
            <Checkout />
          </ProtectedRoute>
        }
      />
      <Route
        path="/track-order"
        element={
          <ProtectedRoute>
            <OrderTracking />
          </ProtectedRoute>
        }
      />
      <Route
        path="/account"
        element={
          <ProtectedRoute>
            <Account />
          </ProtectedRoute>
        }
      />
      <Route
        path="/account/addresses"
        element={
          <ProtectedRoute>
            <AccountAddresses />
          </ProtectedRoute>
        }
      />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
    </Routes>
  </StorefrontShell>
);

/**
 * The app-wide icon defaults.
 *
 * `bold` because Phosphor's `regular` is roughly a 1.5px stroke where lucide
 * was a flat 2px, so defaulting to regular would have made every screen
 * abruptly lighter than the design it was matched against. Individual icons
 * pass `weight="regular"` where they are large enough to carry it, or
 * `weight="fill"` where they are active or selected.
 *
 * `size="1em"` makes an icon inherit the font size of whatever contains it, so
 * the Tailwind `w-*` / `h-*` classes already on every call site stay in charge
 * of dimensions and nothing had to be resized during the migration.
 *
 * Defined outside the component: a fresh object on every render would
 * invalidate the context for every icon in the tree on every render.
 */
const ICON_DEFAULTS = { weight: 'bold', size: '1em' };

function App() {
  // Start Render's container booting the moment the app loads, rather than
  // when the customer first asks it for something. See warmUpApi.
  useEffect(warmUpApi, []);
  useEffect(preloadPages, []);

  return (
    <IconContext.Provider value={ICON_DEFAULTS}>
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <div className="min-h-screen bg-surface-sunken transition-colors">
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {/* Admin: its own chrome */}
                <Route
                  path="/admin"
                  element={
                    <AdminRoute>
                      <AdminLayout />
                    </AdminRoute>
                  }
                >
                  {/* The dashboard is the landing screen. Orders held this
                      slot while it was the only screen with customers waiting
                      on it; the dashboard leads with that same number and
                      links straight through to them. */}
                  <Route index element={<AdminDashboard />} />
                  <Route path="orders" element={<AdminOrders />} />
                  <Route path="products" element={<AdminProducts />} />
                  <Route path="products/:id" element={<AdminProductForm />} />
                  <Route path="coupons" element={<AdminCoupons />} />
                </Route>

                {/* Everything else */}
                <Route path="*" element={<StorefrontRoutes />} />
              </Routes>
            </Suspense>

            {/*
              Sits above the bottom nav on phones. The old toast was hardcoded
              blue on a green app.
            */}
            <Toaster
              position="bottom-center"
              containerStyle={{ bottom: 'calc(9.25rem + env(safe-area-inset-bottom))' }}
              toastOptions={{
                duration: 2200,
                style: {
                  background: 'rgb(17 24 32)',
                  color: '#fff',
                  fontSize: '14px',
                  fontWeight: 500,
                  borderRadius: '14px',
                  padding: '10px 14px',
                  maxWidth: '88vw',
                },
              }}
            />
          </div>
        </Router>
      </AuthProvider>
    </ThemeProvider>
    </IconContext.Provider>
  );
}

export default App;
