import React, { useDeferredValue } from 'react';

import useCartStore from '../store/cartStore';
import { Home, Compass, ShoppingCart, Package } from './icons';
import TabBar from './TabBar';

/**
 * The shop's tabs, with the number of things in the cart on Cart. Account is not
 * one of them: its button is at the top of Home.
 */
const BottomNav = () => {
  const count = useDeferredValue(
    useCartStore((state) => state.items.reduce((sum, item) => sum + item.quantity, 0))
  );

  return (
    <TabBar
      tabs={[
        { to: '/', label: 'Home', Icon: Home, end: true },
        { to: '/products', label: 'Explore', Icon: Compass },
        { to: '/cart', label: 'Cart', Icon: ShoppingCart, count },
        { to: '/track-order', label: 'Orders', Icon: Package },
      ]}
    />
  );
};

export default BottomNav;
