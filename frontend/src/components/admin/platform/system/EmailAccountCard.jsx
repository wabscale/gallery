import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Box, Button, Typography, Alert, TextField, Avatar, Dialog, DialogTitle, DialogContent, DialogActions, CircularProgress, Tooltip, IconButton } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { MailOutline, Send, LinkOff, ContentCopy, Check, Refresh, CheckCircle } from '@mui/icons-material';
import { SectionCard } from '../../details/fields';
import { platformAPI } from '../../../../services/api';
import { formatRelative } from '../../common/format';
import { useAuth } from '../../../../hooks/useAuth';

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.6c-.5 2.9-2.2 5.4-4.7 7.1l7.3 5.7c4.3-4 6.8-9.9 6.8-17.3z" />
    <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.7 2.3-8.6 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
  </svg>
);

const CALLBACK_ERRORS = {
  expired: 'The Google sign-in took too long or was already used. Try connecting again.',
  denied: 'Google access was not granted.',
  exchange: 'Google sign-in succeeded but the account could not be connected.',
};

const CopyField = ({ value }) => {
  const [copied, setCopied] = useState(false);
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, pl: 1.5, borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}>
      <Typography sx={{ flex: 1, fontFamily: 'monospace', fontSize: '0.78rem', wordBreak: 'break-all' }}>{value}</Typography>
      <Tooltip title={copied ? 'Copied' : 'Copy'}>
        <IconButton size="small" onClick={async () => { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
          {copied ? <Check fontSize="small" /> : <ContentCopy fontSize="small" />}
        </IconButton>
      </Tooltip>
    </Box>
  );
};

const SetupGuide = ({ status }) => (
  <Box>
    <Alert severity="info" sx={{ mb: 2 }}>
      Google sign-in is not configured on the server yet.
      {status.smtp_configured && ` Meanwhile, email is delivered through SMTP (${status.smtp_host}).`}
    </Alert>
    <Box component="ol" sx={{ m: 0, pl: 2.5, '& li': { mb: 1, typography: 'body2' } }}>
      <li>In Google Cloud Console, enable the <strong>Gmail API</strong> and the <strong>Google Drive API</strong> for a project.</li>
      <li>Create an <strong>OAuth client ID</strong> of type <em>Web application</em>.</li>
      <li>Add this <strong>authorized redirect URI</strong>:<Box sx={{ mt: 1 }}><CopyField value={status.redirect_uri} /></Box></li>
      <li>Set <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> in <code>.env</code> and restart the backend and worker.</li>
    </Box>
  </Box>
);

const ConnectPrompt = ({ status, onConnect, busy }) => (
  <Box sx={{ textAlign: 'center', py: 2 }}>
    <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5, maxWidth: 440, mx: 'auto' }}>
      Sign in with the Google account notifications should come from. The platform asks to send email and to read Drive folders you import.
    </Typography>
    <Button variant="outlined" size="large" startIcon={busy ? <CircularProgress size={18} /> : <GoogleMark />} onClick={onConnect} disabled={busy}
      sx={{ px: 3, py: 1.25, bgcolor: 'background.paper', color: 'text.primary', borderColor: 'divider' }}>
      Connect Google account
    </Button>
    {status.smtp_configured && <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 2 }}>Until then, mail goes through SMTP ({status.smtp_host}).</Typography>}
  </Box>
);

const TestEmail = () => {
  const { user } = useAuth();
  const [to, setTo] = useState(user?.email || '');
  const [state, setState] = useState({ busy: false, result: null });
  const send = async () => {
    setState({ busy: true, result: null });
    try {
      const r = await platformAPI.sendTestEmail(to);
      setState({ busy: false, result: { severity: 'success', text: r.data.message } });
    } catch (err) {
      setState({ busy: false, result: { severity: 'error', text: err.response?.data?.error || 'Sending failed' } });
    }
  };
  return (
    <Box sx={{ mt: 2.5 }}>
      <Box sx={{ display: 'flex', gap: 1 }}>
        <TextField size="small" fullWidth label="Send a test email to" value={to} onChange={(e) => setTo(e.target.value)} />
        <Button variant="contained" startIcon={state.busy ? <CircularProgress size={16} color="inherit" /> : <Send />} onClick={send} disabled={state.busy || !to}>Send</Button>
      </Box>
      {state.result && <Alert severity={state.result.severity} sx={{ mt: 1.5 }}>{state.result.text}</Alert>}
    </Box>
  );
};

