import { useState } from 'react';
import { Box, Button, Typography, Alert, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { VerifiedUser, Key, GppMaybe } from '@mui/icons-material';
import { SectionCard } from '../details/fields';
import { accountAPI } from '../../../services/api';
import { formatDate } from '../common/format';
import OtpInput from '../auth/OtpInput';
import RecoveryCodes from '../auth/RecoveryCodes';

const RegenerateDialog = ({ open, onClose, username, onDone }) => {
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState(null);
  const [error, setError] = useState('');
  const close = () => { setCode(''); setCodes(null); setError(''); onClose(); };
  const submit = async (value) => {
    setError('');
    try {
      const r = await accountAPI.regenerateRecoveryCodes(value);
      setCodes(r.data.recovery_codes);
      onDone();
    } catch (err) {
      setCode('');
      setError(err.response?.data?.error || 'Could not verify');
    }
  };
  return (
    <Dialog open={open} onClose={close} maxWidth="xs" fullWidth>
      <DialogTitle>{codes ? 'Your new recovery codes' : 'Generate new recovery codes'}</DialogTitle>
      <DialogContent>
        {codes ? <RecoveryCodes codes={codes} label={username} onDone={close} doneLabel="Done" /> : (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
              Your old codes stop working. Enter a code from your authenticator app to continue.
            </Typography>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <OtpInput value={code} onChange={setCode} onComplete={submit} error={!!error} />
          </>
        )}
      </DialogContent>
      {!codes && <DialogActions><Button onClick={close}>Cancel</Button></DialogActions>}
    </Dialog>
  );
};

// Two-factor status for the signed-in user.
const SecurityCard = ({ account, onChanged }) => {
  const [open, setOpen] = useState(false);
  const tfa = account.two_factor;
  const low = tfa.recovery_codes_left <= 3;
  return (
    <SectionCard icon={<VerifiedUser />} title="Two-factor authentication" subtitle="An authenticator app code is required at every sign-in">
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, borderRadius: 2, mb: 2,
        bgcolor: (t) => alpha(t.palette.success.main, 0.08), border: '1px solid', borderColor: (t) => alpha(t.palette.success.main, 0.3) }}>
        <VerifiedUser color="success" />
        <Box>
          <Typography fontWeight={700}>On</Typography>
          <Typography variant="caption" color="text.secondary">Since {tfa.enabled_at ? formatDate(tfa.enabled_at) : 'your last sign-in'}</Typography>
        </Box>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        {low ? <GppMaybe color="warning" /> : <Key color="action" />}
        <Box sx={{ flex: 1, minWidth: 180 }}>
          <Typography variant="body2" fontWeight={600}>{tfa.recovery_codes_left} recovery {tfa.recovery_codes_left === 1 ? 'code' : 'codes'} left</Typography>
          <Typography variant="caption" color="text.secondary">{low ? 'Running low. Generate a fresh set.' : 'Each works once if you lose your phone.'}</Typography>
        </Box>
        <Button variant={low ? 'contained' : 'outlined'} onClick={() => setOpen(true)}>Generate new codes</Button>
      </Box>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 2 }}>
        Lost your phone? A super admin can reset two-factor so you can set it up again.
      </Typography>
      <RegenerateDialog open={open} onClose={() => setOpen(false)} username={account.username} onDone={onChanged} />
    </SectionCard>
  );
};

export default SecurityCard;
