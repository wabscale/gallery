import { useState } from 'react';
import { Box, Button, TextField, Alert, Link, CircularProgress } from '@mui/material';
import { PhonelinkLock, Key, ArrowBack } from '@mui/icons-material';
import { authAPI } from '../../../services/api';
import OtpInput from './OtpInput';
import StepHeader from './StepHeader';

const RecoveryForm = ({ busy, onSubmit }) => {
  const [code, setCode] = useState('');
  return (
    <Box component="form" onSubmit={(e) => { e.preventDefault(); onSubmit(code); }}>
      <TextField fullWidth autoFocus label="Recovery code" placeholder="xxxx-xxxx" value={code} autoComplete="off"
        onChange={(e) => setCode(e.target.value)} disabled={busy}
        slotProps={{ htmlInput: { style: { fontFamily: 'monospace', letterSpacing: '0.12em' } } }} />
      <Button type="submit" fullWidth variant="contained" size="large" disabled={busy || code.length < 8} sx={{ mt: 2.5, py: 1.25 }}>
        {busy ? <CircularProgress size={20} color="inherit" /> : 'Verify recovery code'}
      </Button>
    </Box>
  );
};

// Second sign-in step for an enrolled account.
const TwoFactorChallenge = ({ username, onSuccess, onRestart }) => {
  const [code, setCode] = useState('');
  const [mode, setMode] = useState('app');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (request) => {
    setBusy(true);
    setError('');
    try {
      const response = await request();
      onSuccess(response.data.admin);
    } catch (err) {
      setCode('');
      setBusy(false);
      if (err.response?.data?.restart) onRestart(err.response.data.error);
      else setError(err.response?.data?.error || 'Could not verify. Try again.');
    }
  };

  const recovery = mode === 'recovery';
  return (
    <Box>
      <StepHeader icon={recovery ? <Key /> : <PhonelinkLock />} title={recovery ? 'Use a recovery code' : 'Two-step verification'}
        subtitle={recovery ? 'Enter one of the recovery codes you saved when you set up two-factor. Each code works once.'
          : `Enter the 6-digit code from your authenticator app for ${username}.`} />
      {error && <Alert severity="error" sx={{ mb: 2.5 }}>{error}</Alert>}
      {recovery ? <RecoveryForm busy={busy} onSubmit={(c) => submit(() => authAPI.verifyRecovery(c))} /> : (
        <>
          <OtpInput value={code} onChange={setCode} disabled={busy} error={!!error}
            onComplete={(c) => submit(() => authAPI.verify(c))} />
          <Button fullWidth variant="contained" size="large" disabled={busy || code.length < 6} sx={{ mt: 3, py: 1.25 }}
            onClick={() => submit(() => authAPI.verify(code))}>
            {busy ? <CircularProgress size={20} color="inherit" /> : 'Verify'}
          </Button>
        </>
      )}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 3 }}>
        <Link component="button" type="button" variant="body2" underline="hover" onClick={() => onRestart()}
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
          <ArrowBack sx={{ fontSize: 16 }} /> Back
        </Link>
        <Link component="button" type="button" variant="body2" underline="hover" onClick={() => { setMode(recovery ? 'app' : 'recovery'); setError(''); }}>
          {recovery ? 'Use authenticator app' : 'Use a recovery code'}
        </Link>
      </Box>
    </Box>
  );
};

export default TwoFactorChallenge;
