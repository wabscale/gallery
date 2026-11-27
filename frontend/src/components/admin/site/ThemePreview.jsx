import { Box } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { matColor } from '../../../site/themes';

// Stand-in photos when the organization has no covers yet.
const FALLBACKS = [
  'linear-gradient(135deg, #f6d365, #fda085)', 'linear-gradient(135deg, #5ee7df, #b490ca)',
  'linear-gradient(135deg, #a1c4fd, #c2e9fb)', 'linear-gradient(135deg, #d4fc79, #96e6a1)',
  'linear-gradient(135deg, #fbc2eb, #a6c1ee)', 'linear-gradient(135deg, #ff9a9e, #fecfef)',
];

const photoBg = (photos, i) => (photos[i % Math.max(1, photos.length)] ? `center / cover url(${photos[i % photos.length]})` : FALLBACKS[i % FALLBACKS.length]);

// Per-layout tile shapes so each preview hints at its gallery arrangement.
const TILE_LAYOUTS = {
  grid: { cols: 3, ratios: ['4 / 5', '4 / 5', '4 / 5'] },
  masonry: { cols: 3, ratios: ['3 / 4', '1 / 1', '4 / 5'], stagger: true },
  square: { cols: 4, ratios: ['1', '1', '1', '1'], gap: 2 },
  justified: { cols: 3, ratios: ['16 / 10', '3 / 4', '4 / 3'], flex: [1.6, 0.75, 1.33] },
  framed: { cols: 3, ratios: ['4 / 5', '4 / 5', '4 / 5'], framed: true },
};

const Tiles = ({ spec, photos }) => {
  const layout = TILE_LAYOUTS[spec.layout];
  return (
    <Box sx={{ display: 'flex', gap: `${layout.gap ?? 6}px`, alignItems: layout.stagger ? 'flex-start' : 'stretch', px: '10px', pb: '10px' }}>
      {layout.ratios.map((ratio, i) => (
        <Box key={i} sx={{
          flex: layout.flex?.[i] ?? 1, minWidth: 0, mt: layout.stagger && i === 1 ? '10px' : 0,
          ...(layout.framed && { p: '4px', bgcolor: matColor(spec), boxShadow: spec.mode === 'dark' ? '0 2px 8px rgba(0,0,0,0.5)' : '0 2px 6px rgba(60,40,20,0.18)', borderRadius: '2px' }),
        }}>
          <Box sx={{ aspectRatio: ratio, background: photoBg(photos, i + 1), borderRadius: `${Math.min(spec.radius, 8) / 2}px`,
            ...(spec.card === 'glow' && { boxShadow: `0 0 0 1px ${alpha(spec.accent, 0.5)}, 0 0 8px ${alpha(spec.accent, 0.35)}` }) }} />
          {spec.card === 'caption' && <Box sx={{ mt: '4px', height: 4, width: '70%', bgcolor: alpha(spec.text, 0.6) }} />}
        </Box>
      ))}
    </Box>
  );
};

const Header = ({ spec, name, accent }) => (
  <Box sx={{
    display: 'flex', alignItems: 'center', justifyContent: spec.header === 'centered' ? 'center' : 'space-between', gap: 1,
    px: '10px', py: '7px', position: spec.header === 'transparent' ? 'absolute' : 'relative', top: 0, left: 0, right: 0, zIndex: 1,
    bgcolor: spec.header === 'glass' ? alpha(spec.background, 0.7) : spec.header === 'transparent' ? 'transparent' : spec.background,
    borderBottom: spec.header === 'bar' ? `1px solid ${alpha(spec.text, 0.1)}` : 'none',
  }}>
    <Box sx={{ fontFamily: spec.headingFont, fontWeight: spec.headingWeight, textTransform: spec.headingTransform, letterSpacing: spec.headingTracking,
      fontSize: 11, color: spec.header === 'transparent' ? '#fff' : spec.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
      {name}
    </Box>
    {spec.header !== 'centered' && (
      <Box sx={{ display: 'flex', gap: '5px' }}>
        {[0, 1].map((i) => <Box key={i} sx={{ width: 14, height: 3, borderRadius: 1, bgcolor: alpha(spec.header === 'transparent' ? '#fff' : spec.text, 0.5) }} />)}
        <Box sx={{ width: 14, height: 3, borderRadius: 1, bgcolor: accent }} />
      </Box>
    )}
  </Box>
);

const Hero = ({ spec, name, accent, photos }) => (
  <Box sx={{ position: 'relative', height: 86, mx: spec.header === 'transparent' ? 0 : '10px', mb: '8px',
    background: photoBg(photos, 0), borderRadius: spec.header === 'transparent' ? 0 : `${Math.min(spec.radius, 8) / 2}px`, overflow: 'hidden' }}>
    <Box sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.05), rgba(0,0,0,0.55))' }} />
    <Box sx={{ position: 'absolute', left: 10, bottom: 10, right: 10, color: '#fff' }}>
      <Box sx={{ fontFamily: spec.headingFont, fontWeight: spec.headingWeight, textTransform: spec.headingTransform,
        letterSpacing: spec.headingTracking, fontSize: spec.style === 'cinema' ? 20 : 15, lineHeight: 1.05 }}>{name}</Box>
      <Box sx={{ mt: '6px', width: 34, height: 8, borderRadius: `${Math.min(spec.radius, 4)}px`, bgcolor: accent }} />
    </Box>
  </Box>
);

// A miniature public page drawn with the theme's own tokens.
const ThemePreview = ({ spec, name, accent, photos }) => (
  <Box aria-hidden sx={{ position: 'relative', bgcolor: spec.background, color: spec.text, overflow: 'hidden', userSelect: 'none', pointerEvents: 'none' }}>
    <Header spec={spec} name={name} accent={accent} />
    <Hero spec={spec} name={name} accent={accent} photos={photos} />
    <Tiles spec={spec} photos={photos} />
  </Box>
);

export default ThemePreview;
