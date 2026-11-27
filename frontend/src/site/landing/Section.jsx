import { Box, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { HEADER_OFFSET } from '../layout/sections';
import Reveal from './Reveal';

// Small label above section titles, styled per theme.
const Eyebrow = ({ children, spec }) => (
  <Typography component="div" sx={{
    display: 'inline-flex', alignItems: 'center', gap: 1.25, mb: 1.5, color: 'primary.main',
    fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
    ...(spec.style === 'atelier' && { fontFamily: spec.headingFont, fontStyle: 'italic', letterSpacing: '0.04em', textTransform: 'none', fontSize: '1.1rem', fontWeight: 500 }),
    '&::before': spec.style === 'editorial' || spec.style === 'cinema'
      ? { content: '""', width: 28, height: '1px', bgcolor: 'currentColor' }
      : spec.style === 'neon' ? { content: '""', width: 6, height: 6, borderRadius: '50%', bgcolor: 'currentColor', boxShadow: `0 0 10px ${spec.accent}` } : {},
  }}>
    {children}
  </Typography>
);

export const SectionTitle = ({ eyebrow, title, subtitle, align = 'left', action }) => {
  const spec = useTheme().site;
  return (
    <Reveal sx={{ display: 'flex', alignItems: { md: 'flex-end' }, flexDirection: { xs: 'column', md: 'row' }, gap: 2,
      justifyContent: align === 'center' ? 'center' : 'space-between', textAlign: align, mb: { xs: 4, md: 6 } }}>
      <Box sx={{ maxWidth: 760, mx: align === 'center' ? 'auto' : 0 }}>
        {eyebrow && <Eyebrow spec={spec}>{eyebrow}</Eyebrow>}
        <Typography variant="h2" sx={{
          fontSize: spec.style === 'cinema' ? { xs: '2.8rem', md: '4.4rem' } : { xs: '2rem', md: '3rem' },
          lineHeight: spec.style === 'cinema' ? 0.95 : 1.1,
          ...(spec.style === 'neon' && { textShadow: `0 0 24px ${alpha(spec.accent, 0.25)}` }),
        }}>
          {title}
        </Typography>
        {subtitle && <Typography color="text.secondary" sx={{ mt: 1.5, fontSize: '1.05rem', lineHeight: 1.7 }}>{subtitle}</Typography>}
      </Box>
      {action}
    </Reveal>
  );
};

// Consistent outer spacing and anchor offset for landing sections.
const Section = ({ id, children, tone = 'default', sx }) => {
  const spec = useTheme().site;
  const tinted = tone === 'tint';
  return (
    <Box component="section" id={id} sx={{
      scrollMarginTop: HEADER_OFFSET, py: { xs: 8, md: spec.style === 'editorial' ? 14 : 12 },
      bgcolor: tinted ? (spec.mode === 'dark' ? alpha('#fff', 0.02) : alpha(spec.accent, 0.04)) : 'transparent',
      borderTop: spec.style === 'editorial' && !tinted ? '1px solid' : 'none', borderColor: 'divider',
      ...sx,
    }}>
      <Box sx={{ maxWidth: 1440, mx: 'auto', px: { xs: 2.5, md: 5 } }}>{children}</Box>
    </Box>
  );
};

export default Section;
