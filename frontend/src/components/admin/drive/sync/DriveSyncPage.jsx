import { useState } from 'react';
import { Container, Box, Alert, Skeleton, Link, Collapse } from '@mui/material';
import { useAuth } from '../../../../hooks/useAuth';
import { PageHeader } from '../../common/DataList';
import { useDriveSync } from './useDriveSync';
import { shouldShowPipeline } from './syncFormat';
import ConnectView from './ConnectView';
import SourceCard from './SourceCard';
import SyncPipeline from './SyncPipeline';
import SyncedFolders from './SyncedFolders';
import IgnoredFolders from './IgnoredFolders';
import SyncSettingsCard from './SyncSettingsCard';
import SyncHistory from './SyncHistory';

const LoadingState = () => (
  <Box sx={{ display: 'grid', gap: 3 }}>
    <Skeleton variant="rounded" height={160} sx={{ borderRadius: 3 }} />
    <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '1fr 380px' } }}>
      <Skeleton variant="rounded" height={320} sx={{ borderRadius: 3 }} />
      <Skeleton variant="rounded" height={320} sx={{ borderRadius: 3 }} />
    </Box>
  </Box>
);

const NotEnabled = ({ isSuperAdmin, accountEmail }) => (
  <Alert severity="info" sx={{ mb: 3 }}>
    Drive sync needs a connected Google account with Drive access{accountEmail ? ` (${accountEmail} has not granted it yet)` : ''}.
    A super admin can connect or reconnect it under Platform &gt; System.
    {isSuperAdmin && <> <Link href="/admin/platform/system">Open Platform &gt; System</Link></>}
  </Alert>
);

const ConnectedView = ({ data, actions, busy, canManage }) => {
  const [dismissed, setDismissed] = useState(null);
  const showPipeline = shouldShowPipeline(data.run, data.source, dismissed);
  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <SourceCard data={data} actions={actions} busy={busy} canManage={canManage} />
      <Collapse in={showPipeline} unmountOnExit>
        {data.run && <SyncPipeline run={data.run} onDismiss={() => setDismissed(data.run.id)} />}
      </Collapse>
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 400px' }, alignItems: 'start' }}>
        <Box sx={{ display: 'grid', gap: 3, minWidth: 0 }}>
          <SyncedFolders folders={data.folders} canManage={canManage} busy={busy} onIgnore={(id) => actions.ignoreFolder(id).catch(() => {})} />
          <IgnoredFolders folders={data.folders} canManage={canManage} busy={busy} onAllow={(id) => actions.allowFolder(id).catch(() => {})} />
        </Box>
        <Box sx={{ display: 'grid', gap: 3, minWidth: 0 }}>
          <SyncSettingsCard data={data} actions={actions} busy={busy} canManage={canManage} />
          <SyncHistory history={data.history} />
        </Box>
      </Box>
    </Box>
  );
};

// Organization-wide Google Drive sync: one folder, a private gallery per subfolder.
const DriveSyncPage = () => {
  const { user } = useAuth();
  const { data, error, setError, busy, actions } = useDriveSync();
  const canManage = !!user?.is_org_admin;
  const connected = !!data?.source;

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2.5, sm: 4 } }}>
      <PageHeader title="Drive sync"
        subtitle={connected ? 'Folders in your Google Drive become private galleries automatically'
          : 'Connect one Google Drive folder and every folder inside it becomes a gallery'} />
      {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError('')}>{error}</Alert>}
      {!data ? <LoadingState /> : (
        <>
          {!data.drive_enabled && <NotEnabled isSuperAdmin={user?.is_super_admin} accountEmail={data.account_email} />}
          {connected
            ? <ConnectedView data={data} actions={actions} busy={busy} canManage={canManage} />
            : <ConnectView data={data} actions={actions} busy={busy} canManage={canManage} />}
        </>
      )}
    </Container>
  );
};

export default DriveSyncPage;
