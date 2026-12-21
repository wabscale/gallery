import { useRef } from 'react';
import { Box } from '@mui/material';

// Each move: [scale, x%, y%] at the start and end, at full strength.
const KEN_BURNS = [
  { from: [1.02, 0, 0], to: [1.14, -2, -1.5], origin: '30% 40%' },
  { from: [1.14, 1.5, 1], to: [1.03, 0, 0], origin: '70% 60%' },
  { from: [1.04, 1, -1], to: [1.15, -1, 1.5], origin: '50% 30%' },
];

// `strength` (0-1) scales the zoom and pan, so "subtle" is the same move, gentler.
const frame = ([scale, x, y], strength) => `scale(${1 + (scale - 1) * strength}) translate(${x * strength}%, ${y * strength}%)`;

const kenBurnsSx = (i, seconds, strength) => {
  const k = KEN_BURNS[i % KEN_BURNS.length];
  const name = `kb-${i % KEN_BURNS.length}-${Math.round(strength * 100)}`;
  return {
    transformOrigin: k.origin,
    animation: `${name} ${seconds}s ease-out forwards`,
    [`@keyframes ${name}`]: { from: { transform: frame(k.from, strength) }, to: { transform: frame(k.to, strength) } },
  };
};

// Crossfading stack of slide images. Only slides already shown (plus the
// next one) are mounted, so later slides load lazily as the show advances.
// Each activation gets a fresh key so the Ken Burns move restarts, while a
// slide fading out keeps its final frame instead of snapping back.
const useActivationKeys = (index) => {
  const keys = useRef({ active: null });
  if (keys.current.active !== index) {
    keys.current[index] = (keys.current[index] || 0) + 1;
    keys.current.active = index;
  }
  return keys.current;
};

// kenBurns: 0 (still) to 1 (full movement).
const SlideStack = ({ slides, index, nextIndex, visited, kenBurns = 0, interval, reduced }) => {
  const keys = useActivationKeys(index);
  return (
  <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden', bgcolor: '#000' }}>
    {slides.map((slide, i) => {
      if (!visited.has(i) && i !== nextIndex) return null;
      const active = i === index;
      return (
        <Box key={slide.gallery_id} aria-hidden={!active} sx={{ position: 'absolute', inset: 0, opacity: active ? 1 : 0, transition: reduced ? 'none' : 'opacity 1.4s ease' }}>
          <Box
            key={`${i}-${keys[i] || 0}`}
            component="img"
            src={slide.image_url}
            alt={active ? `From the gallery ${slide.name}` : ''}
            decoding="async"
            sx={{
              width: '100%', height: '100%', objectFit: 'cover', display: 'block',
              ...(kenBurns > 0 && !reduced ? kenBurnsSx(i, interval + 2, kenBurns) : {}),
            }}
          />
        </Box>
      );
    })}
  </Box>
  );
};

export default SlideStack;
