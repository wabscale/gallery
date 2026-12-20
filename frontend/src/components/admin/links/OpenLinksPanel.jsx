import { useState } from 'react';
import { Box, Button, Chip, Collapse, Paper, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { MarkEmailRead, LinkOutlined, HourglassBottom } from '@mui/icons-material';
import { accessLabel, formatUntil, purposeLabel } from './linkFormat';
import { formatDateTime } from '../common/format';

const PurposeChip = ({ purpose }) => (
  <Chip size="small" label={purposeLabel(purpose)} color={purpose === 'reset' ? 'warning' : 'primary'} variant="outlined"
    sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700, minWidth: 56 }} />
);

const Meta = ({ link }) => (
  <Typography variant="caption" color="text.secondary" component="div" noWrap>
    {link.purpose === 'reset' ? `Account ${link.username}` : accessLabel(link)}
    {link.created_by ? ` · by ${link.created_by}` : ''}
  </Typography>
);

const LinkRow = ({ link, onRevoke }) => {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const revoke = async () => {
    setBusy(true);
    await onRevoke(link).finally(() => setBusy(false));
  };
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.25, borderTop: '1px solid', borderColor: 'divider', flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
      <PurposeChip purpose={link.purpose} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={600} noWrap>{link.email}</Typography>
        <Meta link={link} />
      </Box>
      {link.emailed && <Tooltip title="Emailed to them"><MarkEmailRead fontSize="small" color="success" /></Tooltip>}
      <Tooltip title={`Expires ${formatDateTime(link.expires_at)}`}>
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: 'text.secondary', whiteSpace: 'nowrap' }}>
          <HourglassBottom sx={{ fontSize: 15 }} /><Typography variant="caption">{formatUntil(link.expires_at)}</Typography>
        </Box>
      </Tooltip>
      {confirming ? (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Button size="small" onClick={() => setConfirming(false)} disabled={busy}>Keep</Button>
          <Button size="small" color="error" variant="contained" onClick={revoke} disabled={busy}>Revoke</Button>
        </Box>
      ) : <Button size="small" color="error" onClick={() => setConfirming(true)}>Revoke</Button>}
    </Box>
  );
};

// Setup links that are still waiting to be used. Hidden when there are none.
const OpenLinksPanel = ({ links, onRevoke }) => (
  <Collapse in={links.length > 0} unmountOnExit>
    <Paper sx={{ mb: 2.5, borderRadius: 2, overflow: 'hidden', border: '1px solid', borderColor: (t) => alpha(t.palette.primary.main, 0.2) }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 1.25, bgcolor: (t) => alpha(t.palette.primary.main, 0.05) }}>
        <LinkOutlined fontSize="small" color="primary" />
        <Typography variant="subtitle2" fontWeight={700}>Waiting for setup</Typography>
        <Typography variant="caption" color="text.secondary">{links.length} open {links.length === 1 ? 'link' : 'links'} · each works once</Typography>
      </Box>
      {links.map((link) => <LinkRow key={link.id} link={link} onRevoke={onRevoke} />)}
    </Paper>
  </Collapse>
);

export default OpenLinksPanel;
