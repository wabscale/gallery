import { useEffect, useState } from 'react';
import { Box, Typography, Alert } from '@mui/material';
import { platformAPI } from '../../../../services/api';
import { RangeToggle } from '../../charts';
import OrgAnalyticsView from '../../dashboard/OrgAnalyticsView';

const OverviewTab = ({ org, active }) => {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!active) return undefined;
    let cancelled = false;
    setError('');
    platformAPI.orgAnalytics(org.id, days)
      .then((r) => !cancelled && setData(r.data))
      .catch(() => !cancelled && setError('Failed to load analytics'));
    return () => { cancelled = true; };
  }, [org.id, days, active]);

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <Typography variant="body2" color="text.secondary">Traffic and content for {org.name}, last {days} days</Typography>
        <RangeToggle value={days} onChange={setDays} />
      </Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <OrgAnalyticsView data={data} loading={!data || data.days !== days} days={days} />
    </Box>
  );
};

export default OverviewTab;
