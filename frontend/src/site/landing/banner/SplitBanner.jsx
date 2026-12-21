import { Box, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { bannerHeight, zoomStrength } from './bannerStyles';
import { useSlideshow, usePreload } from './useSlideshow';
import SlideStack from './SlideStack';
import { BannerCopy, SlideCaption, SlideControls } from './BannerParts';

// Text panel beside a rotating photo; stacks photo-first on phones.
const SplitBanner = ({ banner, slides }) => {
  const spec = useTheme().site;
  const show = useSlideshow(slides.length, banner.interval);
  usePreload(slides[show.nextIndex]?.image_url);
  const size = bannerHeight(banner.height);
  const framed = spec.style === 'atelier' || spec.style === 'editorial';

  return (
    <Box component="section" aria-roledescription="carousel" aria-label="Featured work" {...show.bind}
      sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '5fr 7fr' }, minHeight: { md: size.height }, bgcolor: 'background.default' }}>
      <Box sx={{ order: { xs: 2, md: 1 }, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 5,
        px: { xs: 2.5, sm: 5, lg: 8 }, py: { xs: 6, md: 8 },
        background: spec.style === 'neon' ? `radial-gradient(circle at 0% 50%, ${alpha(spec.accent, 0.12)}, transparent 70%)` : 'none' }}>
        <BannerCopy banner={banner} onImage={false} />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {banner.show_captions && <Box aria-live="polite"><SlideCaption slide={slides[show.index]} onImage={false} /></Box>}
          <SlideControls show={show} count={slides.length} interval={banner.interval} onImage={false} />
        </Box>
      </Box>
      <Box sx={{ order: { xs: 1, md: 2 }, position: 'relative', minHeight: { xs: '52svh', md: 'auto' },
        ...(framed && { m: { md: 3 }, borderRadius: { md: `${spec.radius}px` }, overflow: 'hidden', boxShadow: { md: '0 30px 60px -30px rgba(0,0,0,0.35)' } }) }}>
        <SlideStack slides={slides} index={show.index} nextIndex={show.nextIndex} visited={show.visited}
          kenBurns={zoomStrength(banner)} interval={banner.interval} reduced={show.reduced} />
      </Box>
    </Box>
  );
};

export default SplitBanner;
