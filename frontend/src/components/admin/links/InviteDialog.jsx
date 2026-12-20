import { useEffect, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { PersonAdd } from '@mui/icons-material';
import InviteFields, { SUPER } from './InviteFields';
import LinkResult from './LinkResult';
import { errorText } from './linkFormat';

const blank = (access) => ({ email: '', access: access ?? '', role: 'admin', sendEmail: true });
const validEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

// Body for the API: team invites send role only; platform ones name the org.
const payload = (form, withAccess) => ({
  email: form.email.trim(),
  role: form.access === SUPER ? null : form.role,
  send_email: form.sendEmail,
  ...(withAccess && { organization_id: form.access === SUPER ? null : form.access, is_super_admin: form.access === SUPER }),
});

const useInvite = (open, defaultAccess, onCreate, withAccess) => {
  const [form, setForm] = useState(blank(defaultAccess));
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) { setForm(blank(defaultAccess)); setResult(null); setError(''); }
  }, [open, defaultAccess]);
  const submit = async () => {
    setSaving(true);
    setError('');
    try {
      setResult(await onCreate(payload(form, withAccess)));
    } catch (err) {
      setError(errorText(err, 'Could not create the setup link'));
    } finally {
      setSaving(false);
    }
  };
  const ready = validEmail(form.email) && (!withAccess || form.access !== '');
  return { form, set: (patch) => setForm((f) => ({ ...f, ...patch })), result, error, saving, submit, ready };
};

// Invite someone by setup link instead of choosing their password for them.
// onCreate(body) resolves to { link, url }. `orgs` turns on the access picker.
const InviteDialog = ({ open, orgs, defaultAccess, title = 'Invite someone', onCreate, onClose }) => {
  const withAccess = !!orgs;
  const invite = useInvite(open, defaultAccess, onCreate, withAccess);
  return (
    <Dialog open={open} onClose={() => !invite.saving && onClose()} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><PersonAdd fontSize="small" />{invite.result ? 'Setup link ready' : title}</DialogTitle>
      <DialogContent>
        {invite.error && <Alert severity="error" sx={{ mb: 2 }}>{invite.error}</Alert>}
        {invite.result ? <LinkResult link={invite.result.link} url={invite.result.url} /> : (
          <>
            <Typography variant="body2" color="text.secondary">
              They get a private link to choose their own username and password and set up two-factor sign-in. You never see or send a password.
            </Typography>
            <InviteFields form={invite.form} set={invite.set} orgs={orgs || []} showAccess={withAccess} />
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        {invite.result ? <Button variant="contained" onClick={onClose}>Done</Button> : (
          <>
            <Button onClick={onClose} disabled={invite.saving}>Cancel</Button>
            <Button variant="contained" onClick={invite.submit} disabled={invite.saving || !invite.ready}>
              {invite.saving ? 'Creating...' : 'Create setup link'}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default InviteDialog;
