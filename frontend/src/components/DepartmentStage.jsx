import React, { memo, useEffect, useState } from 'react';
import { motion, useTransform } from 'framer-motion';

import { describeCategory } from '../lib/categories';
import { formatRupees } from '../lib/api';
import { Bowl } from './ProductPhoto';

/** Lowest 1 kg price in a department, or null when nothing is sold by the kilo. */
const fromPrice = (products) => {
  const prices = products.flatMap((product) =>
    (product.variants ?? []).filter((v) => /^1\s*kg$/i.test(v.label)).map((v) => v.price)
  );
  return prices.length ? Math.min(...prices) : null;
};

/**
 * One department on the stage. `d` is its signed distance from the centre, so
 * everything here is a function of where the finger is, not a timed animation.
 */
const Slide = memo(({ index, position, shelf, close }) => {
  const { short, hero } = describeCategory(shelf.category);
  const price = fromPrice(shelf.products);
  // Fetched when it is about to be needed, then kept.
  const [sharp, setSharp] = useState(close);
  useEffect(() => {
    if (close) setSharp(true);
  }, [close]);

  const d = useTransform(position, (value) => index - value);
  const bowl = useTransform(d, (v) => {
    const far = Math.min(Math.abs(v), 1.6);
    return `translate3d(${v * 74}%, ${far * 13}%, 0) rotate(${v * 16}deg) scale(${1 - far * 0.42})`;
  });
  const word = useTransform(d, (v) => `translate3d(${v * 46}%, 0, 0)`);
  const fade = useTransform(d, (v) => Math.max(0, 1 - Math.abs(v) * 1.8));
  const near = useTransform(d, (v) => (Math.abs(v) > 1.6 ? 'hidden' : 'visible'));

  return (
    <motion.div style={{ visibility: near }} className="absolute inset-0 pointer-events-none">
      <motion.p
        lang="hi"
        aria-hidden="true"
        style={{ transform: word, opacity: fade }}
        className="absolute inset-x-0 top-0 text-center whitespace-nowrap font-words font-extrabold text-white leading-[1.25] text-[132px] sm:text-[210px]"
      >
        {shelf.category.nameHindi?.split(' ')[0] || short}
      </motion.p>
      <motion.div
        style={{ transform: bowl }}
        className="absolute left-1/2 -ml-[138px] top-[62px] w-[276px] sm:-ml-[210px] sm:top-[70px] sm:w-[420px]"
      >
        <span className="bowl-shadow" />
        {/* The chip's small picture stands in until the sharp one is here. */}
        <span className="relative block aspect-square">
          {!(sharp && index === 0) && <Bowl src={hero} className="absolute inset-0 w-full h-full" />}
          {sharp && (
            <Bowl
              src={hero}
              large
              // Lower case: React 18 does not know the camel-case name.
              fetchpriority={index === 0 ? 'high' : 'auto'}
              className="absolute inset-0 w-full h-full"
            />
          )}
        </span>
      </motion.div>
      <motion.div style={{ opacity: fade }} className="absolute inset-x-0 bottom-0 text-center text-[#1d2419]">
        <p className="text-[26px] leading-[30px] sm:text-[34px] sm:leading-[40px] font-bold">
          {shelf.category.name}
        </p>
        <p className="mt-0.5 text-[15px]">
          {shelf.products.length} kinds
          {price != null && `, from ${formatRupees(price)} a kilo`}
        </p>
      </motion.div>
    </motion.div>
  );
});
Slide.displayName = 'Slide';

const DepartmentStage = ({ shelves, active, position, ...gesture }) => {
  // The neighbours wait until the first screen is finished.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), 2500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <motion.div
      {...gesture}
      className="relative h-[372px] sm:h-[540px] overflow-hidden cursor-grab active:cursor-grabbing select-none"
      style={{ touchAction: 'pan-y' }}
    >
      {shelves.map((shelf, index) => (
        <Slide
          key={shelf.category._id}
          index={index}
          position={position}
          shelf={shelf}
          close={index === active || (settled && Math.abs(index - active) === 1)}
        />
      ))}
    </motion.div>
  );
};

export default DepartmentStage;