const DriveStatus = ({ enabled, onReconnect }) => (enabled ? (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 2, color: 'success.main' }}>
    <CheckCircle fontSize="small" />
    <Typography variant="body2" fontWeight={600}>Google Drive imports enabled</Typography>
  </Box>
) : (
  <Alert severity="info" sx={{ mt: 2 }} action={<Button color="inherit" size="small" startIcon={<Refresh />} onClick={onReconnect}>Reconnect</Button>}>
    Reconnect this account to allow importing galleries from Google Drive folders. Google will ask for read-only Drive access.
  </Alert>
));

const Connected = ({ account, driveEnabled, onReconnect, onDisconnect }) => (
  <Box>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
      <Avatar sx={{ width: 48, height: 48, bgcolor: (t) => alpha(t.palette.success.main, 0.15), color: 'success.main', fontWeight: 700 }}>
        {account.email[0].toUpperCase()}
      </Avatar>
      <Box sx={{ flex: 1, minWidth: 200 }}>
        <Typography fontWeight={700}>{account.email}</Typography>
        <Typography variant="caption" color="text.secondary">
          Connected {formatRelative(account.connected_at)}{account.connected_by ? ` by ${account.connected_by}` : ''} · {account.sent_count} sent
          {account.last_used_at ? ` · last used ${formatRelative(account.last_used_at)}` : ''}
        </Typography>
      </Box>
      <Button color="error" startIcon={<LinkOff />} onClick={onDisconnect}>Disconnect</Button>
    </Box>
    {account.last_error && (
      <Alert severity="warning" sx={{ mt: 2 }} action={<Button color="inherit" size="small" startIcon={<Refresh />} onClick={onReconnect}>Reconnect</Button>}>
        Last delivery failed {formatRelative(account.last_error_at)}: {account.last_error}
      </Alert>
    )}
    <DriveStatus enabled={driveEnabled} onReconnect={onReconnect} />
  </Box>
);

const useEmailStatus = () => {
  const [status, setStatus] = useState(null);
  const load = () => platformAPI.emailStatus().then((r) => setStatus(r.data));
  useEffect(() => { load(); }, []);
  return [status, load];
};

const CallbackNotice = () => {
  const [params, setParams] = useSearchParams();
  const error = params.get('email_error');
  if (!error && !params.get('email_connected')) return null;
  const clear = () => setParams({}, { replace: true });
  return error
    ? <Alert severity="error" onClose={clear} sx={{ mb: 2 }}>{CALLBACK_ERRORS[error] || 'Connecting failed.'} {params.get('detail')}</Alert>
    : <Alert severity="success" onClose={clear} sx={{ mb: 2 }}>Google account connected. Notifications will be sent from it.</Alert>;
};

// Which account platform email is sent from, and connecting a Google account.
const EmailAccountCard = () => {
  const [status, reload] = useEmailStatus();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const connect = async () => {
    setBusy(true);
    try {
      const r = await platformAPI.connectGoogle();
      window.location.assign(r.data.url);
    } finally {
      setTimeout(() => setBusy(false), 4000);  // re-enable if the redirect did not happen
    }
  };
  const disconnect = async () => {
    await platformAPI.disconnectEmail();
    setConfirm(false);
    reload();
  };

  return (
    <SectionCard icon={<MailOutline />} title="Google account" subtitle="Sends notification email (Gmail API) and imports galleries from Google Drive">
      <CallbackNotice />
      {!status && <CircularProgress size={24} />}
      {status && !status.google_configured && !status.account && <SetupGuide status={status} />}
      {status && status.google_configured && !status.account && <ConnectPrompt status={status} onConnect={connect} busy={busy} />}
      {status?.account && <Connected account={status.account} driveEnabled={status.drive_enabled} onReconnect={connect} onDisconnect={() => setConfirm(true)} />}
      {status?.transport && <TestEmail />}
      <Dialog open={confirm} onClose={() => setConfirm(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Disconnect {status?.account?.email}?</DialogTitle>
        <DialogContent><Typography variant="body2" color="text.secondary">Access is revoked at Google. Notifications stop until another account is connected.</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(false)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={disconnect}>Disconnect</Button>
        </DialogActions>
      </Dialog>
    </SectionCard>
  );
};

export default EmailAccountCard;
