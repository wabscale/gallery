import { Box, Typography, Chip, IconButton, Tooltip } from '@mui/material';
import { useState } from 'react';
import { EditOutlined, DeleteOutline, LockReset, VerifiedUser, GppMaybeOutlined } from '@mui/icons-material';
import ResetTwoFactorDialog from './ResetTwoFactorDialog';
import { useAuth } from '../../../hooks/useAuth';
import { ListShell, ListHeader, HeaderCell, ListRow, Cell, SkeletonRows, InitialsAvatar, StatusDot } from '../common/DataList';
import { formatRelative, formatDateTime } from '../common/format';

const template = (showOrg) => ({
  xs: '36px minmax(0, 1fr) auto',
  md: showOrg
    ? '36px minmax(0, 1.4fr) minmax(0, 1fr) 130px 120px 120px 116px'
    : '36px minmax(0, 1.6fr) 130px 120px 120px 116px',
});

const RoleChip = ({ user }) => (
  <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
    {user.is_super_admin && <Chip label="Super admin" size="small" color="secondary" sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }} />}
    {(!user.is_super_admin || user.organization_id) && (
      <Chip label={user.role === 'editor' ? 'Editor' : 'Admin'} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600 }} />
    )}
  </Box>
);

const LastLogin = ({ user }) => (
  user.last_login_at ? (
    <Tooltip title={formatDateTime(user.last_login_at)} placement="top-start">
      <Typography variant="body2" color="text.secondary" component="span">{formatRelative(user.last_login_at)}</Typography>
    </Tooltip>
  ) : <Typography variant="body2" color="text.disabled">Never</Typography>
);

export const TwoFactorBadge = ({ user }) => (
  <Tooltip title={user.two_factor_enabled ? 'Two-factor authentication is on' : 'Will set up two-factor at next sign-in'}>
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: user.two_factor_enabled ? 'success.main' : 'warning.main' }}>
      {user.two_factor_enabled ? <VerifiedUser sx={{ fontSize: 15 }} /> : <GppMaybeOutlined sx={{ fontSize: 15 }} />}
      <Typography variant="caption" fontWeight={600}>{user.two_factor_enabled ? '2FA' : 'Setup pending'}</Typography>
    </Box>
  </Tooltip>
);

const UserRow = ({ user, showOrg, isSelf, onEdit, onDelete, onReset }) => (
  <ListRow template={template(showOrg)} dimmed={!user.is_active}>
    <InitialsAvatar name={user.username} />
    <Cell>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
        <Typography variant="subtitle2" fontWeight={600} noWrap>{user.username}</Typography>
        {isSelf && <Chip label="You" size="small" color="primary" variant="outlined" sx={{ height: 20, fontSize: '0.68rem' }} />}
      </Box>
      <Typography variant="body2" color="text.secondary" noWrap>{user.email}</Typography>
      <Box sx={{ display: { xs: 'flex', md: 'none' }, gap: 1, mt: 0.5, alignItems: 'center', flexWrap: 'wrap' }}>
        <RoleChip user={user} />
        {showOrg && user.organization_name && <Typography variant="caption" color="text.secondary">{user.organization_name}</Typography>}
      </Box>
    </Cell>
    {showOrg && (
      <Cell hideBelow="md">
        <Typography variant="body2" noWrap color={user.organization_name ? 'text.primary' : 'text.disabled'}>{user.organization_name || 'No organization'}</Typography>
      </Cell>
    )}
    <Cell hideBelow="md"><RoleChip user={user} /></Cell>
    <Cell hideBelow="md">
      <StatusDot active={user.is_active} label={user.is_active ? 'Active' : 'Inactive'} activeColor="success" />
      <Box sx={{ mt: 0.25 }}><TwoFactorBadge user={user} /></Box>
    </Cell>
    <Cell hideBelow="md"><LastLogin user={user} /></Cell>
    <Cell align="right" sx={{ whiteSpace: 'nowrap' }}>
      {user.two_factor_enabled && onReset && (
        <Tooltip title="Reset two-factor"><IconButton size="small" onClick={() => onReset(user)} aria-label={`Reset two-factor for ${user.username}`}><LockReset fontSize="small" /></IconButton></Tooltip>
      )}
      <Tooltip title="Edit"><IconButton size="small" onClick={() => onEdit(user)} aria-label={`Edit ${user.username}`}><EditOutlined fontSize="small" /></IconButton></Tooltip>
      {!isSelf && (
        <Tooltip title="Delete">
          <IconButton size="small" onClick={() => onDelete(user)} aria-label={`Delete ${user.username}`}
            sx={{ '@media (hover: hover)': { '&:hover': { color: 'error.main' } } }}>
            <DeleteOutline fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Cell>
  </ListRow>
);

const UserTable = ({ users, loading, showOrg, onEdit, onDelete, onChanged, empty }) => {
  const { user: me } = useAuth();
  const [resetting, setResetting] = useState(null);
  return (
    <ListShell>
      <ListHeader template={template(showOrg).md}>
        <span />
        <HeaderCell>User</HeaderCell>
        {showOrg && <HeaderCell>Organization</HeaderCell>}
        <HeaderCell>Role</HeaderCell>
        <HeaderCell>Status</HeaderCell>
        <HeaderCell>Last login</HeaderCell>
        <HeaderCell align="right">Actions</HeaderCell>
      </ListHeader>
      {loading && <SkeletonRows count={3} />}
      {!loading && users.length === 0 && empty}
      {users.map((u) => (
        <UserRow key={u.id} user={u} showOrg={showOrg} isSelf={u.id === me?.id} onEdit={onEdit} onDelete={onDelete}
          onReset={me?.is_super_admin ? setResetting : undefined} />
      ))}
      <ResetTwoFactorDialog user={resetting} isSelf={resetting?.id === me?.id} onClose={() => setResetting(null)}
        onDone={(u) => { setResetting(null); onChanged?.(u); }} />
    </ListShell>
  );
};

export default UserTable;
