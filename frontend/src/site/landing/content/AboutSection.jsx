import { Box, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { PlaceOutlined } from '@mui/icons-material';
import { useSite } from '../../SiteContext';
import Section, { SectionTitle } from '../Section';
import Reveal from '../Reveal';
import { matColor, printShadow } from '../../themes';

// Portrait framing per theme: matted print, glowing edge, or plain crop.
const portraitFrame = (spec) => {
  if (spec.style === 'atelier') return { p: 1.5, bgcolor: matColor(spec), boxShadow: printShadow(spec), borderRadius: '4px' };
  if (spec.style === 'neon') return { borderRadius: `${spec.radius}px`, boxShadow: `0 0 0 1px ${alpha(spec.accent, 0.35)}, 0 0 40px ${alpha(spec.accent, 0.18)}` };
  if (spec.style === 'editorial') return { boxShadow: `18px 18px 0 ${alpha(spec.accent, 0.12)}` };
  return { borderRadius: `${spec.radius}px` };
};

const Portrait = ({ url, name, spec }) => (
  <Reveal sx={{ ...portraitFrame(spec), overflow: 'hidden' }}>
    <Box component="img" src={url} alt={`Portrait of ${name}`} loading="lazy"
      sx={{ display: 'block', width: '100%', aspectRatio: '4 / 5', objectFit: 'cover', borderRadius: spec.style === 'atelier' ? '2px' : 'inherit',
        filter: spec.style === 'cinema' ? 'grayscale(0.25) contrast(1.05)' : 'none' }} />
  </Reveal>
);

// Plain-text bio; blank lines separate paragraphs.
const Bio = ({ body, spec }) => body.split(/\n\s*\n/).filter(Boolean).map((paragraph, i) => (
  <Typography key={i} sx={{
    mb: 2.5, whiteSpace: 'pre-line', color: i === 0 ? 'text.primary' : 'text.secondary',
    fontSize: i === 0 && spec.style !== 'minimal' ? { xs: '1.15rem', md: '1.3rem' } : '1.02rem', lineHeight: 1.8,
    ...(i === 0 && (spec.style === 'editorial' || spec.style === 'atelier') && { fontFamily: spec.headingFont, fontSize: { xs: '1.35rem', md: '1.6rem' }, lineHeight: 1.5 }),
  }}>
    {paragraph}
  </Typography>
));

const AboutSection = () => {
  const spec = useTheme().site;
  const { site } = useSite();
  const about = site.settings.about;
  const portrait = about.show_portrait && site.portrait_url;

  return (
    <Section id="about" tone="tint">
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: portrait ? '5fr 7fr' : '1fr' }, gap: { xs: 5, md: 10 }, alignItems: 'center' }}>
        {portrait && <Box sx={{ maxWidth: { xs: 420, md: 'none' }, mx: { xs: 'auto', md: 0 }, width: '100%' }}><Portrait url={site.portrait_url} name={site.name} spec={spec} /></Box>}
        <Box sx={{ maxWidth: 720, mx: portrait ? 0 : 'auto' }}>
          <SectionTitle eyebrow={site.name} title={about.heading || 'About'} />
          <Reveal delay={120}>
            {about.body && <Bio body={about.body} spec={spec} />}
            {about.location && (
              <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, mt: 1, color: 'text.secondary' }}>
                <PlaceOutlined fontSize="small" color="primary" />
                <Typography variant="body2" fontWeight={600}>{about.location}</Typography>
              </Box>
            )}
          </Reveal>
        </Box>
      </Box>
    </Section>
  );
};

export default AboutSection;
