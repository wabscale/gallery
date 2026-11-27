import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { Container, Box, Typography, Button, Alert } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { OpenInNew, Add, Palette, Inbox, Groups, ArrowForward } from '@mui/icons-material';
import { orgAPI, absoluteUrl } from '../../../services/api';
import { useAuth } from '../../../hooks/useAuth';
import { useAdminOrg } from '../../../hooks/useAdminOrg';
import { RangeToggle } from '../charts';
import { ListShell } from '../common/DataList';
import JobIssuesCallout from './JobIssuesCallout';
import OrgAnalyticsView from './OrgAnalyticsView';

const RANGE_KEY = 'adminDashboardRange';

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

const siteUrl = (org) => absoluteUrl(org.primary_domain ? `https://${org.primary_domain}` : `/o/${org.slug}`);

const useAnalytics = (days) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    setLoading(true);
    orgAPI.analytics(days)
      .then((response) => { setData(response.data); setError(''); })
      .catch((err) => setError(err.response?.data?.error || 'Failed to load analytics'))
      .finally(() => setLoading(false));
  }, [days]);
  return { data, loading, error };
};

const Header = ({ org, user, days, onDays }) => (
  <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', md: 'flex-end' }, justifyContent: 'space-between', flexDirection: { xs: 'column', md: 'row' }, gap: 2, mb: { xs: 2.5, sm: 3 } }}>
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="overline" color="primary.main" sx={{ fontWeight: 700 }}>{org.name}</Typography>
      <Typography variant="h4" sx={{ fontSize: { xs: '1.75rem', sm: '2.125rem' } }}>{greeting()}, {user.username}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Here is how your site is doing.</Typography>
    </Box>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
      <RangeToggle value={days} onChange={onDays} />
      <Button variant="outlined" startIcon={<OpenInNew />} href={siteUrl(org)} target="_blank" rel="noopener noreferrer">View site</Button>
    </Box>
  </Box>
);

const QuickAction = ({ icon, title, subtitle, onClick }) => (
  <ListShell sx={{ height: '100%' }}>
    <Box component="button" onClick={onClick} sx={{
      all: 'unset', boxSizing: 'border-box', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1.5, width: '100%', height: '100%', p: 2,
      transition: 'background-color 0.2s', '&:hover': { bgcolor: (t) => alpha(t.palette.primary.main, 0.05) },
      '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
    }}>
      <Box sx={{ color: 'primary.main', display: 'flex' }}>{icon}</Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={700}>{title}</Typography>
        <Typography variant="caption" color="text.secondary">{subtitle}</Typography>
      </Box>
      <ArrowForward fontSize="small" sx={{ color: 'text.disabled' }} />
    </Box>
  </ListShell>
);

const QuickActions = ({ isOrgAdmin }) => {
  const navigate = useNavigate();
  const actions = [
    { icon: <Add />, title: 'New gallery', subtitle: 'Create and upload photos', to: '/admin/galleries?new=1' },
    isOrgAdmin && { icon: <Palette />, title: 'Customize site', subtitle: 'Theme, banner and portfolio', to: '/admin/site' },
    { icon: <Inbox />, title: 'Inquiries', subtitle: 'Messages from your contact form', to: '/admin/inquiries' },
    { icon: <Groups />, title: 'Team', subtitle: 'People who manage this site', to: '/admin/team' },
  ].filter(Boolean);
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: `repeat(${actions.length}, 1fr)` }, gap: 2, mb: { xs: 2, sm: 2.5 } }}>
      {actions.map((a) => <QuickAction key={a.title} {...a} onClick={() => navigate(a.to)} />)}
    </Box>
  );
};

const OrgDashboard = () => {
  const { user } = useAuth();
  const { org } = useAdminOrg();
  const [days, setDays] = useState(() => Number(localStorage.getItem(RANGE_KEY)) || 30);
  const { data, loading, error } = useAnalytics(days);

  const changeDays = (value) => {
    localStorage.setItem(RANGE_KEY, String(value));
    setDays(value);
  };

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2.5, sm: 4 } }}>
      <Header org={org} user={user} days={days} onDays={changeDays} />
      <QuickActions isOrgAdmin={user.is_org_admin} />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <JobIssuesCallout />
      <OrgAnalyticsView data={data} loading={loading} days={days}
        galleryHref={(g) => `/admin/galleries/${g.id}`} inquiriesHref="/admin/inquiries" />
    </Container>
  );
};

export default OrgDashboard;
