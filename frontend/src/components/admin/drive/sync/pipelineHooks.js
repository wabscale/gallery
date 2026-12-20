import { useEffect, useRef, useState } from 'react';
import { serverTime } from '../../common/format';

const COUNT_MS = 700;

export const prefersReducedMotion = () => typeof window !== 'undefined'
  && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Current time, re-rendering every second while `live`.
export const useNow = (live) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live]);
  return now;
};

export const useElapsed = (run, live) => {
  const now = useNow(live);
  const start = run?.started_at || run?.created_at;
  if (!start) return 0;
  const end = !live && run.finished_at ? serverTime(run.finished_at) : now;
  return end - serverTime(start);
};

// Eases from the previously shown number to `value` (instantly with reduced motion).
export const useCountUp = (value) => {
  const [shown, setShown] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    const show = (n) => { current.current = n; setShown(n); };
    if (prefersReducedMotion() || current.current === value) {
      show(value);
      return undefined;
    }
    const start = performance.now();
    const origin = current.current;
    let frame;
    const step = (t) => {
      const k = Math.min(1, (t - start) / COUNT_MS);
      show(Math.round(origin + (value - origin) * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
};
