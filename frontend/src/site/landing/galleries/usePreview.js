import { useCallback, useEffect, useRef, useState } from 'react';
import { galleriesAPI } from '../../../services/api';
import { useIsTouch } from '../../../hooks/useIsMobile';

export const thumbUrl = (galleryId, imageId, size = 'medium') => `/images/thumbnails/${galleryId}/${imageId}?size=${size}`;

export const coverUrl = (gallery, size = 'medium') => (
  gallery.cover_image_id ? thumbUrl(gallery.id, gallery.cover_image_id, size) : null
);

// One request per gallery per page view, shared by every card that needs it.
// Previews are decorative, so a failed request simply means no animation.
const cache = new Map();
export const loadPreview = (slug) => {
  if (!cache.has(slug)) {
    cache.set(slug, galleriesAPI.preview(slug).then((r) => r.data.images).catch(() => []));
  }
  return cache.get(slug);
};

const INTERVALS = { crossfade: 2000, flip: 400, glitch: 1500 };

const useInView = (ref, threshold) => {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!ref.current) return undefined;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, threshold]);
  return inView;
};

const useCycle = (active, count, animation) => {
  const [index, setIndex] = useState(0);
  const [glitch, setGlitch] = useState(false);
  useEffect(() => {
    if (!active || count < 2) {
      setIndex(0);
      setGlitch(false);
      return undefined;
    }
    const timer = setInterval(() => {
      if (animation === 'glitch') {
        setGlitch(true);
        setTimeout(() => setGlitch(false), 200);
      }
      setIndex((i) => (i + 1) % count);
    }, INTERVALS[animation] || INTERVALS.crossfade);
    return () => clearInterval(timer);
  }, [active, count, animation]);
  return { index, glitch };
};

// Hover preview for a gallery card: on pointer devices it plays while
// hovered, on touch screens while the card is mostly in view. Galleries
// without a cover also load their preview to show a first photo.
export const useCardPreview = (gallery) => {
  const ref = useRef(null);
  const isTouch = useIsTouch();
  const [hovered, setHovered] = useState(false);
  const [images, setImages] = useState(null);
  const nearView = useInView(ref, 0.01);
  const mostlyInView = useInView(ref, 0.75);
  const active = isTouch ? mostlyInView : hovered;
  const wanted = active || (!gallery.cover_image_id && nearView);

  useEffect(() => {
    if (!wanted || images) return;
    loadPreview(gallery.slug).then(setImages);
  }, [wanted, images, gallery.slug]);

  const animation = gallery.hover_animation || 'crossfade';
  const { index, glitch } = useCycle(active && !!images, images?.length || 0, animation);
  const onEnter = useCallback(() => setHovered(true), []);
  const onLeave = useCallback(() => setHovered(false), []);
  const handlers = isTouch ? {} : { onMouseEnter: onEnter, onMouseLeave: onLeave, onFocus: onEnter, onBlur: onLeave };

  return { ref, images, index, glitch, active, animation, handlers };
};
