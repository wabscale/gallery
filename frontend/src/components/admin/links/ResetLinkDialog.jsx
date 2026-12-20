import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Typography,
} from '@mui/material';
import { KeyOutlined, CheckCircleOutline } from '@mui/icons-material';
import LinkResult from './LinkResult';
import { errorText } from './linkFormat';

const STEPS = [
  'Nothing changes until they open the link: their password and sign-ins keep working.',
  'When they use it, they choose a new password and set up two-factor again.',
  'All their current sessions end, everywhere.',
];

const Explainer = ({ user }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
    <Typography variant="body2" color="text.secondary">
      Send {user.username} ({user.email}) a private link to set up their account again. Earlier reset links for them stop working.
    </Typography>
    {STEPS.map((text) => (
      <Box key={text} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
        <CheckCircleOutline fontSize="small" color="primary" sx={{ mt: 0.15 }} />
        <Typography variant="body2">{text}</Typography>
      </Box>
    ))}
  </Box>
);

// Confirm, create a reset link, then show it once. onCreate(sendEmail) resolves to { link, url }.
const ResetLinkDialog = ({ user: selected, onCreate, onClose }) => {
  // Keep the last user while the dialog animates closed.
  const [user, setUser] = useState(selected);
  const [sendEmail, setSendEmail] = useState(true);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (selected) { setUser(selected); setResult(null); setError(''); setSendEmail(true); }
  }, [selected]);

  const create = async () => {
    setSaving(true);
    setError('');
    try {
      setResult(await onCreate(user, sendEmail));
    } catch (err) {
      setError(errorText(err, 'Could not create a reset link'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!selected} onClose={() => !saving && onClose()} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><KeyOutlined fontSize="small" />{result ? 'Reset link ready' : 'Send a reset link'}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {result ? <LinkResult link={result.link} url={result.url} /> : user && (
          <>
            <Explainer user={user} />
            <FormControlLabel sx={{ mt: 1.5 }} label={`Email the link to ${user.email}`}
              control={<Checkbox checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />} />
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        {result ? <Button variant="contained" onClick={onClose}>Done</Button> : (
          <>
            <Button onClick={onClose} disabled={saving}>Cancel</Button>
            <Button variant="contained" onClick={create} disabled={saving}>{saving ? 'Creating...' : 'Create reset link'}</Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default ResetLinkDialog;
