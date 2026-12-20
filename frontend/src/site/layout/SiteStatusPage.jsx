import { Box, Button, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ArrowBackRounded } from '@mui/icons-material';
import { Link as RouterLink } from 'react-router';
import { useSite } from '../SiteContext';
import { usePageMeta } from '../meta/usePageMeta';

const COPY = {
  missing: {
    code: '404',
    title: 'Site not found',
    body: 'There is no gallery site at this address. Check the link, or contact the person who shared it with you.',
  },
  inactive: {
    code: 'Paused',
    title: 'This site is currently unavailable',
    body: 'The owner has temporarily taken this site offline. Please check back again soon.',
  },
  'not-found': {
    code: '404',
    title: 'Page not found',
    body: 'The page you are looking for has moved, been removed, or never existed.',
  },
};

// Error and availability states. Full page when no site data is available
// (missing/inactive), or embedded inside the site layout for in-site 404s.
const SiteStatusPage = ({ status, embedded = false }) => {
  const theme = useTheme();
  const spec = theme.site;
  const { link, site } = useSite();
  const copy = COPY[status] || COPY['not-found'];
  usePageMeta(site, { title: status === 'inactive' ? undefined : copy.title, description: copy.body });

  return (
    <Box sx={{
      flex: 1, minHeight: embedded ? '60vh' : '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      px: 3, py: 8, textAlign: 'center', position: 'relative', overflow: 'hidden',
      background: embedded ? 'none' : `radial-gradient(circle at 50% 35%, ${alpha(spec.accent, 0.14)}, transparent 60%)`,
    }}>
      <Box sx={{ position: 'relative', maxWidth: 520 }}>
        <Typography aria-hidden sx={{
          fontFamily: spec.headingFont, fontWeight: spec.headingWeight, textTransform: spec.headingTransform,
          fontSize: { xs: '5rem', md: '8rem' }, lineHeight: 0.9, letterSpacing: '-0.04em', mb: 3,
          color: 'transparent', WebkitTextStroke: `1px ${alpha(theme.palette.text.primary, 0.35)}`,
        }}>
          {copy.code}
        </Typography>
        <Typography variant="h4" component="h1" sx={{ fontSize: { xs: '1.6rem', md: '2.2rem' }, mb: 1.5 }}>{copy.title}</Typography>
        <Typography color="text.secondary" sx={{ mb: 4, lineHeight: 1.7 }}>{copy.body}</Typography>
        {status === 'not-found' && (
          <Button variant="outlined" startIcon={<ArrowBackRounded />} component={RouterLink} to={link('/')} size="large">Back to home</Button>
        )}
      </Box>
    </Box>
  );
};

export default SiteStatusPage;
