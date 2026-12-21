import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

const STORE_KEY = 'scroll-positions';
const MAX_SAVED = 50;
const RESTORE_WINDOW_MS = 1500;

const readSaved = () => {
  try {
    return JSON.parse(sessionStorage.getItem(STORE_KEY)) || {};
  } catch {
    return {};
  }
};

const save = (key, y) => {
  const saved = readSaved();
  delete saved[key];
  saved[key] = y;
  const keys = Object.keys(saved);
  keys.slice(0, Math.max(0, keys.length - MAX_SAVED)).forEach((k) => delete saved[k]);
  sessionStorage.setItem(STORE_KEY, JSON.stringify(saved));
};

// Back/forward: return to where the visitor was. Pages load their content
// after the route changes, so keep trying briefly until the page is tall
// enough, and stop as soon as the visitor scrolls themselves.
const restore = (y) => {
  const started = performance.now();
  let frame;
  let cancelled = false;
  const stop = () => { cancelled = true; };
  window.addEventListener('wheel', stop, { once: true, passive: true });
  window.addEventListener('touchstart', stop, { once: true, passive: true });
  const attempt = () => {
    if (cancelled) return;
    window.scrollTo(0, y);
    const reached = Math.abs(window.scrollY - y) < 2;
    if (!reached && performance.now() - started < RESTORE_WINDOW_MS) frame = requestAnimationFrame(attempt);
  };
  attempt();
  return () => {
    stop();
    cancelAnimationFrame(frame);
    window.removeEventListener('wheel', stop);
    window.removeEventListener('touchstart', stop);
  };
};

// Scroll position across route changes for the whole app (public site and
// admin): a new page starts at the top, back/forward returns to the previous
// position, and links to a #section are left to the page that owns it.
// Query-only changes (e.g. admin tabs in ?tab=) keep the position.
const ScrollManager = () => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const lastPath = useRef(location.pathname);

  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
  }, []);

  // Remember this entry's position as the visitor scrolls. The last value is
  // kept in memory: by the time this cleanup runs, the new page has already
  // reset the window scroll, so window.scrollY no longer belongs to this entry.
  useEffect(() => {
    const key = location.key;
    let lastY = window.scrollY;
    let timer;
    const onScroll = () => {
      lastY = window.scrollY;
      clearTimeout(timer);
      timer = setTimeout(() => save(key, lastY), 150);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      save(key, lastY);
    };
  }, [location.key]);

  useLayoutEffect(() => {
    const pathChanged = lastPath.current !== location.pathname;
    lastPath.current = location.pathname;
    if (navigationType === 'POP') {
      const y = readSaved()[location.key];
      return y ? restore(y) : undefined;
    }
    if (pathChanged && !location.hash) window.scrollTo(0, 0);
    return undefined;
  }, [location.key, location.pathname, location.hash, navigationType]);

  return null;
};

export default ScrollManager;
