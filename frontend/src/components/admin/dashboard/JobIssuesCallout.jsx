import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router';
import { Box, Button, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ErrorOutline, ArrowForward } from '@mui/icons-material';
import { jobsAPI } from '../../../services/api';

// Surfaces background failures (processing, archives, email) on the dashboard.
const JobIssuesCallout = () => {
  const [summary, setSummary] = useState(null);
  useEffect(() => {
    jobsAPI.list({ status: 'issues', limit: 1 }).then((r) => setSummary(r.data.summary));
  }, []);
  const failed = summary?.failed_24h || 0;
  const skipped = summary?.skipped_24h || 0;
  if (!failed && !skipped) return null;
  const parts = [failed && `${failed} failed ${failed === 1 ? 'job' : 'jobs'}`, skipped && `${skipped} unsent ${skipped === 1 ? 'email' : 'emails'}`].filter(Boolean);
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', p: 1.75, pl: 2, mb: 2, borderRadius: 2, border: '1px solid',
      borderColor: (t) => alpha(t.palette.error.main, 0.4), bgcolor: (t) => alpha(t.palette.error.main, 0.07) }}>
      <ErrorOutline color="error" />
      <Typography variant="body2" sx={{ flex: '1 1 220px' }}>
        <strong>{parts.join(' and ')}</strong> in the last 24 hours
      </Typography>
      <Button size="small" variant="outlined" color="error" component={RouterLink} to="/admin/activity" endIcon={<ArrowForward />}>View activity</Button>
    </Box>
  );
};

export default JobIssuesCallout;
