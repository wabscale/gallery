import { useEffect, useMemo, useState } from 'react';
import { Container, Box, Button, TextField, InputAdornment, MenuItem, Alert, Snackbar } from '@mui/material';
import { PersonAddAlt1, Search, SearchOff } from '@mui/icons-material';
import { platformAPI } from '../../../services/api';
import { PageHeader, EmptyState } from '../common/DataList';
import UserTable from './UserTable';
import UserDialog from './UserDialog';
import DeleteUserDialog from './DeleteUserDialog';
import InviteDialog from '../links/InviteDialog';
import OpenLinksPanel from '../links/OpenLinksPanel';
import { useOpenLinks } from '../links/useOpenLinks';

const createInvite = (body) => platformAPI.invite(body).then((r) => r.data);

const ROLE_FILTERS = [
  { value: 'all', label: 'All roles' },
  { value: 'super', label: 'Super admins' },
  { value: 'admin', label: 'Admins' },
  { value: 'editor', label: 'Editors' },
];

const matches = (u, { search, org, role }) => {
  const q = search.trim().toLowerCase();
  if (q && !u.username.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
  const orgIds = (u.memberships || []).map((m) => String(m.organization_id));
  if (org === 'none' && orgIds.length) return false;
  if (org !== 'all' && org !== 'none' && !orgIds.includes(String(org))) return false;
  if (role === 'super') return u.is_super_admin;
  return role === 'all' || (!u.is_super_admin && u.role === role);
};

const Filters = ({ filters, set, orgs }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2.5 }}>
    <TextField size="small" placeholder="Search username or email" value={filters.search} onChange={(e) => set({ search: e.target.value })}
      sx={{ flex: '1 1 240px', maxWidth: 380 }}
      slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> } }} />
    <TextField select size="small" label="Organization" value={filters.org} onChange={(e) => set({ org: e.target.value })} sx={{ minWidth: 200 }}>
      <MenuItem value="all">All organizations</MenuItem>
      {orgs.map((o) => <MenuItem key={o.id} value={o.id}>{o.name}</MenuItem>)}
      <MenuItem value="none">No organization</MenuItem>
    </TextField>
    <TextField select size="small" label="Role" value={filters.role} onChange={(e) => set({ role: e.target.value })} sx={{ minWidth: 160 }}>
      {ROLE_FILTERS.map((r) => <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>)}
    </TextField>
  </Box>
);

const PlatformUsers = () => {
  const [users, setUsers] = useState(null);
  const [orgs, setOrgs] = useState([]);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [filters, setFilters] = useState({ search: '', org: 'all', role: 'all' });
  const [editing, setEditing] = useState(undefined);
  const [deleting, setDeleting] = useState(null);
  const [inviting, setInviting] = useState(false);
  const links = useOpenLinks(platformAPI.links, platformAPI.revokeLink);

  const load = () => platformAPI.listUsers().then((r) => setUsers(r.data)).catch(() => setError('Failed to load users'));
  useEffect(() => {
    load();
    platformAPI.listOrgs().then((r) => setOrgs(r.data)).catch(() => {});
  }, []);

  const visible = useMemo(() => (users || []).filter((u) => matches(u, filters)), [users, filters]);
  const supers = users?.filter((u) => u.is_super_admin).length || 0;

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2.5, sm: 4 } }}>
      <PageHeader title="All users" subtitle={users ? `${users.length} accounts · ${supers} super admins` : ' '}
        action={<Button variant="contained" startIcon={<PersonAddAlt1 />} onClick={() => setInviting(true)} sx={{ flexShrink: 0 }}>Invite</Button>} />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {links.error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => links.setError('')}>{links.error}</Alert>}
      <OpenLinksPanel links={links.links} onRevoke={links.revoke} />
      <Filters filters={filters} set={(patch) => setFilters((f) => ({ ...f, ...patch }))} orgs={orgs} />
      <UserTable users={visible} loading={!users} showOrg onEdit={setEditing} onDelete={setDeleting}
        onChanged={(u) => { setToast(`Two-factor reset for ${u.username}`); load(); }} onLinkCreated={links.reload}
        empty={<EmptyState icon={<SearchOff />} title="No matching users" subtitle="Try a different search or filter." />} />
      <InviteDialog open={inviting} orgs={orgs} onCreate={createInvite} onClose={() => { setInviting(false); links.reload(); }} />
      <UserDialog open={!!editing} user={editing} orgs={orgs} onClose={() => setEditing(undefined)}
        onSaved={(u) => { setEditing(undefined); setToast(`Saved ${u.username}`); load(); }} />
      <DeleteUserDialog user={deleting} onClose={() => setDeleting(null)}
        onDeleted={(u) => { setDeleting(null); setToast(`Deleted ${u.username}`); load(); }} />
      <Snackbar open={!!toast} autoHideDuration={2500} onClose={() => setToast('')} message={toast} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} />
    </Container>
  );
};

export default PlatformUsers;
