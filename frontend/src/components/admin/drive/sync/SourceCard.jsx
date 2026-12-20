import { useState } from 'react';
import { Box, Typography, Button, IconButton, Menu, MenuItem, ListItemIcon, Alert, Link, Tooltip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { SyncRounded, PauseRounded, PlayArrowRounded, MoreVert, LinkOffRounded, OpenInNew } from '@mui/icons-material';
import { DriveMark } from '../DriveFolderField';
import { formatRelative, formatDateTime, serverTime } from '../../common/format';
import { PulseDot } from './shared';
import { intervalLabel, isRunActive } from './syncFormat';
import DisconnectDialog from './DisconnectDialog';

const Fact = ({ label, value, title }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
    <Tooltip title={title || ''}><Typography variant="body2" fontWeight={600} noWrap>{value}</Typography></Tooltip>
  </Box>
);

const nextCheckText = (source, syncing) => {
  if (syncing) return 'Syncing now';
  if (!source.enabled) return 'Paused';
  if (!source.next_check_at) return 'Soon';
  const ms = serverTime(source.next_check_at) - Date.now();
  return ms <= 60000 ? 'Within a minute' : `In ${Math.round(ms / 60000)} min`;
};

const StatusLine = ({ source, syncing }) => {
  const color = source.last_error ? 'warning' : syncing ? 'primary' : 'success';
  const label = syncing ? 'Syncing' : source.enabled ? 'Watching for new photos' : 'Paused';
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, color: `${color}.main` }}>
      <PulseDot color={color} live={source.enabled || syncing} />
      <Typography variant="caption" fontWeight={700} sx={{ letterSpacing: '0.06em', textTransform: 'uppercase' }}>{label}</Typography>
    </Box>
  );
};

const SourceActions = ({ source, syncing, busy, actions, onDisconnect }) => {
  const [anchor, setAnchor] = useState(null);
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexShrink: 0 }}>
      <Button variant="contained" startIcon={<SyncRounded sx={syncing ? { animation: 'spin 1.2s linear infinite', '@keyframes spin': { to: { transform: 'rotate(360deg)' } } } : undefined} />}
        disabled={syncing || busy === 'sync'} onClick={() => actions.syncNow().catch(() => {})}>
        {syncing ? 'Syncing' : 'Sync now'}
      </Button>
      <Tooltip title={source.enabled ? 'Pause automatic checks' : 'Resume automatic checks'}>
        <span>
          <IconButton disabled={busy === 'update'} onClick={() => actions.update({ enabled: !source.enabled }).catch(() => {})}
            aria-label={source.enabled ? 'Pause' : 'Resume'} sx={{ border: '1px solid', borderColor: 'divider' }}>
            {source.enabled ? <PauseRounded /> : <PlayArrowRounded />}
          </IconButton>
        </span>
      </Tooltip>
      <IconButton aria-label="More" onClick={(e) => setAnchor(e.currentTarget)}><MoreVert /></IconButton>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem component="a" href={source.folder_url} target="_blank" rel="noopener" onClick={() => setAnchor(null)}>
          <ListItemIcon><OpenInNew fontSize="small" /></ListItemIcon>Open in Google Drive
        </MenuItem>
        <MenuItem onClick={() => { setAnchor(null); onDisconnect(); }} sx={{ color: 'error.main' }}>
          <ListItemIcon><LinkOffRounded fontSize="small" color="error" /></ListItemIcon>Disconnect folder
        </MenuItem>
      </Menu>
    </Box>
  );
};

// The watched folder: live status, schedule and controls.
const SourceCard = ({ data, actions, busy, canManage }) => {
  const { source } = data;
  const syncing = isRunActive(data.run);
  const [confirm, setConfirm] = useState(false);
  return (
    <Box sx={{
      position: 'relative', overflow: 'hidden', borderRadius: 3, p: { xs: 2, sm: 2.5 }, border: '1px solid',
      borderColor: (t) => alpha(t.palette.primary.main, 0.2), bgcolor: 'background.paper',
      backgroundImage: (t) => `linear-gradient(120deg, ${alpha(t.palette.primary.main, 0.08)}, transparent 55%)`,
    }}>
      <Box sx={{ display: 'flex', gap: 2, alignItems: { xs: 'flex-start', md: 'center' }, flexDirection: { xs: 'column', md: 'row' } }}>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flex: 1, minWidth: 0 }}>
          <Box sx={{ display: 'flex', p: 1.5, borderRadius: 2.5, bgcolor: 'background.default', border: '1px solid', borderColor: 'divider' }}>
            <DriveMark size={30} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <StatusLine source={source} syncing={syncing} />
            <Link href={source.folder_url} target="_blank" rel="noopener" underline="hover" color="inherit"
              sx={{ display: 'block', fontSize: { xs: '1.2rem', sm: '1.4rem' }, fontWeight: 700, lineHeight: 1.25 }} noWrap>
              {source.folder_name}
            </Link>
          </Box>
        </Box>
        {canManage && <SourceActions source={source} syncing={syncing} busy={busy} actions={actions} onDisconnect={() => setConfirm(true)} />}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' }, gap: 2, mt: 2.5, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
        <Fact label="Last checked" value={source.last_checked_at ? formatRelative(source.last_checked_at) : 'Not yet'} title={source.last_checked_at && formatDateTime(source.last_checked_at)} />
        <Fact label="Next check" value={nextCheckText(source, syncing)} />
        <Fact label="Schedule" value={intervalLabel(source.interval_minutes)} />
        <Fact label="Connected" value={formatRelative(source.created_at)} title={formatDateTime(source.created_at)} />
      </Box>
      {source.last_error && <Alert severity="warning" sx={{ mt: 2 }}>{source.last_error}</Alert>}
      <DisconnectDialog open={confirm} folderName={source.folder_name} busy={busy === 'disconnect'} onClose={() => setConfirm(false)}
        onConfirm={() => actions.disconnect().then(() => setConfirm(false)).catch(() => {})} />
    </Box>
  );
};

export default SourceCard;
