import React, { createContext, useContext, useState, useLayoutEffect, useCallback, useMemo } from 'react';
import { flushSync } from 'react-dom';

import { spreadTheme } from '../lib/themeSpread';

const ThemeContext = createContext();

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};

export const ThemeProvider = ({ children }) => {
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('theme');
    return saved === 'dark';
  });

  // Before paint, so the browser's snapshot of the new theme has it.
  useLayoutEffect(() => {
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  /** `from` is the element tapped: the new theme spreads out from it. */
  const toggleTheme = useCallback((from) => {
    spreadTheme(from, () => flushSync(() => setIsDark((d) => !d)));
  }, []);

  const value = useMemo(() => ({ isDark, toggleTheme }), [isDark, toggleTheme]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};
