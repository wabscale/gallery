import { useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, Alert, Box } from '@mui/material';
import { LockReset } from '@mui/icons-material';
import { platformAPI } from '../../../services/api';

// Super admin: clear a user's authenticator so they enroll again at next sign-in.
const ResetTwoFactorDialog = ({ user, isSelf, onClose, onDone }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const reset = async () => {
    setBusy(true);
    setError('');
    try {
      await platformAPI.resetTwoFactor(user.id);
      if (isSelf) {
        window.location.assign('/admin/login');
        return;
      }
      onDone(user);
    } catch (err) {
      setError(err.response?.data?.error || 'Reset failed');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={!!user} onClose={() => !busy && onClose()} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><LockReset color="warning" /> Reset two-factor</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Typography variant="body2" sx={{ mb: 1.5 }}>
          {user?.username} will be signed out everywhere and set up a new authenticator the next time they sign in.
          Their old recovery codes stop working.
        </Typography>
        <Box component="ul" sx={{ m: 0, pl: 2.5, color: 'text.secondary', typography: 'body2' }}>
          <li>Use this when someone lost or replaced their phone.</li>
          <li>They get an email saying you reset it.</li>
        </Box>
        {isSelf && <Alert severity="warning" sx={{ mt: 2 }}>This is your own account. You will be signed out now.</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button color="warning" variant="contained" onClick={reset} disabled={busy}>Reset two-factor</Button>
      </DialogActions>
    </Dialog>
  );
};

export default ResetTwoFactorDialog;
