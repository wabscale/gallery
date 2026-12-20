import { useState, useEffect, useCallback } from 'react';
import {
  Container, Typography, Box, Button, IconButton, Dialog, DialogTitle, Tooltip, DialogContent, DialogActions, Alert, Chip, Snackbar,
} from '@mui/material';
import { EditOutlined, DeleteOutline, PersonAddAlt1, Visibility, KeyOutlined } from '@mui/icons-material';
import { membersAPI } from '../../../services/api';
import { useAuth } from '../../../hooks/useAuth';
import { useAdminOrg } from '../../../hooks/useAdminOrg';
import { ListShell, ListHeader, HeaderCell, ListRow, Cell, SkeletonRows, InitialsAvatar, StatusDot, PageHeader } from '../common/DataList';
import { formatRelative, formatDate } from '../common/format';
import { TwoFactorBadge } from '../platform/UserTable';
import MemberDialog, { ROLE_INFO } from './MemberDialog';
import InviteDialog from '../links/InviteDialog';
import ResetLinkDialog from '../links/ResetLinkDialog';
import OpenLinksPanel from '../links/OpenLinksPanel';
import { useOpenLinks } from '../links/useOpenLinks';

const TEMPLATE = {
  xs: '40px minmax(0, 1fr) auto',
  md: '40px minmax(0, 1.3fr) 120px 100px 140px 90px 128px',
};

const RoleChip = ({ member }) => (
  member.is_super_admin
    ? <Chip size="small" label="Super admin" color="secondary" sx={{ height: 22, fontWeight: 600 }} />
    : <Chip size="small" variant="outlined" label={ROLE_INFO[member.role]?.label || member.role} sx={{ height: 22, fontWeight: 600 }} />
);

