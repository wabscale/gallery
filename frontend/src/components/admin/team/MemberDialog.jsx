import { useState, useEffect } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, Switch, FormControlLabel, Alert, Button, Box,
} from '@mui/material';
import { AdminPanelSettings, Edit } from '@mui/icons-material';
import { OptionTiles } from '../details/fields';
import { useAuth } from '../../../hooks/useAuth';

export const ROLE_INFO = {
  admin: { label: 'Admin', description: 'Everything, including site branding and the team' },
  editor: { label: 'Editor', description: 'Galleries, uploads and inquiries only' },
};

const ROLE_OPTIONS = [
  { value: 'admin', label: 'Admin', visual: <AdminPanelSettings /> },
  { value: 'editor', label: 'Editor', visual: <Edit /> },
];

const EMPTY = { username: '', email: '', role: 'editor', is_active: true };

const validate = (form) => (!form.username.trim() || !form.email.trim() ? 'Username and email are required' : '');

// Accounts that also belong to other organizations can only have their role
// changed here; their sign-in details are managed by a platform admin.
const isShared = (member, me) => !!member && (member.memberships?.length || 0) > 1 && !me?.is_super_admin;

// Edit a team member (new people join through setup links). onSave receives only the fields to send.
const MemberDialog = ({ open, member, isSelf, onClose, onSave }) => {
  const { user: me } = useAuth();
  const shared = isShared(member, me);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(member ? { username: member.username, email: member.email, role: member.role, is_active: member.is_active } : EMPTY);
    setError('');
  }, [open, member]);

  const set = (field) => (value) => setForm((prev) => ({ ...prev, [field]: value }));

  const submit = async () => {
    const problem = validate(form);
    if (problem) return setError(problem);
    setSaving(true);
    try {
      await onSave(shared ? { role: form.role } : form);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Edit team member</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {shared && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {member.username} also belongs to {member.memberships.length - 1} other
            {member.memberships.length > 2 ? ' organizations' : ' organization'}. You can change their role here; a platform admin manages their sign-in details.
          </Alert>
        )}
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 1 }}>
          <TextField label="Username" value={form.username} onChange={(e) => set('username')(e.target.value)} autoFocus disabled={shared} />
          <TextField label="Email" type="email" value={form.email} onChange={(e) => set('email')(e.target.value)} disabled={shared} />
        </Box>
        {!member?.is_super_admin && (
          <Box sx={{ mt: 2.5 }}>
            <OptionTiles ariaLabel="Role" options={ROLE_OPTIONS} value={form.role} onChange={set('role')} />
            <Box sx={{ mt: 1, color: 'text.secondary', fontSize: '0.8rem' }}>{ROLE_INFO[form.role].description}</Box>
          </Box>
        )}
        {!isSelf && !shared && (
          <FormControlLabel sx={{ mt: 2 }} label="Active" control={<Switch checked={form.is_active} onChange={(e) => set('is_active')(e.target.checked)} />} />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={saving}>Save</Button>
      </DialogActions>
    </Dialog>
  );
};

export default MemberDialog;
