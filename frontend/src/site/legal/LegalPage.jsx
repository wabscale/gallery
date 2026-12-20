import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router';
import { Box, ButtonBase, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { EastRounded, GavelRounded, ShieldOutlined } from '@mui/icons-material';
import { useSite } from '../SiteContext';
import { usePageMeta } from '../meta/usePageMeta';
import { scrollToAnchor } from '../layout/sections';
import SiteLayout from '../layout/SiteLayout';
import SiteStatusPage from '../layout/SiteStatusPage';
import LegalText, { useLegalOutline } from './LegalText';

const OTHER = { privacy: 'terms', terms: 'privacy' };
const ICONS = { privacy: <ShieldOutlined />, terms: <GavelRounded /> };

export const formatUpdated = (iso) => (iso
  ? new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
  : null);

// Which heading is currently at the top of the viewport.
const useActiveHeading = (ids) => {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    if (!ids.length) return undefined;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setActive(visible[0].target.id);
    }, { rootMargin: '-90px 0px -65% 0px' });
    ids.forEach((id) => { const el = document.getElementById(id); if (el) observer.observe(el); });
    return () => observer.disconnect();
  }, [ids]);
  return active;
};

const Outline = ({ outline }) => {
  const ids = useMemo(() => outline.map((h) => h.id), [outline]);
  const active = useActiveHeading(ids);
  return (
    <Box component="nav" aria-label="On this page" sx={{ position: 'sticky', top: 110, display: { xs: 'none', md: 'block' } }}>
      <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'text.secondary', mb: 1.5 }}>
        On this page
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', borderLeft: '1px solid', borderColor: 'divider' }}>
        {outline.map((h) => {
          const on = h.id === active;
          return (
            <ButtonBase key={h.id} onClick={() => scrollToAnchor(h.id)} disableRipple sx={{
              justifyContent: 'flex-start', textAlign: 'left', py: 0.75, pl: 2, ml: '-1px', fontSize: '0.86rem', lineHeight: 1.4,
              borderLeft: '2px solid', borderColor: on ? 'primary.main' : 'transparent',
              color: on ? 'text.primary' : 'text.secondary', fontWeight: on ? 600 : 400, transition: 'color 0.2s, border-color 0.2s',
              '@media (hover: hover)': { '&:hover': { color: 'text.primary' } },
            }}>
              {h.text}
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
};

const Hero = ({ doc, spec, site }) => {
  const updated = formatUpdated(doc.updated);
  return (
    <Box sx={{ borderBottom: '1px solid', borderColor: 'divider', position: 'relative', overflow: 'hidden',
      background: `radial-gradient(ellipse 60% 120% at 0% 0%, ${alpha(spec.accent, spec.mode === 'dark' ? 0.12 : 0.07)}, transparent 70%)` }}>
      <Box sx={{ maxWidth: 1160, mx: 'auto', px: { xs: 2.5, md: 5 }, pt: { xs: 6, md: 10 }, pb: { xs: 5, md: 7 } }}>
        <Typography sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, color: 'primary.main', fontSize: '0.72rem', fontWeight: 700,
          letterSpacing: '0.2em', textTransform: 'uppercase', mb: 2, '& svg': { fontSize: 18 } }}>
          {ICONS[doc.id]} Legal
        </Typography>
        <Typography component="h1" sx={{
          fontFamily: spec.headingFont, fontWeight: spec.headingWeight, textTransform: spec.headingTransform, letterSpacing: spec.headingTracking,
          fontSize: spec.style === 'cinema' ? { xs: '3.4rem', md: '5.5rem' } : { xs: '2.4rem', md: '3.6rem' }, lineHeight: 1.02, textWrap: 'balance',
        }}>
          {doc.title}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 2, fontSize: '0.95rem' }}>
          {site.name}{updated ? ` \u00b7 Last updated ${updated}` : ''}
        </Typography>
      </Box>
    </Box>
  );
};

const NextDoc = ({ doc, link }) => (
  <ButtonBase component={RouterLink} to={link(`/${doc.id}`)} sx={{
    mt: 7, width: '100%', justifyContent: 'space-between', gap: 2, p: { xs: 2.5, md: 3 }, textAlign: 'left',
    border: '1px solid', borderColor: 'divider', borderRadius: 2, transition: 'border-color 0.25s, background-color 0.25s',
    '& .arrow': { transition: 'transform 0.3s ease' },
    '@media (hover: hover)': { '&:hover': { borderColor: 'primary.main', bgcolor: (t) => alpha(t.palette.primary.main, 0.04) }, '&:hover .arrow': { transform: 'translateX(4px)' } },
  }}>
    <Box>
      <Typography variant="caption" color="text.secondary" sx={{ letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 700 }}>Also read</Typography>
      <Typography sx={{ fontWeight: 600, fontSize: '1.1rem', mt: 0.25 }}>{doc.title}</Typography>
    </Box>
    <EastRounded className="arrow" color="primary" />
  </ButtonBase>
);

// /privacy and /terms: the organization's chosen template or custom text.
const LegalPage = ({ docId }) => {
  const spec = useTheme().site;
  const { site, link } = useSite();
  const doc = { id: docId, ...site.legal?.[docId] };
  const other = site.legal?.[OTHER[docId]];
  const outline = useLegalOutline(doc.body || '');
  usePageMeta(site, doc.enabled
    ? { title: doc.title, description: `${doc.title} for ${site.name}.` } : { title: 'Page not found' });

  useEffect(() => { window.scrollTo(0, 0); }, [docId]);

  if (!doc.enabled) return <SiteLayout><SiteStatusPage status="not-found" embedded /></SiteLayout>;
  return (
    <SiteLayout>
      <Hero doc={doc} spec={spec} site={site} />
      <Box sx={{ maxWidth: 1160, mx: 'auto', width: '100%', px: { xs: 2.5, md: 5 }, py: { xs: 5, md: 8 }, display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: outline.length > 2 ? '220px minmax(0, 720px)' : 'minmax(0, 720px)' }, gap: { md: 8 },
        justifyContent: outline.length > 2 ? 'start' : 'center' }}>
        {outline.length > 2 && <Box><Outline outline={outline} /></Box>}
        <Box component="article">
          <LegalText body={doc.body} />
          {other?.enabled && <NextDoc doc={{ id: OTHER[docId], ...other }} link={link} />}
        </Box>
      </Box>
    </SiteLayout>
  );
};

export default LegalPage;
