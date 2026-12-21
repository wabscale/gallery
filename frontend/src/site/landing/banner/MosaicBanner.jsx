import { useEffect, useState } from 'react';
import { Box, useTheme } from '@mui/material';
import { bannerHeight, scrim, zoomStrength } from './bannerStyles';
import MosaicTile from './MosaicTile';
import { BannerCopy } from './BannerParts';
import { useReducedMotion } from '../../layout/useScrolled';

const TILES = 5;
// Bento layout: one large tile and four small ones (desktop), stacked pairs on phones.
const AREAS = {
  xs: '"a a" "b c" "d e"',
  md: '"a a b c" "a a d e"',
};
const AREA_NAMES = ['a', 'b', 'c', 'd', 'e'];

// Each tick swaps one tile (round robin) to a photo not currently on screen.
const useMosaic = (count, intervalSeconds, reduced) => {
  // Every grid area gets a photo; with fewer covers than tiles they repeat.
  const tiles = TILES;
  const [state, setState] = useState(() => ({
    shown: Array.from({ length: tiles }, (_, i) => i % count),
    prev: Array(tiles).fill(null),
    tick: 0,
  }));

  useEffect(() => {
    if (reduced || count <= tiles) return undefined;
    const timer = setInterval(() => setState((s) => {
      const tile = s.tick % tiles;
      const used = new Set(s.shown);
      let candidate = (Math.max(...s.shown) + 1) % count;
      while (used.has(candidate)) candidate = (candidate + 1) % count;
      const shown = [...s.shown];
      const prev = [...s.prev];
      prev[tile] = shown[tile];
      shown[tile] = candidate;
      return { shown, prev, tick: s.tick + 1 };
    }), (intervalSeconds * 1000) / 2);
    return () => clearInterval(timer);
  }, [count, tiles, intervalSeconds, reduced]);

  return state;
};

// Animated collage of gallery covers behind the banner copy. Each panel opens
// its gallery; the hovered one rises above the darkening scrim like a spotlight.
const MosaicBanner = ({ banner, slides }) => {
  const spec = useTheme().site;
  const reduced = useReducedMotion();
  const { shown, prev } = useMosaic(slides.length, banner.interval, reduced);
  const gap = spec.radius ? 6 : 3;
  const radius = spec.radius ? `${Math.min(spec.radius, 10)}px` : 0;

  return (
    <Box component="section" aria-label="Featured work" sx={{ position: 'relative', overflow: 'hidden', ...bannerHeight(banner.height), bgcolor: 'background.default' }}>
      <Box sx={{
        position: 'absolute', inset: 0, display: 'grid', gap: `${gap}px`,
        gridTemplateAreas: AREAS, gridTemplateColumns: { xs: '1fr 1fr', md: '2fr 1fr 1fr 1fr' },
        gridTemplateRows: { xs: '2fr 1fr 1fr', md: '1fr 1fr' },
      }}>
        {shown.map((slideIndex, tile) => (
          <MosaicTile key={AREA_NAMES[tile]} area={AREA_NAMES[tile]} tile={tile} strength={zoomStrength(banner)} current={slides[slideIndex]}
            previous={prev[tile] !== null ? slides[prev[tile]] : null} radius={radius} reduced={reduced} />
        ))}
      </Box>
      <Box aria-hidden sx={{ position: 'absolute', inset: 0, background: scrim(banner.overlay), pointerEvents: 'none' }} />
      {/* Clicks pass through the copy to the panel behind it, except on its own links and buttons. */}
      <Box sx={{ position: 'relative', zIndex: 3, pointerEvents: 'none', '& a, & button': { pointerEvents: 'auto' }, height: '100%', maxWidth: 1440, mx: 'auto', px: { xs: 2.5, md: 5 },
        pt: { xs: 12, md: 14 }, pb: { xs: 8, md: 10 }, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
        <BannerCopy banner={banner} />
      </Box>
    </Box>
  );
};

export default MosaicBanner;
