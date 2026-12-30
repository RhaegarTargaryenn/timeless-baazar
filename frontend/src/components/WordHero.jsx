import React from 'react';

import { useThemeColor } from '../lib/useThemeColor';
import { cx } from './ui';

/**
 * Home's signature on the quieter screens: one Hindi word, huge and white on a
 * colour, with something real standing in front of it, then a white sheet.
 */
const WordHero = ({ mood, word, wordClassName, action, picture, title, subtitle, children }) => {
  useThemeColor(mood);

  return (
    <div className="min-h-screen bg-surface">
      <header
        style={{ backgroundColor: mood }}
        className="relative overflow-hidden pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-14 text-center text-[#1d2419]"
      >
        <div className="relative z-10 max-w-3xl mx-auto h-11 px-4 flex">{action}</div>
        <div className="relative -mt-3">
          <p
            lang="hi"
            aria-hidden="true"
            className={cx(
              'whitespace-nowrap font-words font-extrabold text-white leading-[1.3]',
              wordClassName ?? 'text-[clamp(84px,27vw,170px)]'
            )}
          >
            {word}
          </p>
          <div className="relative -mt-14 sm:-mt-20 flex justify-center">{picture}</div>
        </div>
        <h1 className="mt-2 px-6 truncate text-[27px] leading-[32px] font-bold !text-[#1d2419]">
          {title}
        </h1>
        {subtitle && <p className="px-6 truncate text-[15px]">{subtitle}</p>}
      </header>
      <div className="relative -mt-8 rounded-t-[32px] bg-surface px-4 pt-6">{children}</div>
    </div>
  );
};

export default WordHero;
