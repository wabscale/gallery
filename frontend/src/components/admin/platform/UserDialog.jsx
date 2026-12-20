import { useEffect, useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, MenuItem, Alert, Box, Typography,
  IconButton,
} from '@mui/material';
import { AdminPanelSettings, Edit, ToggleOn, Add, DeleteOutline } from '@mui/icons-material';
import { platformAPI } from '../../../services/api';
import { useAuth } from '../../../hooks/useAuth';
import { SwitchRow } from '../details/fields';
import { errorText } from './shared';

const ROLES = [
  { value: 'admin', label: 'Admin', hint: 'Manages galleries, site branding and the team' },
  { value: 'editor', label: 'Editor', hint: 'Manages galleries only' },
];

const fromUser = (user) => ({
  username: user.username, email: user.email, is_active: user.is_active, is_super_admin: user.is_super_admin,
  memberships: (user.memberships || []).map(({ organization_id, role }) => ({ organization_id, role })),
});

const MembershipRow = ({ row, orgs, taken, onChange, onRemove }) => (
  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
    <TextField select size="small" label="Organization" value={row.organization_id || ''} sx={{ flex: 2, minWidth: 0 }}
      onChange={(e) => onChange({ ...row, organization_id: e.target.value })}>
      {orgs.filter((o) => o.id === row.organization_id || !taken.includes(o.id)).map((o) => <MenuItem key={o.id} value={o.id}>{o.name}</MenuItem>)}
    </TextField>
    <TextField select size="small" label="Role" value={row.role} sx={{ flex: 1, minWidth: 110 }} onChange={(e) => onChange({ ...row, role: e.target.value })}>
      {ROLES.map((r) => <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>)}
    </TextField>
    <IconButton aria-label="Remove organization" onClick={onRemove}><DeleteOutline fontSize="small" /></IconButton>
  </Box>
);

// Organizations this account belongs to, each with its own role.
const MembershipsEditor = ({ memberships, orgs, onChange, isSuper }) => {
  const taken = memberships.map((m) => m.organization_id);
  const update = (i, row) => onChange(memberships.map((m, j) => (j === i ? row : m)));
  const free = orgs.filter((o) => !taken.includes(o.id));
  return (
    <Box>
      <Typography variant="subtitle2" fontWeight={700}>Organizations</Typography>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1.5 }}>
        {isSuper ? 'Optional for super admins, who can work in every organization.'
          : 'Where this person works. They switch between them in the sidebar. Admins manage galleries, site and team; editors manage galleries.'}
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        {memberships.map((row, i) => (
          <MembershipRow key={i} row={row} orgs={orgs} taken={taken} onChange={(r) => update(i, r)}
            onRemove={() => onChange(memberships.filter((_, j) => j !== i))} />
        ))}
      </Box>
      <Button size="small" startIcon={<Add />} sx={{ mt: 1 }} disabled={!free.length}
        onClick={() => onChange([...memberships, { organization_id: free[0]?.id, role: 'admin' }])}>
        Add organization
      </Button>
    </Box>
  );
};

const AccessFields = ({ form, set, orgs, isSelf }) => (
  <>
    <Box>
      <SwitchRow icon={<AdminPanelSettings />} label="Super admin" description="Full access to every organization and the platform area"
        checked={form.is_super_admin} onChange={(v) => !isSelf && set({ is_super_admin: v })} />
      <SwitchRow icon={<ToggleOn />} label="Active" description="Inactive users cannot sign in"
        checked={form.is_active} onChange={(v) => !isSelf && set({ is_active: v })} />
    </Box>
    <MembershipsEditor memberships={form.memberships} orgs={orgs} isSuper={form.is_super_admin}
      onChange={(memberships) => set({ memberships })} />
    {!form.is_super_admin && form.memberships.length === 0 && (
      <Alert severity="warning">Add at least one organization, or turn on super admin.</Alert>
    )}
  </>
);

const buildPayload = (form) => ({ ...form, memberships: form.memberships.filter((m) => m.organization_id) });

const formValid = (form) => form.username.trim() && form.email.includes('@')
  && (form.is_super_admin || form.memberships.some((m) => m.organization_id));

const useUserForm = ({ open, user, onSaved }) => {
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    if (open && user) {
      setForm(fromUser(user));
      setError('');
    }
  }, [open, user]);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const response = await platformAPI.updateUser(user.id, buildPayload(form));
      onSaved(response.data);
    } catch (err) {
      setError(errorText(err, 'Failed to save user'));
    } finally {
      setSaving(false);
    }
  };
  return { form, set, error, saving, save };
};

// Edit an admin account. New accounts are made with setup links (InviteDialog).
const UserDialog = ({ open, user: selected, orgs = [], onClose, onSaved }) => {
  const { user: me } = useAuth();
  const [user, setUser] = useState(selected);
  useEffect(() => { if (selected) setUser(selected); }, [selected]);
  const { form, set, error, saving, save } = useUserForm({ open, user, onSaved });
  const isSelf = user?.id === me?.id;

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Edit fontSize="small" /> Edit {user?.username}
      </DialogTitle>
      {form && (
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField fullWidth label="Username" value={form.username} onChange={(e) => set({ username: e.target.value })} />
            <TextField fullWidth type="email" label="Email" value={form.email} onChange={(e) => set({ email: e.target.value })} />
            <Typography variant="caption" color="text.secondary">
              To change their password, send them a reset link from the users list.
            </Typography>
            <AccessFields form={form} set={set} orgs={orgs} isSelf={isSelf} />
            {isSelf && <Typography variant="caption" color="text.secondary">You cannot deactivate or demote your own account.</Typography>}
          </Box>
        </DialogContent>
      )}
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={saving || !form || !formValid(form)}>
          {saving ? 'Saving...' : 'Save changes'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default UserDialog;
