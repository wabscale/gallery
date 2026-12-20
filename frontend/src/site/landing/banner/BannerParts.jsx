import { Link as RouterLink } from 'react-router';
import { Box, Button, ButtonBase, IconButton, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  ChevronLeftRounded, ChevronRightRounded, PauseRounded, PlayArrowRounded, EastRounded, KeyboardArrowDownRounded,
  ChatBubbleOutlineRounded,
} from '@mui/icons-material';
import { useSite } from '../../SiteContext';
import { enabledSections, scrollToAnchor } from '../../layout/sections';
import { scrollToWork } from './bannerStyles';

const headingSize = (spec) => (spec.style === 'cinema'
  ? { xs: '3.6rem', sm: '5rem', md: '7.5rem' }
  : { xs: '2.5rem', sm: '3.4rem', md: '5rem' });

const ctaSx = (spec, onImage) => {
  if (spec.style === 'neon') return { boxShadow: `0 0 22px ${alpha(spec.accent, 0.45)}`, color: '#05050a' };
  if (!onImage) return {};
  return { color: '#fff', borderColor: 'rgba(255,255,255,0.6)', '@media (hover: hover)': { '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,0.1)' } } };
};

// Short label for the contact button: the section heading when it fits.
export const contactLabel = (site) => {
  const heading = site.settings.contact.heading?.trim();
  return heading && heading.length <= 22 ? heading : 'Get in touch';
};

const secondarySx = (spec, onImage) => (onImage
  ? { color: '#fff', borderColor: 'rgba(255,255,255,0.55)', backdropFilter: 'blur(6px)', bgcolor: 'rgba(0,0,0,0.12)',
    '@media (hover: hover)': { '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,0.12)' } } }
  : {});

// Primary call to action (scroll to the work) and, when the contact section
// is on, a direct way to get in touch, both visible without scrolling.
const BannerActions = ({ banner, site, spec, onImage, contained, align }) => {
  const hasContact = enabledSections(site).includes('contact');
  if (!banner.cta_label && !hasContact) return null;
  const lead = { size: 'large', sx: { px: 3.5, py: 1.4 } };
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mt: { xs: 3.5, md: 4.5 }, justifyContent: align === 'center' ? 'center' : 'flex-start', animation: 'heroIn 1s 0.3s ease both' }}>
      {banner.cta_label && (
        <Button {...lead} variant={contained ? 'contained' : 'outlined'} endIcon={<KeyboardArrowDownRounded />}
          onClick={() => scrollToWork(scrollToAnchor)} sx={{ ...lead.sx, ...ctaSx(spec, onImage) }}>
          {banner.cta_label}
        </Button>
      )}
      {hasContact && (
        <Button {...lead} variant={banner.cta_label ? 'outlined' : (contained ? 'contained' : 'outlined')} startIcon={<ChatBubbleOutlineRounded />}
          onClick={() => scrollToAnchor('contact')}
          sx={{ ...lead.sx, ...(banner.cta_label ? secondarySx(spec, onImage) : ctaSx(spec, onImage)) }}>
          {contactLabel(site)}
        </Button>
      )}
    </Box>
  );
};

// Logo, heading, subheading and call to action. `onImage` switches to white
// text for photo backgrounds; otherwise the theme's own colors are used.
export const BannerCopy = ({ banner, onImage = true, align = 'left', sx }) => {
  const spec = useTheme().site;
  const { site } = useSite();
  const heading = banner.heading || site.name;
  const subheading = banner.subheading || site.tagline;
  const contained = spec.style === 'neon' || !onImage;

  return (
    <Box sx={{ maxWidth: align === 'center' ? 900 : 820, textAlign: align, mx: align === 'center' ? 'auto' : 0, color: onImage ? '#fff' : 'text.primary',
      '@media (prefers-reduced-motion: reduce)': { '& *': { animation: 'none !important' } }, ...sx }}>
      {banner.show_logo && site.logo_url && (
        <Box component="img" src={site.logo_url} alt={`${site.name} logo`} sx={{ maxHeight: { xs: 56, md: 80 }, maxWidth: 260, mb: 3, display: 'inline-block',
          filter: onImage ? 'drop-shadow(0 2px 14px rgba(0,0,0,0.45))' : 'none', animation: 'heroIn 1s ease both' }} />
      )}
      <Typography component="h1" sx={{
        fontFamily: spec.headingFont, fontWeight: spec.headingWeight, textTransform: spec.headingTransform,
        letterSpacing: spec.style === 'cinema' ? '0.02em' : '-0.025em', lineHeight: spec.style === 'cinema' ? 0.88 : 1.02,
        fontSize: headingSize(spec), textWrap: 'balance', animation: 'heroIn 1s 0.1s ease both',
        textShadow: onImage ? '0 2px 30px rgba(0,0,0,0.35)' : spec.style === 'neon' ? `0 0 40px ${alpha(spec.accent, 0.35)}` : 'none',
        '@keyframes heroIn': { from: { opacity: 0, transform: 'translateY(18px)' }, to: { opacity: 1, transform: 'none' } },
      }}>
        {heading}
      </Typography>
      {subheading && (
        <Typography sx={{ mt: { xs: 2, md: 2.5 }, fontSize: { xs: '1.02rem', md: '1.25rem' }, lineHeight: 1.6, maxWidth: 620, mx: align === 'center' ? 'auto' : 0,
          opacity: onImage ? 0.88 : 1, color: onImage ? 'inherit' : 'text.secondary', animation: 'heroIn 1s 0.2s ease both',
          ...(spec.style === 'atelier' && { fontFamily: spec.headingFont, fontStyle: 'italic', fontSize: { xs: '1.25rem', md: '1.55rem' } }) }}>
          {subheading}
        </Typography>
      )}
      <BannerActions banner={banner} site={site} spec={spec} onImage={onImage} contained={contained} align={align} />
    </Box>
  );
};

