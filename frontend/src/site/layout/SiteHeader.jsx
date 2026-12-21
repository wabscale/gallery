import { useRef, useState } from 'react';
import { Box, ButtonBase, IconButton, Drawer, Typography, useTheme, useMediaQuery } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { MenuRounded, CloseRounded } from '@mui/icons-material';
import { useSite } from '../SiteContext';
import { navItems } from './sections';
import { socialLinks } from './socialLinks';
import { useScrolled } from './useScrolled';
import { useSiteNav } from './useSiteNav';

const HEADER_HEIGHT = { xs: 64, md: 76 };

// Background/border treatment once the header is "solid" (scrolled or not
// overlaying a hero), per the theme's header style.
const solidSurface = (spec, theme) => {
  const blur = { backdropFilter: 'saturate(1.4) blur(14px)', WebkitBackdropFilter: 'saturate(1.4) blur(14px)' };
  switch (spec.header) {
    case 'glass':
      return { ...blur, bgcolor: alpha(theme.palette.background.paper, 0.72), borderBottom: `1px solid ${alpha(spec.accent, 0.25)}`, boxShadow: `0 0 18px ${alpha(spec.accent, 0.12)}` };
    case 'transparent':
      return { ...blur, bgcolor: 'rgba(0, 0, 0, 0.82)', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' };
    case 'centered':
      return { ...blur, bgcolor: alpha(theme.palette.background.default, 0.92), borderBottom: `1px solid ${theme.palette.divider}` };
    default:
      return { bgcolor: theme.palette.background.default, borderBottom: `1px solid ${theme.palette.divider}` };
  }
};

const navTypography = (spec) => {
  if (spec.style === 'cinema') return { textTransform: 'uppercase', letterSpacing: '0.16em', fontSize: '0.78rem', fontWeight: 600 };
  if (spec.style === 'editorial') return { textTransform: 'uppercase', letterSpacing: '0.14em', fontSize: '0.74rem', fontWeight: 600 };
  if (spec.style === 'atelier') return { fontFamily: spec.headingFont, fontSize: '1.12rem', fontWeight: 500, fontStyle: 'italic' };
  if (spec.style === 'minimal') return { fontSize: '0.88rem', fontWeight: 500 };
  return { fontSize: '0.9rem', fontWeight: 500, letterSpacing: '0.01em' };
};

const Brand = ({ site, spec, onClick, compact }) => (
  <ButtonBase onClick={onClick} aria-label={`${site.name} home`} disableRipple
    sx={{ borderRadius: 1, minWidth: 0, '&.Mui-focusVisible': { outline: '2px solid currentColor', outlineOffset: 4 } }}>
    {site.logo_url ? (
      <Box component="img" src={site.logo_url} alt={site.name}
        sx={{ height: compact ? { xs: 30, md: 34 } : { xs: 32, md: 42 }, maxWidth: { xs: 160, md: 220 }, objectFit: 'contain', transition: 'height 0.3s ease', display: 'block' }} />
    ) : (
      <Typography component="span" noWrap sx={{
        fontFamily: spec.headingFont, fontWeight: spec.headingWeight, textTransform: spec.headingTransform,
        letterSpacing: spec.style === 'cinema' ? '0.08em' : spec.headingTracking,
        fontSize: { xs: spec.style === 'cinema' ? '1.6rem' : '1.2rem', md: spec.style === 'cinema' ? '2rem' : '1.45rem' }, lineHeight: 1,
      }}>
        {site.name}
      </Typography>
    )}
  </ButtonBase>
);

const NavLink = ({ item, spec, onClick }) => (
  <ButtonBase onClick={() => onClick(item.anchor)} disableRipple
    sx={{
      position: 'relative', px: 0.25, py: 1, color: 'inherit', fontFamily: spec.bodyFont, ...navTypography(spec),
      '&::after': {
        content: '""', position: 'absolute', left: 0, right: 0, bottom: 4, height: '1px', bgcolor: 'currentColor',
        transform: 'scaleX(0)', transformOrigin: 'left', transition: 'transform 0.3s ease',
        ...(spec.style === 'neon' && { height: 2, bgcolor: spec.accent, boxShadow: `0 0 8px ${spec.accent}` }),
      },
      '@media (hover: hover)': { '&:hover::after': { transform: 'scaleX(1)' } },
      '&.Mui-focusVisible::after': { transform: 'scaleX(1)' },
    }}>
    {item.label}
  </ButtonBase>
);

// Navigates only after the drawer has finished closing: while it is open the
// page scroll is locked, and mobile Safari drops a scroll started then.
const MobileMenu = ({ open, onClose, items, spec, site, onNavigate }) => {
  const socials = socialLinks(site.settings.social);
  const pending = useRef(null);
  const choose = (anchor) => { pending.current = anchor; onClose(); };
  const afterClose = () => {
    const anchor = pending.current;
    pending.current = null;
    if (anchor) onNavigate(anchor);
  };
  return (
    <Drawer anchor="right" open={open} onClose={onClose} disableRestoreFocus
      slotProps={{ transition: { onExited: afterClose }, paper: { sx: { width: 'min(86vw, 360px)', bgcolor: 'background.default', backgroundImage: 'none', p: 3, display: 'flex', flexDirection: 'column' } } }}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 4 }}>
        <IconButton onClick={onClose} aria-label="Close menu"><CloseRounded /></IconButton>
      </Box>
      <Box component="nav" aria-label="Site" sx={{ display: 'flex', flexDirection: 'column', gap: 1, flex: 1 }}>
        {items.map((item) => (
          <ButtonBase key={item.id} onClick={() => choose(item.anchor)}
            sx={{ justifyContent: 'flex-start', py: 1.25, fontFamily: spec.headingFont, fontWeight: spec.headingWeight,
              textTransform: spec.headingTransform, letterSpacing: spec.headingTracking, fontSize: spec.style === 'cinema' ? '2.4rem' : '1.9rem', lineHeight: 1.1 }}>
            {item.label}
          </ButtonBase>
        ))}
      </Box>
      {socials.length > 0 && (
        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
          {socials.map(({ key, label, href, Icon }) => (
            <IconButton key={key} component="a" href={href} target="_blank" rel="noopener noreferrer" aria-label={label}><Icon fontSize="small" /></IconButton>
          ))}
        </Box>
      )}
    </Drawer>
  );
};

