// Shared measurements and overlays for banner styles.
export const HEIGHTS = {
  full: { height: '100svh', minHeight: { xs: 520, md: 620 } },
  large: { height: '78svh', minHeight: { xs: 480, md: 560 } },
  medium: { height: '56svh', minHeight: { xs: 400, md: 440 } },
};

export const bannerHeight = (height) => HEIGHTS[height] || HEIGHTS.large;

// Darkening scrim: heavier at the bottom (copy) and top (header).
export const scrim = (overlay) => {
  const o = Math.max(0, Math.min(90, overlay)) / 100;
  return `linear-gradient(180deg, rgba(0,0,0,${(o * 0.7).toFixed(2)}) 0%, rgba(0,0,0,${(o * 0.35).toFixed(2)}) 38%, rgba(0,0,0,${(o * 0.55).toFixed(2)}) 62%, rgba(0,0,0,${Math.min(0.92, o * 1.25).toFixed(2)}) 100%)`;
};

// Banner zoom setting -> fraction of the full Ken Burns / drift movement.
export const ZOOM_STRENGTH = { off: 0, subtle: 0.4, standard: 1 };
export const zoomStrength = (banner) => ZOOM_STRENGTH[banner.zoom] ?? 1;

export const scrollToWork = (scrollToAnchor) => scrollToAnchor('galleries') || scrollToAnchor('featured');
