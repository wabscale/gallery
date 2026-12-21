import { Box, useTheme } from '@mui/material';
import { bannerHeight, scrim } from './bannerStyles';
import { useSlideshow, usePreload } from './useSlideshow';
import SlideStack from './SlideStack';
import { BannerCopy, SlideCaption, SlideControls } from './BannerParts';

// Letterbox bars for the cinema theme.
const Letterbox = () => (
  <>
    {['top', 'bottom'].map((side) => (
      <Box key={side} aria-hidden sx={{ position: 'absolute', left: 0, right: 0, [side]: 0, height: { xs: '4%', md: '6%' }, bgcolor: '#000', zIndex: 1 }} />
    ))}
  </>
);

const copyPlacement = (spec) => (spec.style === 'neon' || spec.style === 'minimal'
  ? { align: 'center', justify: 'center' }
  : { align: 'left', justify: 'flex-end' });

// Full-bleed crossfading slideshow; `kenBurns` (0-1) adds a slow pan and zoom.
const SlideshowBanner = ({ banner, slides, kenBurns = 0 }) => {
  const spec = useTheme().site;
  const show = useSlideshow(slides.length, banner.interval);
  usePreload(slides[show.nextIndex]?.image_url);
  const place = copyPlacement(spec);

  return (
    <Box component="section" aria-roledescription="carousel" aria-label="Featured work" {...show.bind}
      sx={{ position: 'relative', overflow: 'hidden', ...bannerHeight(banner.height), color: '#fff', bgcolor: '#000' }}>
      <SlideStack slides={slides} index={show.index} nextIndex={show.nextIndex} visited={show.visited}
        kenBurns={kenBurns} interval={banner.interval} reduced={show.reduced} />
      <Box aria-hidden sx={{ position: 'absolute', inset: 0, background: scrim(banner.overlay) }} />
      {spec.style === 'cinema' && <Letterbox />}
      <Box sx={{ position: 'relative', zIndex: 2, height: '100%', maxWidth: 1440, mx: 'auto', px: { xs: 2.5, md: 5 },
        pt: { xs: 12, md: 14 }, pb: { xs: 13, md: 15 }, display: 'flex', flexDirection: 'column', justifyContent: place.justify }}>
        <BannerCopy banner={banner} align={place.align} />
      </Box>
      <Box sx={{ position: 'absolute', zIndex: 2, left: 0, right: 0, bottom: { xs: '5%', md: spec.style === 'cinema' ? '8%' : '4%' } }}>
        <Box sx={{ maxWidth: 1440, mx: 'auto', px: { xs: 2.5, md: 5 }, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <Box aria-live="polite">{banner.show_captions && <SlideCaption slide={slides[show.index]} />}</Box>
          <SlideControls show={show} count={slides.length} interval={banner.interval} />
        </Box>
      </Box>
    </Box>
  );
};

export default SlideshowBanner;
