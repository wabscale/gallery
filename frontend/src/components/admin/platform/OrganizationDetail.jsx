import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router';
import { Container, Tabs, Tab, Box, Alert, Skeleton, Button, Snackbar } from '@mui/material';
import { Insights, Tune, Language, Brush, Groups, WarningAmber, SearchOff, ArrowBack } from '@mui/icons-material';
import { platformAPI } from '../../../services/api';
import { useAdminOrg } from '../../../hooks/useAdminOrg';
import { useIsMobile } from '../../../hooks/useIsMobile';
import { ListShell, EmptyState } from '../common/DataList';
import DetailHeader from './detail/DetailHeader';
import OverviewTab from './detail/OverviewTab';
import SettingsTab from './detail/SettingsTab';
import DomainsTab from './detail/DomainsTab';
import BrandingTab from './detail/BrandingTab';
import MembersTab from './detail/MembersTab';
import DangerTab from './detail/DangerTab';

const TABS = [
  { value: 'overview', label: 'Overview', icon: <Insights /> },
  { value: 'settings', label: 'Settings', icon: <Tune /> },
  { value: 'domains', label: 'Domains', icon: <Language /> },
  { value: 'branding', label: 'Branding', icon: <Brush /> },
  { value: 'members', label: 'Members', icon: <Groups /> },
  { value: 'danger', label: 'Danger zone', icon: <WarningAmber /> },
];

const tabSx = {
  mb: { xs: 2, sm: 3 }, minHeight: 44, borderBottom: '1px solid', borderColor: 'divider',
  '& .MuiTab-root': { minHeight: 44, textTransform: 'none', fontWeight: 600, fontSize: '0.9rem', px: { xs: 1.5, sm: 2.25 } },
  '& .MuiTab-iconWrapper': { display: { xs: 'none', sm: 'inline-flex' }, fontSize: 20 },
  '& .MuiTabs-indicator': { height: 3, borderRadius: '3px 3px 0 0' },
};

const useOrganization = (id) => {
  const [org, setOrg] = useState(null);
  const [status, setStatus] = useState('loading');
  const reload = useCallback(async () => {
    try {
      const response = await platformAPI.getOrg(id);
      setOrg(response.data);
      setStatus('ready');
    } catch (err) {
      setStatus(err.response?.status === 404 ? 'missing' : 'error');
    }
  }, [id]);
  useEffect(() => { reload(); }, [reload]);
  return { org, setOrg, status, reload };
};

const Loading = () => (
  <>
    <Skeleton width={140} height={32} sx={{ mb: 1.5 }} />
    <Skeleton variant="rounded" height={150} sx={{ mb: 3 }} />
    <Skeleton variant="rounded" height={44} sx={{ mb: 3, maxWidth: 720 }} />
    <Skeleton variant="rounded" height={320} />
  </>
);

const NotFound = () => {
  const navigate = useNavigate();
  return (
    <ListShell>
      <EmptyState icon={<SearchOff />} title="Organization not found" subtitle="It may have been deleted."
        action={<Button variant="outlined" startIcon={<ArrowBack />} onClick={() => navigate('/admin/platform/organizations')}>Back to organizations</Button>} />
    </ListShell>
  );
};

const TabPanel = ({ active, children }) => <Box role="tabpanel" sx={{ display: active ? 'block' : 'none' }}>{children}</Box>;

const OrganizationDetail = () => {
  const { id } = useParams();
  const { org, setOrg, status, reload } = useOrganization(id);
  const { refresh } = useAdminOrg();
  const isMobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const [toast, setToast] = useState('');
  const tab = TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'overview';

  // Merge the update response but keep the member list getOrg provides.
  const replace = (data) => setOrg((prev) => ({ ...prev, ...data, members: prev.members }));
  const update = async (data) => {
    const response = await platformAPI.updateOrg(org.id, data);
    replace(response.data);
    refresh();
    setToast('Organization updated');
  };

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2.5, sm: 4 } }}>
      {status === 'loading' && <Loading />}
      {status === 'missing' && <NotFound />}
      {status === 'error' && <Alert severity="error">Failed to load organization</Alert>}
      {org && status === 'ready' && (
        <>
          <DetailHeader org={org} onUpdate={update} />
          <Tabs value={tab} onChange={(_, v) => setParams({ tab: v }, { replace: true })} variant={isMobile ? 'scrollable' : 'standard'} scrollButtons={false} sx={tabSx}>
            {TABS.map((t) => (
              <Tab key={t.value} value={t.value} icon={t.icon} iconPosition="start" label={t.label}
                sx={t.value === 'danger' ? { color: 'error.main', '&.Mui-selected': { color: 'error.main' } } : undefined} />
            ))}
          </Tabs>
          <TabPanel active={tab === 'overview'}><OverviewTab org={org} active={tab === 'overview'} /></TabPanel>
          <TabPanel active={tab === 'settings'}><SettingsTab org={org} onUpdate={update} /></TabPanel>
          <TabPanel active={tab === 'domains'}><DomainsTab org={org} onReplace={replace} /></TabPanel>
          <TabPanel active={tab === 'branding'}><BrandingTab org={org} onReload={async () => { await reload(); refresh(); }} /></TabPanel>
          <TabPanel active={tab === 'members'}><MembersTab org={org} onReload={reload} /></TabPanel>
          <TabPanel active={tab === 'danger'}><DangerTab org={org} /></TabPanel>
        </>
      )}
      <Snackbar open={!!toast} autoHideDuration={2200} onClose={() => setToast('')} message={toast} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} />
    </Container>
  );
};

export default OrganizationDetail;
