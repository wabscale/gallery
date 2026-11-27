import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Box, Typography, TextField, Button, Alert, List, ListItem, ListItemIcon, ListItemText } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { WarningAmber, PhotoLibrary, Inbox, Insights, Group, Language, DeleteForever } from '@mui/icons-material';
import { platformAPI } from '../../../../services/api';
import { useAdminOrg } from '../../../../hooks/useAdminOrg';
import { ListShell } from '../../common/DataList';
import { errorText } from '../shared';

const LOSSES = [
  { icon: <PhotoLibrary />, text: 'Every gallery, photo, thumbnail and watermark file' },
  { icon: <Inbox />, text: 'Contact inquiries and client proofing selections' },
  { icon: <Insights />, text: 'Visitor analytics and access history' },
  { icon: <Group />, text: 'Member accounts (super admins are kept and detached)' },
  { icon: <Language />, text: 'Custom domains, which stop routing immediately' },
];

const DeleteForm = ({ org, confirm, setConfirm, busy, error, onDelete }) => (
  <>
    <Typography variant="body2" color="text.secondary">This permanently removes {org.name} and cannot be undone:</Typography>
    <List dense disablePadding>
      {LOSSES.map((l) => (
        <ListItem key={l.text} disableGutters>
          <ListItemIcon sx={{ minWidth: 34, color: 'error.main', '& svg': { fontSize: 18 } }}>{l.icon}</ListItemIcon>
          <ListItemText primary={l.text} />
        </ListItem>
      ))}
    </List>
    {error && <Alert severity="error">{error}</Alert>}
    <TextField fullWidth size="small" value={confirm} onChange={(e) => setConfirm(e.target.value)}
      label={`Type ${org.slug} to confirm`} slotProps={{ htmlInput: { style: { fontFamily: 'monospace' }, autoComplete: 'off' } }} />
    <Box>
      <Button variant="contained" color="error" startIcon={<DeleteForever />} disabled={confirm !== org.slug || busy} onClick={onDelete}>
        {busy ? 'Deleting...' : 'Delete organization permanently'}
      </Button>
    </Box>
  </>
);

const DangerTab = ({ org }) => {
  const navigate = useNavigate();
  const { refresh } = useAdminOrg();
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      await platformAPI.deleteOrg(org.id, confirm);
      await refresh();
      navigate('/admin/platform/organizations', { replace: true });
    } catch (err) {
      setError(errorText(err, 'Failed to delete organization'));
      setBusy(false);
    }
  };

  return (
    <ListShell sx={{ maxWidth: 760, borderColor: (t) => alpha(t.palette.error.main, 0.4) }}>
      <Box sx={{ p: { xs: 2, sm: 3 }, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, color: 'error.main' }}>
          <WarningAmber />
          <Typography variant="h6">Delete this organization</Typography>
        </Box>
        {org.is_default ? (
          <Alert severity="info">
            This is the default organization, which serves the main domain. Make another organization the default before deleting this one.
          </Alert>
        ) : (
          <DeleteForm org={org} confirm={confirm} setConfirm={setConfirm} busy={busy} error={error} onDelete={remove} />
        )}
      </Box>
    </ListShell>
  );
};

export default DangerTab;
