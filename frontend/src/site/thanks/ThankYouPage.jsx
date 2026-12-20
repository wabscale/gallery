import { useEffect } from 'react';
import { Link as RouterLink, useLocation } from 'react-router';
import { Box, Button, ButtonBase, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ArrowBackRounded, EastRounded, PhotoLibraryOutlined } from '@mui/icons-material';
import { useSite } from '../SiteContext';
import { usePageMeta } from '../meta/usePageMeta';
import { useSiteNav } from '../layout/useSiteNav';
import SiteLayout from '../layout/SiteLayout';

const SUGGESTIONS = 3;

// A check mark that draws itself inside a softly pulsing ring.
const SentMark = ({ accent }) => (
  <Box aria-hidden sx={{
    position: 'relative', width: 104, height: 104, mx: 'auto', mb: 4, borderRadius: '50%', display: 'grid', placeItems: 'center',
    bgcolor: alpha(accent, 0.1), border: `1px solid ${alpha(accent, 0.35)}`,
    '&::after': { content: '""', position: 'absolute', inset: -10, borderRadius: '50%', border: `1px solid ${alpha(accent, 0.25)}`, animation: 'ringPulse 2.6s 0.9s ease-out infinite' },
    '@keyframes ringPulse': { from: { transform: 'scale(0.9)', opacity: 1 }, to: { transform: 'scale(1.35)', opacity: 0 } },
    '@keyframes drawCheck': { to: { strokeDashoffset: 0 } },
    '@keyframes popIn': { from: { transform: 'scale(0.6)', opacity: 0 }, to: { transform: 'none', opacity: 1 } },
    animation: 'popIn 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.3) both',
    '@media (prefers-reduced-motion: reduce)': { animation: 'none', '&::after': { animation: 'none' }, '& path': { animation: 'none', strokeDashoffset: 0 } },
  }}>
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
      <path d="M12 25.5l8 8L36.5 16" stroke={accent} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"
        style={{ strokeDasharray: 40, strokeDashoffset: 40, animation: 'drawCheck 0.55s 0.35s ease-out forwards' }} />
    </svg>
  </Box>
);

const SuggestionCard = ({ slide, link, spec }) => (
  <ButtonBase component={RouterLink} to={link(`/gallery/${slide.slug}`)} sx={{
    display: 'block', position: 'relative', overflow: 'hidden', aspectRatio: '4 / 5', borderRadius: `${Math.min(spec.radius, 16)}px`,
    textAlign: 'left', color: '#fff', bgcolor: alpha(spec.accent, 0.08),
    '& img': { transition: 'transform 0.7s ease' }, '@media (hover: hover)': { '&:hover img': { transform: 'scale(1.05)' } },
  }}>
    <Box component="img" src={slide.preview_url} alt={slide.name} loading="lazy" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
    <Box sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.7), transparent 55%)' }} />
    <Typography noWrap sx={{ position: 'absolute', left: 14, right: 14, bottom: 12, fontWeight: 600, fontSize: '0.95rem' }}>{slide.name}</Typography>
  </ButtonBase>
);

const Suggestions = ({ slides, link, spec, onAll }) => (
  <Box sx={{ mt: { xs: 7, md: 9 }, width: '100%', maxWidth: 760, mx: 'auto' }}>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
      <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'text.secondary' }}>
        While you wait
      </Typography>
      <Button size="small" endIcon={<EastRounded />} onClick={onAll}>All galleries</Button>
    </Box>
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(3, minmax(0, 1fr))' }, gap: { xs: 1, sm: 2 } }}>
      {slides.map((slide) => <SuggestionCard key={slide.gallery_id} slide={slide} link={link} spec={spec} />)}
    </Box>
  </Box>
);

// Where the contact form lands after a message is sent.
const ThankYouPage = () => {
  const spec = useTheme().site;
  const { site, link } = useSite();
  const { goToSection } = useSiteNav();
  const { state } = useLocation();
  const firstName = (state?.name || '').trim().split(/\s+/)[0];
  const autoReply = site.settings.emails?.contact_auto_reply;
  const slides = site.banner_slides.slice(0, SUGGESTIONS);
  usePageMeta(site, { title: 'Thank you', description: `Your message to ${site.name} has been sent.` });
  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <SiteLayout>
      <Box sx={{ flex: 1, px: 2.5, py: { xs: 8, md: 12 }, display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative',
        background: `radial-gradient(circle at 50% 18%, ${alpha(spec.accent, spec.mode === 'dark' ? 0.16 : 0.08)}, transparent 55%)` }}>
        <Box role="status" sx={{ textAlign: 'center', maxWidth: 600 }}>
          <SentMark accent={spec.accent} />
          <Typography component="h1" sx={{
            fontFamily: spec.headingFont, fontWeight: spec.headingWeight, textTransform: spec.headingTransform, letterSpacing: spec.headingTracking,
            fontSize: spec.style === 'cinema' ? { xs: '3.4rem', md: '5rem' } : { xs: '2.3rem', md: '3.3rem' }, lineHeight: 1.05, mb: 2,
          }}>
            {firstName ? `Thank you, ${firstName}` : 'Thank you'}
          </Typography>
          <Typography color="text.secondary" sx={{ fontSize: { xs: '1.02rem', md: '1.12rem' }, lineHeight: 1.7 }}>
            Your message is on its way to {site.name}. {autoReply
              ? 'A confirmation is heading to your inbox, and you will hear back at the email address you gave.'
              : 'You will hear back at the email address you gave.'}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap', mt: 4.5 }}>
            <Button variant="contained" size="large" startIcon={<PhotoLibraryOutlined />} onClick={() => goToSection('galleries')} sx={{ px: 3 }}>
              Browse galleries
            </Button>
            <Button variant="outlined" size="large" startIcon={<ArrowBackRounded />} component={RouterLink} to={link('/')} sx={{ px: 3 }}>
              Back to home
            </Button>
          </Box>
        </Box>
        {slides.length === SUGGESTIONS && <Suggestions slides={slides} link={link} spec={spec} onAll={() => goToSection('galleries')} />}
      </Box>
    </SiteLayout>
  );
};

export default ThankYouPage;