// "Now showing" link to the gallery behind the current slide.
export const SlideCaption = ({ slide, onImage = true }) => {
  const { link } = useSite();
  if (!slide) return null;
  return (
    <ButtonBase component={RouterLink} to={link(`/gallery/${slide.slug}`)}
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.5, textAlign: 'left', color: onImage ? '#fff' : 'text.primary',
        borderRadius: 1, '& .arrow': { transition: 'transform 0.3s ease' }, '@media (hover: hover)': { '&:hover .arrow': { transform: 'translateX(4px)' } } }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography component="div" sx={{ fontSize: '0.68rem', letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.75 }}>
          {slide.category || 'Now showing'}
        </Typography>
        <Typography component="div" noWrap sx={{ fontWeight: 600, fontSize: '0.98rem', maxWidth: { xs: 200, sm: 320 } }}>{slide.name}</Typography>
      </Box>
      <EastRounded className="arrow" fontSize="small" />
    </ButtonBase>
  );
};

const controlSx = (onImage) => ({
  color: onImage ? '#fff' : 'text.primary',
  border: '1px solid', borderColor: onImage ? 'rgba(255,255,255,0.35)' : 'divider',
  backdropFilter: onImage ? 'blur(6px)' : 'none',
  '@media (hover: hover)': { '&:hover': { borderColor: onImage ? '#fff' : 'text.primary' } },
});

const Dot = ({ active, paused, interval, onClick, label, onImage }) => (
  <ButtonBase onClick={onClick} aria-label={label} aria-current={active ? 'true' : undefined}
    sx={{ width: active ? 40 : 14, height: 24, transition: 'width 0.4s ease', display: 'flex', alignItems: 'center' }}>
    <Box sx={{ position: 'relative', width: '100%', height: 3, borderRadius: 2, overflow: 'hidden',
      bgcolor: onImage ? 'rgba(255,255,255,0.35)' : 'action.disabled' }}>
      {active && (
        <Box sx={{ position: 'absolute', inset: 0, bgcolor: onImage ? '#fff' : 'primary.main', transformOrigin: 'left',
          animation: paused ? 'none' : `dotFill ${interval}s linear forwards`, transform: paused ? 'scaleX(1)' : undefined,
          '@keyframes dotFill': { from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } } }} />
      )}
    </Box>
  </ButtonBase>
);

// Progress dots, previous/next and play/pause for a slideshow.
export const SlideControls = ({ show, count, interval, onImage = true }) => {
  if (count < 2) return null;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
      <Box role="tablist" aria-label="Slides" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        {Array.from({ length: count }, (_, i) => (
          <Dot key={i === show.index ? `active-${show.index}` : i} active={i === show.index} paused={show.paused} interval={interval}
            onClick={() => show.goTo(i)} label={`Show slide ${i + 1}`} onImage={onImage} />
        ))}
      </Box>
      <Box sx={{ display: { xs: 'none', sm: 'flex' }, gap: 0.75 }}>
        <IconButton size="small" onClick={show.prev} aria-label="Previous slide" sx={controlSx(onImage)}><ChevronLeftRounded fontSize="small" /></IconButton>
        <IconButton size="small" onClick={show.togglePlay} aria-label={show.playing ? 'Pause slideshow' : 'Play slideshow'} sx={controlSx(onImage)}>
          {show.playing ? <PauseRounded fontSize="small" /> : <PlayArrowRounded fontSize="small" />}
        </IconButton>
        <IconButton size="small" onClick={show.next} aria-label="Next slide" sx={controlSx(onImage)}><ChevronRightRounded fontSize="small" /></IconButton>
      </Box>
    </Box>
  );
};
