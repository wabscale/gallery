import { useEffect, useState } from 'react';
import { Avatar, Box, ButtonBase, Typography, useMediaQuery, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { EastRounded } from '@mui/icons-material';
import { useSite } from '../SiteContext';
import { enabledSections, scrollToAnchor } from '../layout/sections';
import { contactLabel } from './banner/BannerParts';

const END_MARGIN = 160;

// Shown once the banner has scrolled away, hidden again while the contact
// section (or the very bottom of the page) is on screen.
const useBarVisible = (active) => {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!active) return undefined;
    let contactInView = false;
    const update = () => {
      const pastHero = window.scrollY > window.innerHeight * 0.7;
      const atEnd = window.scrollY + window.innerHeight > document.documentElement.scrollHeight - END_MARGIN;
      setVisible(pastHero && !contactInView && !atEnd);
    };
    const contact = document.getElementById('contact');
    const observer = new IntersectionObserver(([entry]) => { contactInView = entry.isIntersecting; update(); }, { threshold: 0.05 });
    if (contact) observer.observe(contact);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [active]);
  return active && visible;
};

const surface = (spec, theme) => (spec.mode === 'dark'
  ? { bgcolor: alpha(theme.palette.background.paper, 0.82), border: `1px solid ${alpha(spec.style === 'neon' ? spec.accent : '#ffffff', spec.style === 'neon' ? 0.35 : 0.1)}` }
  : { bgcolor: alpha(theme.palette.background.paper, 0.88), border: `1px solid ${theme.palette.divider}` });

// Phones only: a slim floating call to action on the landing page that
// takes visitors to the contact form from anywhere in the portfolio.
const StickyContactBar = () => {
  const theme = useTheme();
  const spec = theme.site;
  const { site } = useSite();
  const isPhone = useMediaQuery(theme.breakpoints.down('md'), { noSsr: true });
  const enabled = isPhone && enabledSections(site).includes('contact');
  const visible = useBarVisible(enabled);
  if (!enabled) return null;
  const avatar = site.portrait_url || site.logo_url;
  const radius = spec.radius >= 8 ? 999 : spec.radius;

  return (
    <Box sx={{ position: 'fixed', left: 12, right: 12, bottom: 'calc(12px + env(safe-area-inset-bottom))', zIndex: (t) => t.zIndex.appBar - 1,
      transform: visible ? 'none' : 'translateY(calc(100% + 28px))', opacity: visible ? 1 : 0, pointerEvents: visible ? 'auto' : 'none',
      transition: 'transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.3s ease',
      '@media (prefers-reduced-motion: reduce)': { transition: 'opacity 0.2s ease', transform: 'none' } }}
      aria-hidden={!visible}>
      <ButtonBase onClick={() => scrollToAnchor('contact')} tabIndex={visible ? 0 : -1} aria-label={contactLabel(site)} sx={{
        width: '100%', display: 'flex', alignItems: 'center', gap: 1.5, p: 0.75, pl: avatar ? 0.75 : 2.25, textAlign: 'left',
        borderRadius: `${radius}px`, color: 'text.primary', backdropFilter: 'saturate(1.5) blur(18px)', WebkitBackdropFilter: 'saturate(1.5) blur(18px)',
        boxShadow: spec.style === 'neon' ? `0 0 24px ${alpha(spec.accent, 0.25)}, 0 12px 32px rgba(0,0,0,0.45)` : '0 12px 32px rgba(0,0,0,0.18)',
        ...surface(spec, theme),
      }}>
        {avatar && <Avatar src={avatar} alt={site.name} sx={{ width: 40, height: 40, borderRadius: radius === 999 ? '50%' : `${radius}px`, '& img': { objectFit: 'cover' } }} />}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: '0.7rem', color: 'text.secondary', letterSpacing: '0.04em' }}>{site.name}</Typography>
          <Typography noWrap sx={{ fontWeight: 650, fontSize: '0.95rem', lineHeight: 1.3, fontFamily: spec.style === 'atelier' ? spec.headingFont : undefined }}>
            {contactLabel(site)}
          </Typography>
        </Box>
        <Box sx={{ width: 44, height: 44, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: radius === 999 ? '50%' : `${radius}px`,
          bgcolor: 'primary.main', color: 'primary.contrastText', boxShadow: spec.style === 'neon' ? `0 0 14px ${alpha(spec.accent, 0.6)}` : 'none' }}>
          <EastRounded fontSize="small" />
        </Box>
      </ButtonBase>
    </Box>
  );
};

export default StickyContactBar;
