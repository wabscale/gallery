import { useRef } from 'react';
import { Link as RouterLink } from 'react-router';
import { Box, Typography } from '@mui/material';
import { EastRounded } from '@mui/icons-material';
import { useSite } from '../../SiteContext';

const DRIFT_SECONDS = 22;
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const fill = { position: 'absolute', inset: 0, width: '100%', height: '100%' };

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

// Pointer position over the tile as CSS variables (-1..1 for tilt, % for the
// light), written straight to the element so moving the mouse never re-renders.
const usePointerFollow = (enabled) => {
  const ref = useRef(null);
  const set = (mx, my, px, py) => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--mx', mx);
    el.style.setProperty('--my', my);
    el.style.setProperty('--px', `${px}%`);
    el.style.setProperty('--py', `${py}%`);
  };
  const onPointerMove = (e) => {
    if (!enabled || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    set((x * 2 - 1).toFixed(3), (y * 2 - 1).toFixed(3), (x * 100).toFixed(1), (y * 100).toFixed(1));
  };
  const onPointerLeave = () => set(0, 0, 50, 50);
  return { ref, onPointerMove, onPointerLeave };
};

const hoverSx = (lead, radius) => ({
  '@media (hover: hover) and (prefers-reduced-motion: no-preference)': {
    '&:hover, &:focus-visible': {
      zIndex: 2,
      transform: 'perspective(900px) translate3d(0, -8px, 0) scale(1.025) rotateX(calc(var(--my) * -5deg)) rotateY(calc(var(--mx) * 5deg))',
      boxShadow: '0 28px 50px -18px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(255, 255, 255, 0.12)',
    },
    '&:hover .tile-parallax': { transform: 'translate3d(calc(var(--mx) * -12px), calc(var(--my) * -12px), 0) scale(1.06)' },
    '&:hover .tile-light, &:focus-visible .tile-light': { opacity: 1 },
    '&:hover .tile-photo, &:focus-visible .tile-photo': { filter: 'brightness(1.06) saturate(1.05)' },
    '&:hover .tile-caption, &:focus-visible .tile-caption': { opacity: 1, transform: 'none' },
  },
  '&:focus-visible': { outline: '2px solid #fff', outlineOffset: -4 },
  borderRadius: radius,
  ...(lead && { '& .tile-caption': { top: { xs: 76, md: 92 }, bottom: 'auto', right: 16, left: 'auto' } }),
});

const Caption = ({ name }) => (
  <Box className="tile-caption" aria-hidden sx={{
    position: 'absolute', left: 14, bottom: 14, zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 0.75,
    px: 1.25, py: 0.6, borderRadius: 999, color: '#fff', bgcolor: 'rgba(10, 10, 14, 0.55)', backdropFilter: 'blur(8px)',
    opacity: 0, transform: 'translateY(8px)', transition: `opacity 0.35s ${EASE}, transform 0.45s ${EASE}`, pointerEvents: 'none',
  }}>
    <Typography noWrap sx={{ fontSize: '0.82rem', fontWeight: 600, maxWidth: 220 }}>{name}</Typography>
    <EastRounded sx={{ fontSize: 16 }} />
  </Box>
);

// One mosaic panel: links to its gallery; on hover it lifts and tilts toward
// the pointer, the photo shifts against the tilt, and a soft light follows.
const MosaicTile = ({ area, tile, current, previous, strength, radius, reduced }) => {
  const { link } = useSite();
  const follow = usePointerFollow(!reduced);
  return (
    <Box component={RouterLink} to={link(`/gallery/${current.slug}`)} ref={follow.ref} aria-label={`Open the gallery ${current.name}`}
      onPointerMove={follow.onPointerMove} onPointerLeave={follow.onPointerLeave}
      sx={{
        gridArea: area, position: 'relative', overflow: 'hidden', bgcolor: '#111', display: 'block',
        '--mx': 0, '--my': 0, '--px': '50%', '--py': '50%', willChange: 'transform',
        transition: `transform 0.6s ${EASE}, box-shadow 0.6s ${EASE}`, ...hoverSx(tile === 0, radius),
      }}>
      <Box className="tile-parallax" sx={{ ...fill, transition: `transform 0.7s ${EASE}` }}>
        <Box className="tile-photo" sx={{ ...fill, transition: 'filter 0.5s ease', ...driftSx(tile, strength) }}>
          {previous && <Box component="img" src={previous.image_url} alt="" sx={{ ...fill, objectFit: 'cover' }} />}
          <Box key={current.gallery_id} component="img" src={current.image_url} alt="" decoding="async"
            sx={{ ...fill, objectFit: 'cover', animation: 'mosaicIn 1.3s ease both',
              '@keyframes mosaicIn': { from: { opacity: 0 }, to: { opacity: 1 } },
              '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }} />
        </Box>
      </Box>
      <Box className="tile-light" aria-hidden sx={{
        ...fill, zIndex: 1, opacity: 0, transition: 'opacity 0.4s ease', pointerEvents: 'none', mixBlendMode: 'soft-light',
        background: 'radial-gradient(circle at var(--px) var(--py), rgba(255, 255, 255, 0.55), transparent 55%)',
      }} />
      <Caption name={current.name} />
    </Box>
  );
};

export default MosaicTile;
