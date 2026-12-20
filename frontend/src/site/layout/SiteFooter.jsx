import { Link as RouterLink } from 'react-router';
import { Box, ButtonBase, IconButton, Link, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { MailOutline } from '@mui/icons-material';
import { useSite } from '../SiteContext';
import { navItems } from './sections';
import { socialLinks } from './socialLinks';
import { useSiteNav } from './useSiteNav';

const FooterNav = ({ items, onNavigate }) => (
  <Box component="nav" aria-label="Footer" sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 3, rowGap: 1 }}>
    {items.map((item) => (
      <ButtonBase key={item.id} onClick={() => onNavigate(item.anchor)} disableRipple
        sx={{ fontSize: '0.875rem', color: 'text.secondary', '@media (hover: hover)': { '&:hover': { color: 'text.primary' } } }}>
        {item.label}
      </ButtonBase>
    ))}
  </Box>
);

const SocialRow = ({ socials, spec }) => (
  <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
    {socials.map(({ key, label, href, Icon }) => (
      <IconButton key={key} component="a" href={href} target="_blank" rel="noopener noreferrer" aria-label={label} size="small"
        sx={{
          border: '1px solid', borderColor: 'divider', borderRadius: spec.radius >= 12 ? '50%' : `${spec.radius}px`,
          color: 'text.secondary', transition: 'all 0.25s ease',
          '@media (hover: hover)': { '&:hover': { color: 'primary.main', borderColor: 'primary.main', ...(spec.style === 'neon' && { boxShadow: `0 0 10px ${alpha(spec.accent, 0.5)}` }) } },
        }}>
        <Icon sx={{ fontSize: 18 }} />
      </IconButton>
    ))}
  </Box>
);

const LEGAL_LINKS = [{ id: 'privacy', label: 'Privacy' }, { id: 'terms', label: 'Terms' }];

const LegalLinks = ({ site, link }) => {
  const items = LEGAL_LINKS.filter((item) => site.legal?.[item.id]?.enabled);
  if (!items.length) return null;
  return (
    <Box component="nav" aria-label="Legal" sx={{ display: 'flex', gap: 2.5 }}>
      {items.map((item) => (
        <Link key={item.id} component={RouterLink} to={link(`/${item.id}`)} underline="hover" color="text.secondary"
          sx={{ fontSize: '0.75rem', '@media (hover: hover)': { '&:hover': { color: 'text.primary' } } }}>
          {item.label}
        </Link>
      ))}
    </Box>
  );
};

const SiteFooter = () => {
  const theme = useTheme();
  const spec = theme.site;
  const { site, link } = useSite();
  const { goToSection } = useSiteNav();
  const socials = socialLinks(site.settings.social);
  const year = new Date().getFullYear();
  const footerText = site.settings.footer_text;

  return (
    <Box component="footer" sx={{
      mt: 'auto', borderTop: '1px solid', borderColor: spec.style === 'neon' ? alpha(spec.accent, 0.2) : 'divider',
      bgcolor: spec.style === 'cinema' ? '#000' : spec.style === 'atelier' ? alpha(spec.accent, 0.05) : 'transparent',
    }}>
      <Box sx={{ maxWidth: 1440, mx: 'auto', px: { xs: 2.5, md: 5 }, py: { xs: 5, md: 7 }, display: 'grid', gap: 4,
        gridTemplateColumns: { xs: '1fr', md: '1.4fr 1fr' }, alignItems: 'start' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontFamily: spec.headingFont, fontWeight: spec.headingWeight, textTransform: spec.headingTransform,
            letterSpacing: spec.headingTracking, fontSize: spec.style === 'cinema' ? '2.2rem' : '1.6rem', lineHeight: 1.1 }}>
            {site.name}
          </Typography>
          {site.tagline && <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 440 }}>{site.tagline}</Typography>}
          {site.contact_email && (
            <Link href={`mailto:${site.contact_email}`} underline="hover" color="text.primary"
              sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, mt: 2.5, fontSize: '0.95rem' }}>
              <MailOutline sx={{ fontSize: 18 }} /> {site.contact_email}
            </Link>
          )}
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, alignItems: { xs: 'flex-start', md: 'flex-end' } }}>
          <FooterNav items={navItems(site)} onNavigate={goToSection} />
          {socials.length > 0 && <SocialRow socials={socials} spec={spec} />}
        </Box>
      </Box>
      <Box sx={{ borderTop: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ maxWidth: 1440, mx: 'auto', px: { xs: 2.5, md: 5 }, py: 2.5, display: 'flex', flexWrap: 'wrap', columnGap: 3, rowGap: 1.25,
          justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="caption" color="text.secondary">&copy; {year} {site.name}. All rights reserved.</Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 3, rowGap: 1 }}>
            {footerText && <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'pre-line' }}>{footerText}</Typography>}
            <LegalLinks site={site} link={link} />
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default SiteFooter;
