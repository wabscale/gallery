import { useEffect, useState } from 'react';
import { Box, Button, Alert, CircularProgress, Typography, Tooltip, IconButton, Skeleton } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Security, QrCode2, PhonelinkLock, VerifiedUser, ContentCopy, Check, PhoneIphone, ArrowBack } from '@mui/icons-material';
import { authAPI } from '../../../services/api';
import OtpInput from './OtpInput';
import StepHeader from './StepHeader';
import RecoveryCodes from './RecoveryCodes';

const APPS = ['Google Authenticator', '1Password', 'Microsoft Authenticator', 'Authy'];
const TOTAL = 4;
const isTouch = () => window.matchMedia('(hover: none)').matches;

const Intro = ({ username, onNext, onBack }) => (
  <Box>
    <StepHeader icon={<Security />} progress={{ step: 1, total: TOTAL }} title="Protect your account"
      subtitle={`Signing in as ${username} now needs a second step: a code from an authenticator app on your phone. It takes about a minute to set up.`} />
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, mb: 3 }}>
      {['Install an authenticator app if you do not have one', 'Scan a QR code with it', 'Enter the 6-digit code it shows'].map((text, i) => (
        <Box key={text} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box sx={{ width: 26, height: 26, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: '0.8rem', fontWeight: 700,
            color: 'primary.main', bgcolor: (t) => alpha(t.palette.primary.main, 0.12) }}>{i + 1}</Box>
          <Typography variant="body2">{text}</Typography>
        </Box>
      ))}
    </Box>
    <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 3 }}>Works with {APPS.join(', ')} and others.</Typography>
    <Button fullWidth variant="contained" size="large" onClick={onNext} sx={{ py: 1.25 }}>Get started</Button>
    <BackLink onClick={onBack} />
  </Box>
);

const BackLink = ({ onClick, label = 'Use a different account' }) => (
  <Button fullWidth startIcon={<ArrowBack />} onClick={onClick} sx={{ mt: 1.5, color: 'text.secondary' }}>{label}</Button>
);

const SecretKey = ({ secret }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.25, pl: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
      <Typography sx={{ flex: 1, fontFamily: 'monospace', fontSize: '0.85rem', letterSpacing: '0.1em', wordBreak: 'break-all' }}>
        {secret.match(/.{1,4}/g).join(' ')}
      </Typography>
      <Tooltip title={copied ? 'Copied' : 'Copy key'}>
        <IconButton size="small" onClick={copy} aria-label="Copy setup key">{copied ? <Check fontSize="small" /> : <ContentCopy fontSize="small" />}</IconButton>
      </Tooltip>
    </Box>
  );
};

const Scan = ({ details, onNext, onBack }) => (
  <Box>
    <StepHeader icon={<QrCode2 />} progress={{ step: 2, total: TOTAL }} title="Scan this QR code"
      subtitle="Open your authenticator app, add an account and point the camera at the code." />
    <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2.5 }}>
      <Box sx={{ p: 1.5, bgcolor: '#fff', borderRadius: 3, boxShadow: (t) => `0 12px 40px ${alpha(t.palette.primary.main, 0.18)}` }}>
        {details ? <Box component="img" alt="QR code for your authenticator app" src={`data:image/svg+xml;utf8,${encodeURIComponent(details.qr_svg)}`}
          sx={{ display: 'block', width: 196, height: 196 }} /> : <Skeleton variant="rectangular" width={196} height={196} />}
      </Box>
    </Box>
    {details && isTouch() && (
      <Button fullWidth variant="outlined" startIcon={<PhoneIphone />} href={details.otpauth_uri} sx={{ mb: 2 }}>Open in authenticator app</Button>
    )}
    <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1 }}>Can't scan? Enter this key instead:</Typography>
    {details && <SecretKey secret={details.secret} />}
    <Button fullWidth variant="contained" size="large" disabled={!details} onClick={onNext} sx={{ mt: 3, py: 1.25 }}>Next</Button>
    <BackLink onClick={onBack} label="Back" />
  </Box>
);

const Confirm = ({ onConfirmed, onBack, onRestart }) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (value) => {
    setBusy(true);
    setError('');
    try {
      const response = await authAPI.confirmSetup(value);
      onConfirmed(response.data);
    } catch (err) {
      setCode('');
      setBusy(false);
      if (err.response?.data?.restart) onRestart(err.response.data.error);
      else setError(err.response?.data?.error || 'Could not verify. Try again.');
    }
  };
  return (
    <Box>
      <StepHeader icon={<PhonelinkLock />} progress={{ step: 3, total: TOTAL }} title="Enter the code"
        subtitle="Type the 6-digit code your authenticator app now shows for this account." />
      {error && <Alert severity="error" sx={{ mb: 2.5 }}>{error}</Alert>}
      <OtpInput value={code} onChange={setCode} onComplete={submit} disabled={busy} error={!!error} />
      <Button fullWidth variant="contained" size="large" disabled={busy || code.length < 6} onClick={() => submit(code)} sx={{ mt: 3, py: 1.25 }}>
        {busy ? <CircularProgress size={20} color="inherit" /> : 'Turn on two-factor'}
      </Button>
      <BackLink onClick={onBack} label="Back to QR code" />
    </Box>
  );
};

// Enrollment during sign-in: intro, scan, confirm, then save recovery codes.
const TwoFactorSetup = ({ username, onSuccess, onRestart }) => {
  const [step, setStep] = useState('intro');
  const [details, setDetails] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    authAPI.setupDetails()
      .then((r) => setDetails(r.data))
      .catch((err) => onRestart(err.response?.data?.error));
  }, [onRestart]);

  if (step === 'intro') return <Intro username={username} onNext={() => setStep('scan')} onBack={() => onRestart()} />;
  if (step === 'scan') return <Scan details={details} onNext={() => setStep('confirm')} onBack={() => setStep('intro')} />;
  if (step === 'confirm') {
    return <Confirm onBack={() => setStep('scan')} onRestart={onRestart}
      onConfirmed={(data) => { setResult(data); setStep('codes'); }} />;
  }
  return (
    <Box>
      <StepHeader icon={<VerifiedUser />} progress={{ step: 4, total: TOTAL }} title="Save your recovery codes"
        subtitle="If you lose your phone, each of these codes lets you sign in once. This is the only time they are shown." />
      <RecoveryCodes codes={result.recovery_codes} label={`${username} (${details?.issuer})`} onDone={() => onSuccess(result.admin)}
        doneLabel="Finish and sign in" />
    </Box>
  );
};

export default TwoFactorSetup;
