import { useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, Alert, Box } from '@mui/material';
import { WarningAmber } from '@mui/icons-material';
import { platformAPI } from '../../../services/api';
import { InitialsAvatar } from '../common/DataList';
import { errorText } from './shared';

const DeleteUserDialog = ({ user, onClose, onDeleted }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await platformAPI.deleteUser(user.id);
      onDeleted(user);
    } catch (err) {
      setError(errorText(err, 'Failed to delete user'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={!!user} onClose={() => !busy && onClose()} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><WarningAmber color="error" /> Delete user</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {user && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, mb: 2, borderRadius: 2, bgcolor: 'action.hover' }}>
            <InitialsAvatar name={user.username} />
            <Box sx={{ minWidth: 0 }}>
              <Typography fontWeight={600} noWrap>{user.username}</Typography>
              <Typography variant="body2" color="text.secondary" noWrap>{user.email}</Typography>
            </Box>
          </Box>
        )}
        <Typography variant="body2" color="text.secondary">
          The account is removed permanently. Galleries and photos it owns are reassigned to you, so nothing in the organization is lost.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button color="error" variant="contained" onClick={confirm} disabled={busy}>{busy ? 'Deleting...' : 'Delete'}</Button>
      </DialogActions>
    </Dialog>
  );
};

export default DeleteUserDialog;
