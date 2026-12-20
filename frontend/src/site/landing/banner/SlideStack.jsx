import { useRef } from 'react';
import { Box } from '@mui/material';

const KEN_BURNS = [
  { from: 'scale(1.02) translate(0, 0)', to: 'scale(1.14) translate(-2%, -1.5%)', origin: '30% 40%' },
  { from: 'scale(1.14) translate(1.5%, 1%)', to: 'scale(1.03) translate(0, 0)', origin: '70% 60%' },
  { from: 'scale(1.04) translate(1%, -1%)', to: 'scale(1.15) translate(-1%, 1.5%)', origin: '50% 30%' },
];

const kenBurnsSx = (i, seconds) => {
  const k = KEN_BURNS[i % KEN_BURNS.length];
  return {
    transformOrigin: k.origin,
    animation: `kb-${i % KEN_BURNS.length} ${seconds}s ease-out forwards`,
    [`@keyframes kb-${i % KEN_BURNS.length}`]: { from: { transform: k.from }, to: { transform: k.to } },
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

const SlideStack = ({ slides, index, nextIndex, visited, kenBurns, interval, reduced }) => {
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
              ...(kenBurns && !reduced ? kenBurnsSx(i, interval + 2) : {}),
            }}
          />
        </Box>
      );
    })}
  </Box>
  );
};

export default SlideStack;
