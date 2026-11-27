import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Box, Typography, Button, Dialog, DialogTitle, DialogContent, DialogActions, Chip,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ArrowBack, OpenInNew, SwapHoriz, PauseCircleOutline, PlayCircleOutline, Language, CalendarToday, Palette } from '@mui/icons-material';
import { absoluteUrl } from '../../../../services/api';
import { useAdminOrg } from '../../../../hooks/useAdminOrg';
import { ListShell } from '../../common/DataList';
import { formatDate } from '../../common/format';
import { OrgMark } from '../../AdminLayout';
import { OrgStatusChip, MetaItem, themeLabel } from '../shared';

const SuspendDialog = ({ org, open, onClose, onConfirm, busy }) => (
  <Dialog open={open} onClose={() => !busy && onClose()} maxWidth="xs" fullWidth>
    <DialogTitle>{org.is_active ? `Suspend ${org.name}?` : `Reactivate ${org.name}?`}</DialogTitle>
    <DialogContent>
      <Typography variant="body2" color="text.secondary">
        {org.is_active
          ? 'The public site will show as unavailable and its members will not be able to sign in. Nothing is deleted; you can reactivate at any time.'
          : 'The public site comes back online and members can sign in again.'}
      </Typography>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose} disabled={busy}>Cancel</Button>
      <Button variant="contained" color={org.is_active ? 'error' : 'primary'} onClick={onConfirm} disabled={busy}>
        {org.is_active ? 'Suspend' : 'Reactivate'}
      </Button>
    </DialogActions>
  </Dialog>
);

const HeaderActions = ({ org, onToggleActive }) => {
  const navigate = useNavigate();
  const { switchOrg } = useAdminOrg();
  const manage = async () => {
    await switchOrg(org.id);
    navigate('/admin');
  };
  return (
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
      {!org.is_default && (
        <Button variant="outlined" color={org.is_active ? 'error' : 'success'} onClick={onToggleActive}
          startIcon={org.is_active ? <PauseCircleOutline /> : <PlayCircleOutline />}>
          {org.is_active ? 'Suspend' : 'Reactivate'}
        </Button>
      )}
      <Button variant="outlined" startIcon={<OpenInNew />} href={absoluteUrl(org.site_url)} target="_blank" rel="noopener noreferrer">Open site</Button>
      <Button variant="contained" startIcon={<SwapHoriz />} onClick={manage}>Manage organization</Button>
    </Box>
  );
};

const Backdrop = ({ org }) => (
  <Box aria-hidden sx={{
    position: 'absolute', inset: 0, pointerEvents: 'none',
    background: (t) => `linear-gradient(120deg, ${alpha(org.accent_color || t.palette.primary.main, 0.16)}, ${alpha(t.palette.secondary.main, 0.05)} 55%, transparent)`,
  }} />
);

const DetailHeader = ({ org, onUpdate }) => {
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    try {
      await onUpdate({ is_active: !org.is_active });
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box sx={{ mb: { xs: 2, sm: 2.5 } }}>
      <Button size="small" startIcon={<ArrowBack />} onClick={() => navigate('/admin/platform/organizations')} sx={{ mb: 1.5, ml: -0.5, color: 'text.secondary' }}>
        Organizations
      </Button>
      <ListShell sx={{ position: 'relative' }}>
        <Backdrop org={org} />
        <Box sx={{ position: 'relative', display: 'flex', flexWrap: { xs: 'wrap', lg: 'nowrap' }, alignItems: 'center', gap: { xs: 2, sm: 2.5 }, p: { xs: 2, sm: 3 } }}>
          <OrgMark org={org} size={72} />
          <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
              <Typography variant="h4" noWrap sx={{ fontSize: { xs: '1.5rem', sm: '2rem' }, minWidth: 0 }}>{org.name}</Typography>
              <OrgStatusChip org={org} />
            </Box>
            {org.tagline && <Typography variant="body2" color="text.secondary" noWrap sx={{ mt: 0.25 }}>{org.tagline}</Typography>}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.5, mt: 1.25 }}>
              <MetaItem icon={<Language />}>{org.domains.length ? org.domains.map((d) => d.domain).join(', ') : `/o/${org.slug}`}</MetaItem>
              <MetaItem icon={<Palette />}>{themeLabel(org.theme)}</MetaItem>
              <MetaItem icon={<CalendarToday />}>Created {formatDate(org.created_at)}</MetaItem>
              <Chip size="small" label={`${org.members.length} members · ${org.galleries.length} galleries`} sx={{ height: 22 }} />
            </Box>
          </Box>
          <HeaderActions org={org} onToggleActive={() => setConfirm(true)} />
        </Box>
      </ListShell>
      <SuspendDialog org={org} open={confirm} onClose={() => setConfirm(false)} onConfirm={toggle} busy={busy} />
    </Box>
  );
};

export default DetailHeader;