const headerColors = (overlayActive, tone, theme) => {
  if (!overlayActive) return { color: theme.palette.text.primary };
  return tone === 'light' ? { color: '#fff', textShadow: '0 1px 12px rgba(0,0,0,0.35)' } : { color: theme.palette.text.primary };
};

// Site navigation bar. `overlay` makes it float transparently over a hero
// until the visitor scrolls; `tone` is the text color to use over the hero.
const SiteHeader = ({ overlay = false, tone = 'light' }) => {
  const theme = useTheme();
  const spec = theme.site;
  const { site } = useSite();
  const { goToSection, goHome } = useSiteNav();
  const scrolled = useScrolled(overlay ? 48 : 8);
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'), { noSsr: true });
  const [menuOpen, setMenuOpen] = useState(false);
  const items = navItems(site);
  const overlayActive = overlay && !scrolled;
  const centered = spec.header === 'centered' && isDesktop;

  return (
    <Box component="header" sx={{
      position: overlay ? 'fixed' : 'sticky', top: 0, left: 0, right: 0, zIndex: (t) => t.zIndex.appBar,
      transition: 'background-color 0.35s ease, border-color 0.35s ease, box-shadow 0.35s ease, color 0.35s ease',
      borderBottom: '1px solid transparent',
      ...(overlayActive ? { bgcolor: 'transparent' } : solidSurface(spec, theme)),
      ...headerColors(overlayActive, tone, theme),
    }}>
      <Box sx={{
        maxWidth: 1440, mx: 'auto', px: { xs: 2.5, md: 5 },
        minHeight: centered ? (scrolled ? 72 : 104) : HEADER_HEIGHT,
        display: 'flex', alignItems: 'center', gap: 3, transition: 'min-height 0.3s ease',
        ...(centered && { flexDirection: 'column', justifyContent: 'center', gap: scrolled ? 0.5 : 1.25, py: 1.5 }),
      }}>
        <Box sx={{ flex: centered ? 'none' : 1, minWidth: 0, display: 'flex' }}>
          <Brand site={site} spec={spec} onClick={goHome} compact={scrolled} />
        </Box>
        {isDesktop ? (
          <Box component="nav" aria-label="Site" sx={{ display: 'flex', alignItems: 'center', gap: { md: 3, lg: 4 } }}>
            {items.map((item) => <NavLink key={item.id} item={item} spec={spec} onClick={goToSection} />)}
          </Box>
        ) : items.length > 0 && (
          <IconButton onClick={() => setMenuOpen(true)} aria-label="Open menu" sx={{ color: 'inherit', mr: -1 }}><MenuRounded /></IconButton>
        )}
      </Box>
      {!isDesktop && (
        <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} items={items} spec={spec} site={site} onNavigate={goToSection} />
      )}
    </Box>
  );
};

export default SiteHeader;
