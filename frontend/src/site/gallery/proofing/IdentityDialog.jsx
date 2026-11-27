import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogActions, TextField, Button, Alert, Typography, Box } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Favorite } from '@mui/icons-material';

// Asks the client who is choosing before their first favorite is saved.
const IdentityDialog = ({ open, onClose, onStart, suggestedEmail, current }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(current?.client_name || '');
    setEmail(current?.client_email || suggestedEmail || '');
    setError('');
  }, [open, current, suggestedEmail]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onStart(name.trim(), email.trim());
    } catch (err) {
      setError(err.response?.data?.error || 'Could not start your selection');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth>
      <Box component="form" onSubmit={submit}>
        <DialogContent sx={{ pt: 4, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ alignSelf: 'center', display: 'flex', p: 1.5, borderRadius: '50%', color: '#ff4d6d', bgcolor: alpha('#ff4d6d', 0.12) }}>
            <Favorite />
          </Box>
          <Box sx={{ textAlign: 'center' }}>
            <Typography variant="h5" component="h2">Who&apos;s choosing?</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Your picks are saved under your name so your photographer knows whose selection it is. You can come back and keep editing until you submit.
            </Typography>
          </Box>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField autoFocus required label="Your name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" slotProps={{ htmlInput: { maxLength: 200 } }} />
          <TextField required type="email" label="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={busy || !name.trim() || !email.trim()}>
            {busy ? 'Saving...' : 'Start choosing'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

export default IdentityDialog;
