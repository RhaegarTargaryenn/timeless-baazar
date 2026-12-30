import React from 'react';

import { Search, X } from './icons';

/** The storefront's search box, shared by Home's green band and Explore. */
const SearchField = ({ value, onChange }) => (
  <div className="relative">
    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-muted pointer-events-none" />
    <input
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder="Search dal, chawal, atta"
      aria-label="Search products"
      className="w-full h-12 pl-11 pr-11 rounded-full bg-surface-raised border border-line text-[16px] text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand-400 [&::-webkit-search-cancel-button]:hidden"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Clear search"
        className="press absolute right-0.5 top-0.5 w-11 h-11 flex items-center justify-center text-ink-muted"
      >
        <X className="w-4 h-4" />
      </button>
    )}
  </div>
);

export default SearchField;
