import { useEffect, useState } from 'react';
import { Box, useTheme } from '@mui/material';
import { bannerHeight, scrim, zoomStrength } from './bannerStyles';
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

const DRIFT_SECONDS = 22;
const imgSx = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' };

// The slow zoom runs on a layer that stays put when the tile swaps photos, so
// a swap is a plain crossfade instead of the zoom snapping back. Tiles start
// at different points of the cycle so they don't all breathe in unison.
const driftSx = (tile, strength) => {
  if (!strength) return {};
  const name = `mosaicDrift-${Math.round(strength * 100)}`;
  return {
    animation: `${name} ${DRIFT_SECONDS}s ease-in-out infinite alternate`,
    animationDelay: `${-(tile * DRIFT_SECONDS) / 2.5}s`,
    [`@keyframes ${name}`]: { from: { transform: 'scale(1)' }, to: { transform: `scale(${1 + 0.08 * strength})` } },
    '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
  };
};

const Tile = ({ area, tile, current, previous, strength }) => (
  <Box sx={{ gridArea: area, position: 'relative', overflow: 'hidden', bgcolor: '#111' }}>
    <Box sx={{ position: 'absolute', inset: 0, ...driftSx(tile, strength) }}>
      {previous && <Box component="img" src={previous.image_url} alt="" aria-hidden sx={imgSx} />}
      <Box key={current.gallery_id} component="img" src={current.image_url} alt={`From the gallery ${current.name}`} decoding="async"
        sx={{ ...imgSx, animation: 'mosaicIn 1.3s ease both', '@keyframes mosaicIn': { from: { opacity: 0 }, to: { opacity: 1 } },
          '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }} />
    </Box>
  </Box>
);

// Animated collage of gallery covers behind the banner copy.
const MosaicBanner = ({ banner, slides }) => {
  const spec = useTheme().site;
  const reduced = useReducedMotion();
  const { shown, prev } = useMosaic(slides.length, banner.interval, reduced);
  const gap = spec.radius ? 6 : 3;

  return (
    <Box component="section" aria-label="Featured work" sx={{ position: 'relative', overflow: 'hidden', ...bannerHeight(banner.height), bgcolor: 'background.default' }}>
      <Box aria-hidden sx={{
        position: 'absolute', inset: 0, display: 'grid', gap: `${gap}px`,
        gridTemplateAreas: AREAS, gridTemplateColumns: { xs: '1fr 1fr', md: '2fr 1fr 1fr 1fr' },
        gridTemplateRows: { xs: '2fr 1fr 1fr', md: '1fr 1fr' },
        '& > div': { borderRadius: spec.radius ? `${Math.min(spec.radius, 10)}px` : 0 },
      }}>
        {shown.map((slideIndex, tile) => (
          <Tile key={AREA_NAMES[tile]} area={AREA_NAMES[tile]} tile={tile} strength={zoomStrength(banner)} current={slides[slideIndex]}
            previous={prev[tile] !== null ? slides[prev[tile]] : null} />
        ))}
      </Box>
      <Box aria-hidden sx={{ position: 'absolute', inset: 0, background: scrim(banner.overlay) }} />
      <Box sx={{ position: 'relative', zIndex: 1, height: '100%', maxWidth: 1440, mx: 'auto', px: { xs: 2.5, md: 5 },
        pt: { xs: 12, md: 14 }, pb: { xs: 8, md: 10 }, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
        <BannerCopy banner={banner} />
      </Box>
    </Box>
  );
};

export default MosaicBanner;
