import { Box } from '@mui/material';
import { alpha } from '@mui/material/styles';

// Tiny diagrams for the banner style and height pickers.
const frame = { width: 44, height: 28, borderRadius: 0.75, position: 'relative', overflow: 'hidden', border: '1.5px solid currentColor' };
const fill = (o = 0.35) => ({ bgcolor: (t) => alpha(t.palette.text.primary, o) });

export const BANNER_STYLE_VISUALS = {
  slideshow: (
    <Box sx={frame}>
      <Box sx={{ position: 'absolute', inset: 0, ...fill(0.25) }} />
      <Box sx={{ position: 'absolute', bottom: 3, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: '2px' }}>
        {[1, 0.4, 0.4].map((o, i) => <Box key={i} sx={{ width: 4, height: 4, borderRadius: '50%', bgcolor: 'currentColor', opacity: o }} />)}
      </Box>
    </Box>
  ),
  kenburns: (
    <Box sx={frame}>
      <Box sx={{ position: 'absolute', inset: -6, ...fill(0.25), transform: 'scale(1.1) rotate(-4deg)' }} />
      <Box sx={{ position: 'absolute', right: 4, top: 4, width: 10, height: 10, border: '1.5px solid currentColor', borderLeft: 0, borderBottom: 0 }} />
    </Box>
  ),
  split: (
    <Box sx={{ ...frame, display: 'flex' }}>
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '3px', pl: '4px' }}>
        <Box sx={{ width: 14, height: 3, bgcolor: 'currentColor' }} /><Box sx={{ width: 10, height: 2, bgcolor: 'currentColor', opacity: 0.5 }} />
      </Box>
      <Box sx={{ flex: 1, ...fill(0.3) }} />
    </Box>
  ),
  mosaic: (
    <Box sx={{ ...frame, display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gridTemplateRows: '1fr 1fr', gap: '2px', p: '2px' }}>
      <Box sx={{ gridRow: 'span 2', ...fill(0.35) }} />
      {[0.2, 0.3, 0.25, 0.4].map((o, i) => <Box key={i} sx={fill(o)} />)}
    </Box>
  ),
};

const heightBar = (h) => (
  <Box sx={{ ...frame, height: 30 }}>
    <Box sx={{ position: 'absolute', left: 0, right: 0, top: 0, height: `${h}%`, ...fill(0.35) }} />
  </Box>
);

export const HEIGHT_VISUALS = { full: heightBar(100), large: heightBar(70), medium: heightBar(45) };
