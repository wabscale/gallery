import { Box, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useSite } from '../../SiteContext';
import { scrollToAnchor } from '../../layout/sections';
import Section, { SectionTitle } from '../Section';
import Reveal from '../Reveal';

const cardSx = (spec) => {
  const base = { height: '100%', p: { xs: 3, md: 4 }, display: 'flex', flexDirection: 'column', gap: 1.5, transition: 'transform 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease' };
  if (spec.style === 'neon') {
    return { ...base, borderRadius: `${spec.radius}px`, bgcolor: alpha(spec.paper, 0.7), border: `1px solid ${alpha(spec.accent, 0.18)}`, backdropFilter: 'blur(8px)',
      '@media (hover: hover)': { '&:hover': { borderColor: alpha(spec.accent, 0.6), boxShadow: `0 0 30px ${alpha(spec.accent, 0.15)}`, transform: 'translateY(-4px)' } } };
  }
  if (spec.style === 'editorial' || spec.style === 'cinema') {
    return { ...base, px: 0, borderTop: '1px solid', borderColor: spec.style === 'cinema' ? alpha(spec.accent, 0.5) : 'text.primary' };
  }
  if (spec.style === 'atelier') {
    return { ...base, borderRadius: `${spec.radius}px`, bgcolor: spec.paper, boxShadow: spec.mode === 'dark' ? '0 20px 40px -28px rgba(0,0,0,0.7)' : '0 20px 40px -28px rgba(59,47,42,0.35)' };
  }
  return { ...base, border: '1px solid', borderColor: 'divider', borderRadius: `${spec.radius}px` };
};

const ServiceCard = ({ service, index, spec, canEnquire }) => (
  <Box sx={cardSx(spec)}>
    <Typography sx={{ fontFamily: spec.headingFont, color: 'primary.main', fontSize: spec.style === 'cinema' ? '1.6rem' : '0.85rem', fontWeight: 700, letterSpacing: spec.style === 'cinema' ? '0.06em' : '0.16em' }}>
      {String(index + 1).padStart(2, '0')}
    </Typography>
    <Typography variant="h4" sx={{ fontSize: spec.style === 'cinema' ? '2.2rem' : { xs: '1.45rem', md: '1.65rem' }, lineHeight: 1.2 }}>{service.title}</Typography>
    {service.description && <Typography color="text.secondary" sx={{ lineHeight: 1.75, whiteSpace: 'pre-line', flex: 1 }}>{service.description}</Typography>}
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, pt: 1 }}>
      {service.price ? <Typography fontWeight={700} sx={{ fontSize: '1.05rem' }}>{service.price}</Typography> : <span />}
      {canEnquire && (
        <Typography component="button" onClick={() => scrollToAnchor('contact')}
          sx={{ border: 0, bgcolor: 'transparent', p: 0, cursor: 'pointer', color: 'primary.main', font: 'inherit', fontWeight: 700, fontSize: '0.85rem',
            '&:hover, &:focus-visible': { textDecoration: 'underline' } }}>
          Enquire
        </Typography>
      )}
    </Box>
  </Box>
);

const ServicesSection = () => {
  const spec = useTheme().site;
  const { site } = useSite();
  const { services, contact } = site.settings;
  const columns = services.length === 1 ? 1 : services.length % 3 === 0 || services.length > 4 ? 3 : 2;

  return (
    <Section id="services">
      <SectionTitle eyebrow="What I offer" title="Services" />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: `repeat(${Math.min(2, columns)}, 1fr)`, md: `repeat(${columns}, 1fr)` }, gap: { xs: 2.5, md: 4 } }}>
        {services.map((service, i) => (
          <Reveal key={`${service.title}-${i}`} delay={(i % 3) * 90}>
            <ServiceCard service={service} index={i} spec={spec} canEnquire={contact.enabled} />
          </Reveal>
        ))}
      </Box>
    </Section>
  );
};

export default ServicesSection;
