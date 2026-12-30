import { createElement, lazy, useState } from 'react';

/**
 * The customer's screens, each its own chunk, plus a way to fetch those chunks
 * before they are asked for.
 */
const IMPORTS = {
  Home: () => import('../pages/Home'),
  Products: () => import('../pages/Products'),
  Cart: () => import('../pages/Cart'),
  Checkout: () => import('../pages/Checkout'),
  OrderTracking: () => import('../pages/OrderTracking'),
  Login: () => import('../pages/Login'),
  Signup: () => import('../pages/Signup'),
  Account: () => import('../pages/Account'),
  AccountAddresses: () => import('../pages/AccountAddresses'),
};

/** The owner's screens. Fetched when opened, never ahead: customers have no use for them. */
const ADMIN = {
  AdminLayout: () => import('../pages/admin/AdminLayout'),
  AdminDashboard: () => import('../pages/admin/AdminDashboard'),
  AdminOrders: () => import('../pages/admin/AdminOrders'),
  AdminProducts: () => import('../pages/admin/AdminProducts'),
  AdminProductForm: () => import('../pages/admin/AdminProductForm'),
  AdminCoupons: () => import('../pages/admin/AdminCoupons'),
};

/**
 * `lazy`, except that a screen already downloaded renders at once. Plain `lazy`
 * shows its placeholder for a moment even then, and the page slide would
 * photograph that instead of the screen.
 */
const loaded = {};
const load = (name) =>
  (IMPORTS[name] ?? ADMIN[name])().then((module) => {
    loaded[name] = module.default;
    return module;
  });

const page = (name) => {
  const Later = lazy(() => load(name));
  return function Page() {
    // Decided once, so a screen in use is never swapped for its twin.
    const [Screen] = useState(() => loaded[name] ?? Later);
    return createElement(Screen);
  };
};

export const Home = page('Home');
export const Products = page('Products');
export const Cart = page('Cart');
export const Checkout = page('Checkout');
export const OrderTracking = page('OrderTracking');
export const Login = page('Login');
export const Signup = page('Signup');
export const Account = page('Account');
export const AccountAddresses = page('AccountAddresses');
export const AdminLayout = page('AdminLayout');
export const AdminDashboard = page('AdminDashboard');
export const AdminOrders = page('AdminOrders');
export const AdminProducts = page('AdminProducts');
export const AdminProductForm = page('AdminProductForm');
export const AdminCoupons = page('AdminCoupons');

const PATHS = {
  '/': 'Home',
  '/products': 'Products',
  '/cart': 'Cart',
  '/checkout': 'Checkout',
  '/track-order': 'OrderTracking',
  '/login': 'Login',
  '/signup': 'Signup',
  '/account': 'Account',
  '/account/addresses': 'AccountAddresses',
  '/admin': 'AdminDashboard',
  '/admin/orders': 'AdminOrders',
  '/admin/products': 'AdminProducts',
  '/admin/coupons': 'AdminCoupons',
};

/** Resolves once the screen at `pathname` can be drawn. */
export const loadPage = (pathname) => {
  const name =
    PATHS[pathname] ?? (pathname.startsWith('/admin/products/') ? 'AdminProductForm' : null);
  const needed = pathname.startsWith('/admin') ? ['AdminLayout', name] : [name];
  return Promise.all(needed.filter((one) => one && !loaded[one]).map(load));
};

/**
 * Fetch every customer screen once the first one has settled, so a tap opens
 * the next without waiting. Skipped for anyone who has asked to save data.
 */
export const preloadPages = () => {
  if (navigator.connection?.saveData) return undefined;

  const run = () => Object.keys(IMPORTS).forEach((name) => load(name).catch(() => {}));
  // Safari has no requestIdleCallback.
  if (!window.requestIdleCallback) {
    const timer = setTimeout(run, 5000);
    return () => clearTimeout(timer);
  }
  let idle;
  const timer = setTimeout(() => {
    idle = window.requestIdleCallback(run, { timeout: 3000 });
  }, 4000);
  return () => {
    clearTimeout(timer);
    if (idle) window.cancelIdleCallback(idle);
  };
};
