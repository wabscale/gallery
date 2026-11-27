import { useEffect, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, MenuItem, Alert, Autocomplete, Box, Typography } from '@mui/material';
import { PersonAddAlt } from '@mui/icons-material';
import { platformAPI } from '../../../../services/api';
import { InitialsAvatar } from '../../common/DataList';

// Give an account that already exists a role in this organization too.
const AddExistingMemberDialog = ({ open, org, onClose, onAdded }) => {
  const [users, setUsers] = useState([]);
  const [user, setUser] = useState(null);
  const [role, setRole] = useState('admin');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setUser(null); setRole('admin'); setError('');
    platformAPI.listUsers().then((r) => setUsers(r.data.filter((u) => !(u.memberships || []).some((m) => m.organization_id === org.id))));
  }, [open, org.id]);

  const add = async () => {
    setSaving(true);
    setError('');
    try {
      await platformAPI.addOrgMember(org.id, user.id, role);
      onAdded(user);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not add this person');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><PersonAddAlt fontSize="small" /> Add an existing user to {org.name}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          They keep access to their other organizations and switch between them in the sidebar. Their password and two-factor stay the same.
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Autocomplete options={users} value={user} onChange={(_, v) => setUser(v)} autoHighlight
            getOptionLabel={(u) => `${u.username} (${u.email})`} isOptionEqualToValue={(a, b) => a.id === b.id}
            renderOption={(props, u) => (
              <Box component="li" {...props} key={u.id} sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
                <InitialsAvatar name={u.username} size={28} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={600}>{u.username}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {(u.memberships || []).map((m) => m.organization_name).join(', ') || (u.is_super_admin ? 'Super admin' : 'No organization')}
                  </Typography>
                </Box>
              </Box>
            )}
            renderInput={(params) => <TextField {...params} label="User" placeholder="Search by name or email" autoFocus />} />
          <TextField select label="Role in this organization" value={role} onChange={(e) => setRole(e.target.value)}
            helperText={role === 'admin' ? 'Manages galleries, site branding and the team' : 'Manages galleries only'}>
            <MenuItem value="admin">Admin</MenuItem>
            <MenuItem value="editor">Editor</MenuItem>
          </TextField>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={add} disabled={!user || saving}>{saving ? 'Adding...' : 'Add to organization'}</Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddExistingMemberDialog;
