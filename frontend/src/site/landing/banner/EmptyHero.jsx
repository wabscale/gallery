import { Box, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { bannerHeight } from './bannerStyles';
import { BannerCopy } from './BannerParts';

// Background for a banner with no cover photos yet: typographic and themed.
const heroBackground = (spec) => {
  switch (spec.style) {
    case 'neon':
      return `radial-gradient(ellipse 60% 50% at 20% 30%, ${alpha(spec.accent, 0.22)}, transparent 70%),
        radial-gradient(ellipse 50% 40% at 85% 75%, ${alpha(spec.secondary, 0.18)}, transparent 70%), ${spec.background}`;
    case 'cinema':
      return `radial-gradient(ellipse 70% 60% at 50% 45%, ${alpha(spec.accent, 0.12)}, transparent 70%), #000`;
    case 'atelier':
      return `radial-gradient(ellipse at 15% 20%, ${spec.mode === 'dark' ? alpha(spec.accent, 0.12) : alpha('#ffffff', 0.7)}, transparent 55%),
        radial-gradient(ellipse at 85% 85%, ${alpha(spec.accent, 0.16)}, transparent 55%), ${spec.background}`;
    case 'editorial':
      return `linear-gradient(180deg, ${spec.background}, ${alpha(spec.accent, 0.06)})`;
    default:
      return spec.background;
  }
};

const EmptyHero = ({ banner }) => {
  const spec = useTheme().site;
  const dark = spec.mode === 'dark';
  return (
    <Box component="section" aria-label="Introduction" sx={{
      position: 'relative', overflow: 'hidden', ...bannerHeight(banner.height), background: heroBackground(spec),
      ...(spec.style === 'neon' && {
        '&::before': { content: '""', position: 'absolute', inset: 0, opacity: 0.5,
          backgroundImage: `linear-gradient(${alpha(spec.accent, 0.07)} 1px, transparent 1px), linear-gradient(90deg, ${alpha(spec.accent, 0.07)} 1px, transparent 1px)`,
          backgroundSize: '56px 56px', maskImage: 'radial-gradient(ellipse at center, black, transparent 75%)' },
      }),
    }}>
      <Box sx={{ position: 'relative', height: '100%', maxWidth: 1440, mx: 'auto', px: { xs: 2.5, md: 5 }, pt: { xs: 12, md: 14 }, pb: { xs: 8, md: 10 },
        display: 'flex', flexDirection: 'column', justifyContent: spec.style === 'minimal' || spec.style === 'editorial' ? 'flex-end' : 'center' }}>
        <BannerCopy banner={banner} onImage={dark} align={spec.style === 'neon' || spec.style === 'cinema' ? 'center' : 'left'} />
      </Box>
      {spec.style === 'editorial' && <Box aria-hidden sx={{ position: 'absolute', left: { xs: 20, md: 40 }, right: { xs: 20, md: 40 }, bottom: 0, height: '1px', bgcolor: 'divider' }} />}
    </Box>
  );
};

export default EmptyHero;
