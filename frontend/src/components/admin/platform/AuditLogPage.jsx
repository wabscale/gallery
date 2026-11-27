import { useEffect, useState } from 'react';
import { Container, Box, Typography, TextField, MenuItem, Pagination, Alert, Tooltip, Chip } from '@mui/material';
import {
  AddCircleOutline, EditOutlined, DeleteOutline, CloudUpload, Link as LinkIcon, LinkOff, Visibility,
  SwapVert, Download, Language, Image as ImageIcon, History, Replay,
} from '@mui/icons-material';
import { platformAPI } from '../../../services/api';
import { PageHeader, ListShell, ListRow, Cell, SkeletonRows, EmptyState, InitialsAvatar } from '../common/DataList';
import { formatRelative, formatDateTime } from '../common/format';
import { IconTile } from '../details/fields';

const ACTIONS = {
  create: { verb: 'Created', icon: <AddCircleOutline />, color: 'primary' },
  update: { verb: 'Updated', icon: <EditOutlined />, color: 'primary' },
  delete: { verb: 'Deleted', icon: <DeleteOutline />, color: 'secondary' },
  delete_all: { verb: 'Deleted all photos in', icon: <DeleteOutline />, color: 'secondary' },
  upload: { verb: 'Uploaded a photo to', icon: <CloudUpload />, color: 'primary' },
  upload_asset: { verb: 'Uploaded branding for', icon: <ImageIcon />, color: 'primary' },
  delete_asset: { verb: 'Removed branding from', icon: <ImageIcon />, color: 'secondary' },
  update_visibility: { verb: 'Changed visibility of', icon: <Visibility />, color: 'primary' },
  reorder: { verb: 'Reordered', icon: <SwapVert />, color: 'primary' },
  download_request: { verb: 'Downloaded', icon: <Download />, color: 'primary' },
  add_domain: { verb: 'Added a domain to', icon: <Language />, color: 'primary' },
  remove_domain: { verb: 'Removed a domain from', icon: <Language />, color: 'secondary' },
  create_share_link: { verb: 'Created a client link for', icon: <LinkIcon />, color: 'primary' },
  revoke_share_link: { verb: 'Revoked the client link for', icon: <LinkOff />, color: 'secondary' },
  reopen_selection: { verb: 'Reopened a client selection in', icon: <Replay />, color: 'primary' },
  delete_selection: { verb: 'Deleted a client selection in', icon: <DeleteOutline />, color: 'secondary' },
};

const RESOURCES = { gallery: 'gallery', image: 'photo', admin: 'user', organization: 'organization', inquiry: 'inquiry' };

export const describeAction = (log) => {
  const meta = ACTIONS[log.action] || { verb: log.action.replace(/_/g, ' '), icon: <History />, color: 'primary' };
  const noun = RESOURCES[log.resource_type] || log.resource_type;
  const target = log.resource_id ? `${noun} #${log.resource_id}` : noun;
  return { ...meta, text: `${meta.verb} ${target}` };
};

const TEMPLATE = { xs: '36px minmax(0, 1fr) auto', md: '36px minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) 120px' };

const LogRow = ({ log }) => {
  const { icon, color, text } = describeAction(log);
  return (
    <ListRow template={TEMPLATE}>
      <IconTile icon={icon} color={color} size={32} />
      <Cell>
        <Typography variant="body2" fontWeight={600} noWrap>{text}</Typography>
        <Typography variant="caption" color="text.secondary" noWrap component="div" sx={{ display: { md: 'none' } }}>
          {log.username || 'Deleted user'}{log.organization_name ? ` · ${log.organization_name}` : ''}
        </Typography>
      </Cell>
      <Cell hideBelow="md">
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
          <InitialsAvatar name={log.username || '?'} size={24} />
          <Typography variant="body2" noWrap>{log.username || 'Deleted user'}</Typography>
        </Box>
      </Cell>
      <Cell hideBelow="md">
        {log.organization_name
          ? <Chip label={log.organization_name} size="small" variant="outlined" sx={{ maxWidth: '100%', height: 22 }} />
          : <Typography variant="body2" color="text.disabled">Platform</Typography>}
      </Cell>
      <Cell align="right">
        <Tooltip title={formatDateTime(log.created_at)} placement="top-end">
          <Typography variant="caption" color="text.secondary" noWrap>{formatRelative(log.created_at)}</Typography>
        </Tooltip>
      </Cell>
    </ListRow>
  );
};

const useAuditLog = (page, orgId) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    setData(null);
    platformAPI.auditLogs(page, orgId).then((r) => setData(r.data)).catch(() => setError('Failed to load audit log'));
  }, [page, orgId]);
  return { data, error };
};

const AuditLogPage = () => {
  const [page, setPage] = useState(1);
  const [orgId, setOrgId] = useState('');
  const [orgs, setOrgs] = useState([]);
  const { data, error } = useAuditLog(page, orgId);

  useEffect(() => { platformAPI.listOrgs().then((r) => setOrgs(r.data)).catch(() => {}); }, []);

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2.5, sm: 4 } }}>
      <PageHeader title="Audit log" subtitle={data ? `${data.total.toLocaleString()} recorded admin actions` : ' '}
        action={(
          <TextField select size="small" label="Organization" value={orgId} sx={{ minWidth: 200 }}
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
            onChange={(e) => { setOrgId(e.target.value); setPage(1); }}>
            <MenuItem value="">All organizations</MenuItem>
            {orgs.map((o) => <MenuItem key={o.id} value={o.id}>{o.name}</MenuItem>)}
          </TextField>
        )} />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <ListShell>
        {!data && <SkeletonRows count={8} />}
        {data && data.logs.length === 0 && <EmptyState icon={<History />} title="No activity yet" subtitle="Admin actions will appear here as they happen." />}
        {data?.logs.map((log) => <LogRow key={log.id} log={log} />)}
      </ListShell>
      {data?.pages > 1 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
          <Pagination count={data.pages} page={page} onChange={(_, p) => setPage(p)} color="primary" shape="rounded" />
        </Box>
      )}
    </Container>
  );
};

export default AuditLogPage;
