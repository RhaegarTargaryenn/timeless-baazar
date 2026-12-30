import { lazy } from 'react';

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

export const Home = lazy(IMPORTS.Home);
export const Products = lazy(IMPORTS.Products);
export const Cart = lazy(IMPORTS.Cart);
export const Checkout = lazy(IMPORTS.Checkout);
export const OrderTracking = lazy(IMPORTS.OrderTracking);
export const Login = lazy(IMPORTS.Login);
export const Signup = lazy(IMPORTS.Signup);
export const Account = lazy(IMPORTS.Account);
export const AccountAddresses = lazy(IMPORTS.AccountAddresses);

/**
 * Fetch every customer screen once the first one has settled, so a tap opens
 * the next without waiting. Skipped for anyone who has asked to save data.
 */
export const preloadPages = () => {
  if (navigator.connection?.saveData) return undefined;

  const run = () => Object.values(IMPORTS).forEach((load) => load().catch(() => {}));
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
