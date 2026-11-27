import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../../layout/useScrolled';

const SWIPE = 50;

const usePageVisible = () => {
  const [visible, setVisible] = useState(!document.hidden);
  useEffect(() => {
    const onChange = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return visible;
};

// Auto-advancing index over `count` slides. Pauses while hovered, focused,
// hidden, or when the visitor prefers reduced motion (until they press play).
export const useSlideshow = (count, intervalSeconds) => {
  const reduced = useReducedMotion();
  const pageVisible = usePageVisible();
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [userPlaying, setUserPlaying] = useState(null);
  const [visited, setVisited] = useState(() => new Set([0]));
  const touchX = useRef(null);
  const playing = userPlaying ?? !reduced;
  const paused = !playing || hovered || !pageVisible || count < 2;

  const goTo = useCallback((i) => setIndex(((i % count) + count) % count), [count]);
  const next = useCallback(() => setIndex((i) => (i + 1) % count), [count]);
  const prev = useCallback(() => setIndex((i) => (i - 1 + count) % count), [count]);

  useEffect(() => {
    if (paused) return undefined;
    const timer = setTimeout(next, intervalSeconds * 1000);
    return () => clearTimeout(timer);
  }, [index, paused, intervalSeconds, next]);

  useEffect(() => {
    setVisited((prevSet) => (prevSet.has(index) ? prevSet : new Set(prevSet).add(index)));
  }, [index]);

  const bind = {
    onMouseEnter: () => setHovered(true),
    onMouseLeave: () => setHovered(false),
    onTouchStart: (e) => { touchX.current = e.touches[0].clientX; },
    onTouchEnd: (e) => {
      if (touchX.current === null) return;
      const dx = e.changedTouches[0].clientX - touchX.current;
      touchX.current = null;
      if (Math.abs(dx) > SWIPE) (dx < 0 ? next : prev)();
    },
  };

  return {
    index, next, prev, goTo, paused, playing, visited, bind, reduced,
    nextIndex: count ? (index + 1) % count : 0,
    togglePlay: () => setUserPlaying(!playing),
  };
};

// Warm the browser cache for the upcoming slide.
export const usePreload = (url) => {
  useEffect(() => {
    if (!url) return;
    const img = new Image();
    img.src = url;
  }, [url]);
};
