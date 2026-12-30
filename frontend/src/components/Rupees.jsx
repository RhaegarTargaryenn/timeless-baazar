import React from 'react';

import Counter from './reactbits/Counter';

/** An amount in paise whose digits roll when it changes. */
const Rupees = ({ paise }) => (
  <Counter
    value={paise / 100}
    decimals={paise % 100 === 0 ? 0 : 2}
    locale="en-IN"
    prefix="₹"
    fontSize="1em"
    duration={0.5}
    bounce={0.1}
    stagger={0.025}
    intro={false}
  />
);

export default Rupees;
