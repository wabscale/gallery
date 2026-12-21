import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Box, Button, ButtonBase, Drawer, IconButton, Link, Skeleton, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { CloseRounded, EastRounded, MailOutline, PhotoLibraryOutlined } from '@mui/icons-material';
import { galleriesAPI } from '../../services/api';
import { coverUrl } from '../landing/galleries/usePreview';
import { enabledSections } from './sections';
import { socialLinks } from './socialLinks';

const MAX_GALLERIES = 6;
const LEGAL = [{ id: 'privacy', label: 'Privacy' }, { id: 'terms', label: 'Terms' }];

// Public galleries, fetched the first time the menu opens.
const useMenuGalleries = (open) => {
  const [galleries, setGalleries] = useState(null);
  useEffect(() => {
    if (!open || galleries) return;
    galleriesAPI.listPublic().then((response) => setGalleries(response.data));
  }, [open, galleries]);
  return galleries;
};

const Eyebrow = ({ children }) => (
  <Typography component="h2" sx={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'text.secondary', mb: 1.25 }}>
    {children}
  </Typography>
);

const PrimaryLink = ({ label, onClick, spec, index }) => (
  <ButtonBase onClick={onClick} sx={{
    justifyContent: 'space-between', width: '100%', py: 1, fontFamily: spec.headingFont, fontWeight: spec.headingWeight,
    textTransform: spec.headingTransform, letterSpacing: spec.headingTracking, fontSize: spec.style === 'cinema' ? '2.1rem' : '1.7rem',
    lineHeight: 1.15, textAlign: 'left', animation: 'menuIn 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) both', animationDelay: `${0.04 * index + 0.05}s`,
    '@keyframes menuIn': { from: { opacity: 0, transform: 'translateX(18px)' }, to: { opacity: 1, transform: 'none' } },
    '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
  }}>
    {label}
    <EastRounded sx={{ fontSize: 20, opacity: 0.45 }} />
  </ButtonBase>
);

const GalleryThumb = ({ gallery, spec }) => {
  const src = coverUrl(gallery, 'small');
  return (
    <Box sx={{ width: 52, height: 64, flexShrink: 0, borderRadius: `${Math.min(spec.radius, 10)}px`, overflow: 'hidden',
      bgcolor: alpha(spec.accent, 0.12), display: 'grid', placeItems: 'center', color: spec.accent }}>
      {src ? <Box component="img" src={src} alt="" loading="lazy" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        : <PhotoLibraryOutlined fontSize="small" />}
    </Box>
  );
};

const GalleryList = ({ galleries, spec, onOpen, onAll }) => {
  if (galleries === null) {
    return [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={64} sx={{ mb: 1 }} />);
  }
  if (galleries.length === 0) return <Typography variant="body2" color="text.secondary">New work is coming soon.</Typography>;
  return (
    <>
      {galleries.slice(0, MAX_GALLERIES).map((g) => (
        <ButtonBase key={g.id} onClick={() => onOpen(g)} sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.5, py: 0.75, borderRadius: 1.5, textAlign: 'left' }}>
          <GalleryThumb gallery={g} spec={spec} />
          <Box sx={{ minWidth: 0 }}>
            <Typography noWrap sx={{ fontWeight: 600, fontSize: '0.98rem' }}>{g.name}</Typography>
            <Typography variant="caption" color="text.secondary">{g.image_count} {g.image_count === 1 ? 'photo' : 'photos'}</Typography>
          </Box>
        </ButtonBase>
      ))}
      {galleries.length > MAX_GALLERIES && (
        <Button onClick={onAll} endIcon={<EastRounded />} sx={{ mt: 0.5, px: 0, color: 'text.primary' }}>All {galleries.length} galleries</Button>
      )}
    </>
  );
};

const MenuFooter = ({ site, onLegal }) => {
  const socials = socialLinks(site.settings.social);
  const legal = LEGAL.filter((item) => site.legal?.[item.id]?.enabled);
  if (!socials.length && !legal.length && !site.contact_email) return null;
  return (
    <Box sx={{ pt: 2, mt: 'auto', borderTop: '1px solid', borderColor: 'divider', display: 'grid', gap: 1.5 }}>
      {site.contact_email && (
        <Link href={`mailto:${site.contact_email}`} underline="hover" color="text.primary" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, fontSize: '0.9rem', overflowWrap: 'anywhere' }}>
          <MailOutline sx={{ fontSize: 18 }} /> {site.contact_email}
        </Link>
      )}
      {socials.length > 0 && (
        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', ml: -1 }}>
          {socials.map(({ key, label, href, Icon }) => (
            <IconButton key={key} component="a" href={href} target="_blank" rel="noopener noreferrer" aria-label={label}><Icon fontSize="small" /></IconButton>
          ))}
        </Box>
      )}
      {legal.length > 0 && (
        <Box sx={{ display: 'flex', gap: 2.5 }}>
          {legal.map((item) => (
            <ButtonBase key={item.id} onClick={() => onLegal(item.id)} sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>{item.label}</ButtonBase>
          ))}
        </Box>
      )}
    </Box>
  );
};

// Full mobile menu: home, landing sections, the galleries themselves, a
// contact button, then contact details, socials and legal pages. Every action
// runs after the drawer has closed: while it is open the page scroll is
// locked, and mobile Safari drops a scroll started then.
const MobileMenu = ({ open, onClose, site, spec, link, onSection, onHome }) => {
  const navigate = useNavigate();
  const galleries = useMenuGalleries(open);
  const pending = useRef(null);
  const after = (action) => () => { pending.current = action; onClose(); };
  const runPending = () => { const action = pending.current; pending.current = null; if (action) action(); };

  const sections = enabledSections(site);
  const showGalleries = sections.includes('galleries') || sections.includes('featured');
  const primary = [
    { id: 'home', label: 'Home', action: onHome },
    ...[['about', site.settings.about.heading || 'About'], ['services', 'Services']]
      .filter(([id]) => sections.includes(id)).map(([id, label]) => ({ id, label, action: () => onSection(id) })),
  ];
  const contact = sections.includes('contact');

  return (
    <Drawer anchor="right" open={open} onClose={onClose} disableRestoreFocus
      slotProps={{
        transition: { onExited: runPending },
        paper: { sx: { width: 'min(88vw, 380px)', bgcolor: 'background.default', backgroundImage: 'none', px: 3, pt: 2, pb: 'max(24px, env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: 3 } },
      }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography noWrap sx={{ fontFamily: spec.headingFont, fontWeight: spec.headingWeight, fontSize: '1.05rem' }}>{site.name}</Typography>
        <IconButton onClick={onClose} aria-label="Close menu" sx={{ mr: -1 }}><CloseRounded /></IconButton>
      </Box>
      <Box component="nav" aria-label="Site">
        {primary.map((item, i) => <PrimaryLink key={item.id} label={item.label} spec={spec} index={i} onClick={after(item.action)} />)}
      </Box>
      {showGalleries && (
        <Box>
          <Eyebrow>Galleries</Eyebrow>
          <GalleryList galleries={galleries} spec={spec} onOpen={(g) => after(() => navigate(link(`/gallery/${g.slug}`)))()}
            onAll={after(() => onSection(sections.includes('galleries') ? 'galleries' : 'featured'))} />
        </Box>
      )}
      {contact && (
        <Button variant="contained" size="large" onClick={after(() => onSection('contact'))} sx={{ py: 1.4, flexShrink: 0 }}>Get in touch</Button>
      )}
      <MenuFooter site={site} onLegal={(id) => after(() => navigate(link(`/${id}`)))()} />
    </Drawer>
  );
};

export default MobileMenu;
