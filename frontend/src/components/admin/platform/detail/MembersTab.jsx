import { useEffect, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { PersonAdd, Groups } from '@mui/icons-material';
import { platformAPI } from '../../../../services/api';
import { EmptyState } from '../../common/DataList';
import UserTable from '../UserTable';
import UserDialog from '../UserDialog';
import DeleteUserDialog from '../DeleteUserDialog';

const MembersTab = ({ org, onReload }) => {
  const [orgs, setOrgs] = useState([]);
  const [editing, setEditing] = useState(undefined);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => { platformAPI.listOrgs().then((r) => setOrgs(r.data)).catch(() => {}); }, []);

  const done = () => {
    setEditing(undefined);
    setDeleting(null);
    onReload();
  };
  const admins = org.members.filter((m) => m.role === 'admin' || m.is_super_admin).length;

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <Typography variant="body2" color="text.secondary">
          {org.members.length} members · {admins} with admin access. Editors manage galleries only.
        </Typography>
        <Button variant="contained" startIcon={<PersonAdd />} onClick={() => setEditing(null)}>Add member</Button>
      </Box>
      <UserTable users={org.members} loading={false} onEdit={setEditing} onDelete={setDeleting} onChanged={onReload}
        empty={<EmptyState icon={<Groups />} title="No members yet" subtitle="Add an admin so this organization can manage its own galleries."
          action={<Button variant="outlined" startIcon={<PersonAdd />} onClick={() => setEditing(null)}>Add member</Button>} />} />
      <UserDialog open={editing !== undefined} user={editing} orgs={orgs} lockOrg={org.id} onClose={() => setEditing(undefined)} onSaved={done} />
      <DeleteUserDialog user={deleting} onClose={() => setDeleting(null)} onDeleted={done} />
    </Box>
  );
};

export default MembersTab;
