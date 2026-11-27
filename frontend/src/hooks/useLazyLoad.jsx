import { useState, useEffect } from 'react';

// True once the element has come within `rootMargin` of the viewport.
export const useLazyLoad = (ref, rootMargin = '300px') => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (isVisible || !ref.current) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold: 0.01 }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, rootMargin, isVisible]);

  return isVisible;
};
