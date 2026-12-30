import { useEffect } from 'react';

/** Paint the phone's status bar to match the band under it, and put it back. */
export const useThemeColor = (colour) => {
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta || !colour) return undefined;
    const before = meta.content;
    meta.content = colour;
    return () => {
      meta.content = before;
    };
  }, [colour]);
};
