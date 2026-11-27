import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Box, Button, TextField, MenuItem, Typography, Dialog, DialogTitle, DialogContent, DialogActions, Alert, CircularProgress } from '@mui/material';
import { DriveFileMove, ArrowForward } from '@mui/icons-material';
import { galleriesAPI } from '../../../services/api';
import { useAuth } from '../../../hooks/useAuth';
import { useAdminOrg } from '../../../hooks/useAdminOrg';
import { SectionCard } from './fields';
import { OrgMark } from '../AdminLayout';

// Organizations this user could move a gallery into (admin there too).
const useTargets = () => {
  const { user } = useAuth();
  const { org, available } = useAdminOrg();
  const canMoveOut = user?.is_org_admin;
  return canMoveOut ? available.filter((o) => o.id !== org.id && (user.is_super_admin || o.role === 'admin')) : [];
};

const ConfirmMove = ({ gallery, from, target, open, busy, error, onCancel, onConfirm }) => (
  <Dialog open={open} onClose={() => !busy && onCancel()} maxWidth="sm" fullWidth>
    <DialogTitle>Move "{gallery.name}"?</DialogTitle>
    <DialogContent>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, mb: 2, borderRadius: 2, bgcolor: 'action.hover' }}>
        <OrgMark org={from} size={32} /><Typography fontWeight={600} noWrap>{from.name}</Typography>
        <ArrowForward color="action" />
        <OrgMark org={target} size={32} /><Typography fontWeight={600} noWrap>{target?.name}</Typography>
      </Box>
      <Box component="ul" sx={{ m: 0, pl: 2.5, color: 'text.secondary', typography: 'body2', '& li': { mb: 0.75 } }}>
        <li>Photos, settings, proofing selections and visitor history move with it.</li>
        <li>Its public address changes to {target?.name}'s site, so old links and client share links stop working. Create a new share link afterwards.</li>
        <li>{from.name}'s team loses access to it.</li>
      </Box>
    </DialogContent>
    <DialogActions>
      <Button onClick={onCancel} disabled={busy}>Cancel</Button>
      <Button variant="contained" onClick={onConfirm} disabled={busy} startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <DriveFileMove />}>
        Move gallery
      </Button>
    </DialogActions>
  </Dialog>
);

// Move a gallery to another organization the user also administers.
const MoveGalleryCard = ({ gallery }) => {
  const navigate = useNavigate();
  const { org, switchOrg } = useAdminOrg();
  const targets = useTargets();
  const [targetId, setTargetId] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [state, setState] = useState({ busy: false, error: '' });
  if (!targets.length) return null;
  const target = targets.find((o) => o.id === targetId);

  const move = async () => {
    setState({ busy: true, error: '' });
    try {
      await galleriesAPI.moveToOrganization(gallery.id, targetId);
      await switchOrg(targetId);
      navigate(`/admin/galleries/${gallery.id}?tab=settings`, { replace: true });
    } catch (err) {
      setState({ busy: false, error: err.response?.data?.error || 'The gallery could not be moved' });
    }
  };

  return (
    <SectionCard icon={<DriveFileMove />} title="Move to another organization" subtitle="For galleries created in the wrong place">
      <Box sx={{ display: 'flex', gap: 1 }}>
        <TextField select size="small" fullWidth label="Organization" value={targetId} onChange={(e) => setTargetId(e.target.value)}>
          {targets.map((o) => <MenuItem key={o.id} value={o.id}>{o.name}</MenuItem>)}
        </TextField>
        <Button variant="outlined" disabled={!targetId} onClick={() => setConfirming(true)} sx={{ flexShrink: 0 }}>Move</Button>
      </Box>
      <ConfirmMove gallery={gallery} from={org} target={target} open={confirming} busy={state.busy} error={state.error}
        onCancel={() => { setConfirming(false); setState({ busy: false, error: '' }); }} onConfirm={move} />
    </SectionCard>
  );
};

export default MoveGalleryCard;
