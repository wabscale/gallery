import SlideshowBanner from './SlideshowBanner';
import SplitBanner from './SplitBanner';
import MosaicBanner from './MosaicBanner';
import EmptyHero from './EmptyHero';
import { zoomStrength } from './bannerStyles';

const MOSAIC_MIN = 3;

// Landing hero in the organization's configured style.
const Banner = ({ banner, slides }) => {
  if (!slides.length) return <EmptyHero banner={banner} />;
  switch (banner.style) {
    case 'split':
      return <SplitBanner banner={banner} slides={slides} />;
    case 'mosaic':
      return slides.length >= MOSAIC_MIN
        ? <MosaicBanner banner={banner} slides={slides} />
        : <SlideshowBanner banner={banner} slides={slides} kenBurns={zoomStrength(banner)} />;
    case 'kenburns':
      return <SlideshowBanner banner={banner} slides={slides} kenBurns={zoomStrength(banner)} />;
    default:
      return <SlideshowBanner banner={banner} slides={slides} />;
  }
};

export default Banner;
