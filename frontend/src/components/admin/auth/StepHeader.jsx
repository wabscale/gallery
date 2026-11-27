import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';

// Icon badge, title and supporting text at the top of each sign-in step.
const StepHeader = ({ icon, title, subtitle, progress }) => (
  <Box sx={{ mb: 3.5 }}>
    {progress && (
      <Box sx={{ display: 'flex', gap: 0.75, mb: 3 }} aria-label={`Step ${progress.step} of ${progress.total}`}>
        {Array.from({ length: progress.total }, (_, i) => (
          <Box key={i} sx={{ height: 4, flex: 1, borderRadius: 2, bgcolor: i < progress.step ? 'primary.main' : 'divider', transition: 'background-color 0.3s' }} />
        ))}
      </Box>
    )}
    <Box sx={{
      width: 52, height: 52, borderRadius: 2.5, mb: 2.5, display: 'grid', placeItems: 'center', color: 'primary.main',
      bgcolor: (t) => alpha(t.palette.primary.main, 0.12), border: '1px solid', borderColor: (t) => alpha(t.palette.primary.main, 0.3),
      '& svg': { fontSize: 26 },
    }}>
      {icon}
    </Box>
    <Typography variant="h4" component="h1" sx={{ fontSize: { xs: '1.6rem', sm: '1.85rem' } }}>{title}</Typography>
    {subtitle && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75, lineHeight: 1.6 }}>{subtitle}</Typography>}
  </Box>
);

export default StepHeader;
