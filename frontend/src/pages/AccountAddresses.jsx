import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import AddressManager from '../components/AddressManager';
import PageHeader, { useCanGoBack } from '../components/PageHeader';
import { MOODS } from '../lib/moods';

/**
 * Delivery addresses, reached from Account.
 *
 * The design has no screen for this — its Account row just points at a chevron.
 * `AddressManager` already does the whole job (list, add, edit, delete, set
 * default) and is what Checkout uses, so this is only the header around it. One
 * component means an address edited here and an address picked at checkout can
 * never drift apart.
 */
const AccountAddresses = () => {
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();

  // AddressManager is built for checkout, where picking one matters. Here the
  // selection is only what it highlights, so it lives and dies with the screen.
  const [selected, setSelected] = useState(null);

  return (
    <div className="min-h-screen bg-surface">
      <PageHeader
        title="Addresses"
        mood={MOODS.peach}
        // A real step back, or Account's own back arrow would return here.
        onBack={() => (canGoBack ? navigate(-1) : navigate('/account', { replace: true }))}
      />

      <div className="max-w-3xl mx-auto px-4 pt-1 pb-[calc(8rem+env(safe-area-inset-bottom))] sm:pb-10">
        <AddressManager onSelectAddress={setSelected} selectedAddressId={selected?._id} />
      </div>
    </div>
  );
};

export default AccountAddresses;
