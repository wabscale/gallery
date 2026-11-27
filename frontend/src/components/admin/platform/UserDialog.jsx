import { useEffect, useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, MenuItem, Alert, Box, Typography,
  IconButton, InputAdornment,
} from '@mui/material';
import { Visibility, VisibilityOff, AdminPanelSettings, Edit, Shield, ToggleOn } from '@mui/icons-material';
import { platformAPI } from '../../../services/api';
import { useAuth } from '../../../hooks/useAuth';
import { SwitchRow } from '../details/fields';
import { errorText } from './shared';

const ROLES = [
  { value: 'admin', label: 'Admin', hint: 'Manages galleries, site branding and the team' },
  { value: 'editor', label: 'Editor', hint: 'Manages galleries only' },
];

const blank = (orgId) => ({ username: '', email: '', password: '', role: 'admin', is_active: true, is_super_admin: false, organization_id: orgId || '' });

const fromUser = (user) => ({
  username: user.username, email: user.email, password: '', role: user.role, is_active: user.is_active,
  is_super_admin: user.is_super_admin, organization_id: user.organization_id || '',
});

const PasswordField = ({ value, onChange, editing }) => {
  const [show, setShow] = useState(false);
  return (
    <TextField fullWidth type={show ? 'text' : 'password'} label={editing ? 'New password' : 'Password'} value={value}
      onChange={(e) => onChange(e.target.value)} autoComplete="new-password"
      helperText={editing ? 'Leave blank to keep the current password' : 'At least 8 characters'}
      slotProps={{ input: { endAdornment: (
        <InputAdornment position="end">
          <IconButton onClick={() => setShow(!show)} edge="end" aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? <VisibilityOff /> : <Visibility />}
          </IconButton>
        </InputAdornment>
      ) } }} />
  );
};

const AccessFields = ({ form, set, orgs, lockOrg, isSelf }) => (
  <>
    {!lockOrg && (
      <TextField select fullWidth label="Organization" value={form.organization_id} onChange={(e) => set({ organization_id: e.target.value })}
        helperText={form.is_super_admin ? 'Optional home organization for a super admin' : 'Where this user works'}>
        {form.is_super_admin && <MenuItem value=""><em>None</em></MenuItem>}
        {orgs.map((o) => <MenuItem key={o.id} value={o.id}>{o.name}</MenuItem>)}
      </TextField>
    )}
    <TextField select fullWidth label="Role" value={form.role} onChange={(e) => set({ role: e.target.value })}
      helperText={ROLES.find((r) => r.value === form.role)?.hint}>
      {ROLES.map((r) => <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>)}
    </TextField>
    <Box>
      <SwitchRow icon={<ToggleOn />} label="Active" description="Inactive users cannot sign in"
        checked={form.is_active} onChange={(v) => !isSelf && set({ is_active: v })} />
      <SwitchRow icon={<AdminPanelSettings />} label="Super admin" description="Full access to every organization and the platform area"
        checked={form.is_super_admin} onChange={(v) => !isSelf && set({ is_super_admin: v })} />
    </Box>
  </>
);

const buildPayload = (form, editing) => {
  const data = { ...form, organization_id: form.organization_id || null };
  if (editing && !data.password) delete data.password;
  return data;
};

const formValid = (form, editing) => form.username.trim() && form.email.includes('@')
  && (editing ? !form.password || form.password.length >= 8 : form.password.length >= 8)
  && (form.is_super_admin || form.organization_id);

const useUserForm = ({ open, user, lockOrg, onSaved }) => {
  const [form, setForm] = useState(blank(lockOrg));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    if (open) {
      setForm(user ? fromUser(user) : blank(lockOrg));
      setError('');
    }
  }, [open, user, lockOrg]);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const data = buildPayload(form, !!user);
      const response = user ? await platformAPI.updateUser(user.id, data) : await platformAPI.createUser(data);
      onSaved(response.data);
    } catch (err) {
      setError(errorText(err, 'Failed to save user'));
    } finally {
      setSaving(false);
    }
  };
  return { form, set, error, saving, save };
};

// Create or edit any admin account. `lockOrg` pins new users to one org.
const UserDialog = ({ open, user, orgs = [], lockOrg, onClose, onSaved }) => {
  const { user: me } = useAuth();
  const editing = !!user;
  const { form, set, error, saving, save } = useUserForm({ open, user, lockOrg, onSaved });

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        {editing ? <Edit fontSize="small" /> : <Shield fontSize="small" />}
        {editing ? `Edit ${user.username}` : 'New user'}
      </DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField fullWidth label="Username" value={form.username} onChange={(e) => set({ username: e.target.value })} autoFocus={!editing} />
          <TextField fullWidth type="email" label="Email" value={form.email} onChange={(e) => set({ email: e.target.value })} />
          <PasswordField value={form.password} onChange={(password) => set({ password })} editing={editing} />
          <AccessFields form={form} set={set} orgs={orgs} lockOrg={lockOrg && !editing} isSelf={user?.id === me?.id} />
          {user?.id === me?.id && <Typography variant="caption" color="text.secondary">You cannot deactivate or demote your own account.</Typography>}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={saving || !formValid(form, editing)}>
          {saving ? 'Saving...' : editing ? 'Save changes' : 'Create user'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default UserDialog;
