import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { scrollToAnchor } from '../layout/sections';

// Arriving from another page via /#section (e.g. the menu on a gallery page):
// jump to that section once the galleries have loaded, since they decide
// where every section below the banner ends up.
export const useHashScroll = (ready) => {
  const { hash } = useLocation();
  useEffect(() => {
    const anchor = hash.replace(/^#/, '');
    if (!ready || !anchor) return undefined;
    const frame = requestAnimationFrame(() => scrollToAnchor(anchor, false));
    return () => cancelAnimationFrame(frame);
  }, [hash, ready]);
};