const MemberRow = ({ member, isSelf, canManage, onEdit, onDelete, onResetLink }) => (
  <ListRow template={TEMPLATE} dimmed={!member.is_active}>
    <InitialsAvatar name={member.username} />
    <Cell>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
        <Typography variant="subtitle2" fontWeight={600} noWrap>{member.username}</Typography>
        {isSelf && <Chip label="You" size="small" color="primary" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />}
      </Box>
      <Typography variant="body2" color="text.secondary" noWrap>{member.email}</Typography>
      <Box sx={{ display: { xs: 'flex', md: 'none' }, gap: 1, mt: 0.5, alignItems: 'center' }}><RoleChip member={member} /></Box>
    </Cell>
    <Cell hideBelow="md"><RoleChip member={member} /></Cell>
    <Cell hideBelow="md">
      <StatusDot active={member.is_active} label={member.is_active ? 'Active' : 'Inactive'} />
      <Box sx={{ mt: 0.25 }}><TwoFactorBadge user={member} /></Box>
    </Cell>
    <Cell hideBelow="md">
      <Tooltip title={member.last_login_at ? formatDate(member.last_login_at) : 'Never signed in'} placement="top-start">
        <Typography variant="body2" color="text.secondary" component="span">{member.last_login_at ? formatRelative(member.last_login_at) : 'Never signed in'}</Typography>
      </Tooltip>
    </Cell>
    <Cell hideBelow="md"><Typography variant="body2" color="text.secondary">{member.gallery_count}</Typography></Cell>
    <Cell align="right" sx={{ whiteSpace: 'nowrap' }}>
      {canManage && (
        <>
          <Tooltip title="Edit"><IconButton size="small" onClick={() => onEdit(member)}><EditOutlined fontSize="small" /></IconButton></Tooltip>
          {!isSelf && member.is_active && (
            <Tooltip title="Send a reset link">
              <IconButton size="small" onClick={() => onResetLink(member)} aria-label={`Send a reset link to ${member.username}`}>
                <KeyOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {!isSelf && (
            <Tooltip title="Remove">
              <IconButton size="small" onClick={() => onDelete(member)} sx={{ '@media (hover: hover)': { '&:hover': { color: 'error.main' } } }}>
                <DeleteOutline fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </>
      )}
    </Cell>
  </ListRow>
);

const RolesLegend = () => (
  <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap', mt: 2, color: 'text.secondary' }}>
    {Object.entries(ROLE_INFO).map(([key, info]) => (
      <Typography key={key} variant="caption"><strong>{info.label}:</strong> {info.description}</Typography>
    ))}
  </Box>
);

const useMembers = () => {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    const response = await membersAPI.list();
    setMembers(response.data);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  return { members, loading, load };
};

const RemoveMemberDialog = ({ member, onClose, onConfirm }) => (
  <Dialog open={!!member} onClose={onClose} maxWidth="xs" fullWidth>
    <DialogTitle>Remove team member</DialogTitle>
    <DialogContent>
      <Typography variant="body2" color="text.secondary">
        Remove {member?.username} from this organization? Galleries they own here are transferred to you.
        {(member?.memberships?.length || 0) > 1
          ? ' They keep access to their other organizations.'
          : ' This is their only organization, so their account is deleted.'}
      </Typography>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose}>Cancel</Button>
      <Button color="error" variant="contained" onClick={onConfirm}>Remove</Button>
    </DialogActions>
  </Dialog>
);

const MemberList = ({ members, loading, user, canManage, onEdit, onDelete, onResetLink }) => (
  <ListShell>
    <ListHeader template={TEMPLATE.md}>
      <span /><HeaderCell>Member</HeaderCell><HeaderCell>Role</HeaderCell><HeaderCell>Status</HeaderCell>
      <HeaderCell>Last sign in</HeaderCell><HeaderCell>Galleries</HeaderCell><HeaderCell align="right">{canManage ? 'Actions' : ''}</HeaderCell>
    </ListHeader>
    {loading && <SkeletonRows count={3} />}
    {members.map((m) => (
      <MemberRow key={m.id} member={m} isSelf={m.id === user.id} canManage={canManage && (!m.is_super_admin || user.is_super_admin)}
        onEdit={onEdit} onDelete={onDelete} onResetLink={onResetLink} />
    ))}
  </ListShell>
);

const createInvite = (body) => membersAPI.invite(body).then((r) => r.data);

// Dialog state and actions for the team page.
const useTeamActions = (load, links) => {
  const [dialog, setDialog] = useState({ open: false, member: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [inviting, setInviting] = useState(false);
  const [linking, setLinking] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const save = async (data) => {
    await membersAPI.update(dialog.member.id, data);
    setDialog({ open: false, member: null });
    setToast('Member updated');
    load();
  };
  const remove = async () => {
    try {
      const response = await membersAPI.delete(deleteTarget.id);
      setToast(response.data.account_deleted ? `${deleteTarget.username}'s account was deleted` : `${deleteTarget.username} was removed from this organization`);
      load();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to remove member');
    }
    setDeleteTarget(null);
  };
  const createResetLink = async (member, sendEmail) => {
    const r = await membersAPI.resetLink(member.id, sendEmail);
    links.reload();
    return r.data;
  };
  return {
    dialog, setDialog, deleteTarget, setDeleteTarget, inviting, setInviting, linking, setLinking,
    error, setError, toast, setToast, save, remove, createResetLink,
  };
};

const TeamDialogs = ({ a, user, links }) => (
  <>
    <MemberDialog open={a.dialog.open} member={a.dialog.member} isSelf={a.dialog.member?.id === user.id}
      onClose={() => a.setDialog({ open: false, member: null })} onSave={a.save} />
    <RemoveMemberDialog member={a.deleteTarget} onClose={() => a.setDeleteTarget(null)} onConfirm={a.remove} />
    <InviteDialog open={a.inviting} onCreate={createInvite} onClose={() => { a.setInviting(false); links.reload(); }} />
    <ResetLinkDialog user={a.linking} onCreate={a.createResetLink} onClose={() => a.setLinking(null)} />
    <Snackbar open={!!a.toast} autoHideDuration={2500} onClose={() => a.setToast('')} message={a.toast} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} />
  </>
);

const Team = () => {
  const { user } = useAuth();
  const { org } = useAdminOrg();
  const { members, loading, load } = useMembers();
  const canManage = user.is_org_admin;
  const links = useOpenLinks(membersAPI.links, membersAPI.revokeLink, canManage);
  const a = useTeamActions(load, links);
  const error = a.error || links.error;

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2.5, sm: 4 } }}>
      <PageHeader
        title="Team"
        subtitle={loading ? ' ' : `${members.length} ${members.length === 1 ? 'person manages' : 'people manage'} ${org.name}`}
        action={canManage && <Button variant="contained" startIcon={<PersonAddAlt1 />} onClick={() => a.setInviting(true)} sx={{ flexShrink: 0 }}>Invite</Button>}
      />
      {!canManage && <Alert severity="info" icon={<Visibility />} sx={{ mb: 2 }}>Only organization admins can add or change team members.</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => { a.setError(''); links.setError(''); }}>{error}</Alert>}
      {canManage && <OpenLinksPanel links={links.links} onRevoke={links.revoke} />}
      <MemberList members={members} loading={loading} user={user} canManage={canManage}
        onEdit={(member) => a.setDialog({ open: true, member })} onDelete={a.setDeleteTarget} onResetLink={a.setLinking} />
      <RolesLegend />
      <TeamDialogs a={a} user={user} links={links} />
    </Container>
  );
};

export default Team;
