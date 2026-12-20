import { useEffect, useState } from 'react';
import { Box, Button, Typography, Dialog, DialogTitle, DialogContent, DialogActions, Alert } from '@mui/material';
import { PersonAddAlt1, PersonAddAlt, Groups } from '@mui/icons-material';
import { platformAPI } from '../../../../services/api';
import { EmptyState } from '../../common/DataList';
import UserTable from '../UserTable';
import UserDialog from '../UserDialog';
import AddExistingMemberDialog from './AddExistingMemberDialog';
import InviteDialog from '../../links/InviteDialog';
import OpenLinksPanel from '../../links/OpenLinksPanel';
import { useOpenLinks } from '../../links/useOpenLinks';

const createInvite = (body) => platformAPI.invite(body).then((r) => r.data);

const RemoveFromOrgDialog = ({ org, user, onClose, onRemoved }) => {
  const [error, setError] = useState('');
  const onlyHere = (user?.memberships?.length || 0) <= 1 && !user?.is_super_admin;
  const remove = async () => {
    try {
      const r = await platformAPI.removeOrgMember(org.id, user.id);
      onRemoved(user, r.data.account_deleted);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not remove');
    }
  };
  return (
    <Dialog open={!!user} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Remove {user?.username} from {org.name}?</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Typography variant="body2" color="text.secondary">
          Galleries they own here are transferred to you. {onlyHere
            ? 'This is their only organization, so their account is deleted.'
            : 'They keep access to their other organizations.'}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button color="error" variant="contained" onClick={remove}>{onlyHere ? 'Remove and delete account' : 'Remove'}</Button>
      </DialogActions>
    </Dialog>
  );
};

// People in one organization: invite, add existing accounts, edit, remove.
const MembersTab = ({ org, onReload }) => {
  const [orgs, setOrgs] = useState([]);
  const [editing, setEditing] = useState(undefined);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [inviting, setInviting] = useState(false);
  const links = useOpenLinks(platformAPI.links, platformAPI.revokeLink);
  const orgLinks = links.links.filter((l) => l.organization_id === org.id);

  useEffect(() => { platformAPI.listOrgs().then((r) => setOrgs(r.data)); }, []);

  const done = () => {
    setEditing(undefined);
    setAdding(false);
    setRemoving(null);
    onReload();
  };
  const admins = org.members.filter((m) => m.role === 'admin').length;

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <Typography variant="body2" color="text.secondary">
          {org.members.length} members · {admins} with admin access. Editors manage galleries only.
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outlined" startIcon={<PersonAddAlt />} onClick={() => setAdding(true)}>Add existing user</Button>
          <Button variant="contained" startIcon={<PersonAddAlt1 />} onClick={() => setInviting(true)}>Invite</Button>
        </Box>
      </Box>
      {links.error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => links.setError('')}>{links.error}</Alert>}
      <OpenLinksPanel links={orgLinks} onRevoke={links.revoke} />
      <UserTable users={org.members} loading={false} onEdit={setEditing} onDelete={setRemoving} onChanged={onReload}
        onLinkCreated={links.reload} deleteLabel="Remove from organization"
        empty={<EmptyState icon={<Groups />} title="No members yet" subtitle="Add an admin so this organization can manage its own galleries."
          action={<Button variant="outlined" startIcon={<PersonAddAlt1 />} onClick={() => setInviting(true)}>Invite</Button>} />} />
      <UserDialog open={!!editing} user={editing} orgs={orgs} onClose={() => setEditing(undefined)} onSaved={done} />
      <InviteDialog open={inviting} orgs={orgs} defaultAccess={org.id} title={`Invite someone to ${org.name}`}
        onCreate={createInvite} onClose={() => { setInviting(false); links.reload(); }} />
      <AddExistingMemberDialog open={adding} org={org} onClose={() => setAdding(false)} onAdded={done} />
      <RemoveFromOrgDialog org={org} user={removing} onClose={() => setRemoving(null)} onRemoved={done} />
    </Box>
  );
};

export default MembersTab;
