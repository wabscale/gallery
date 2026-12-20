import { Box, Typography, Chip, IconButton, Tooltip } from '@mui/material';
import { useState } from 'react';
import { EditOutlined, DeleteOutline, LockReset, VerifiedUser, GppMaybeOutlined, NotificationsNoneOutlined, KeyOutlined } from '@mui/icons-material';
import ResetTwoFactorDialog from './ResetTwoFactorDialog';
import UserNotificationsDialog from './UserNotificationsDialog';
import ResetLinkDialog from '../links/ResetLinkDialog';
import { platformAPI } from '../../../services/api';
import { useAuth } from '../../../hooks/useAuth';
import { ListShell, ListHeader, HeaderCell, ListRow, Cell, SkeletonRows, InitialsAvatar, StatusDot } from '../common/DataList';
import { formatRelative, formatDateTime } from '../common/format';

const template = (showOrg) => ({
  xs: '36px minmax(0, 1fr) auto',
  md: showOrg
    ? '36px minmax(0, 1.4fr) minmax(0, 1fr) 130px 120px 120px 180px'
    : '36px minmax(0, 1.6fr) 130px 120px 120px 180px',
});

const RoleChip = ({ user }) => (
  <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
    {user.is_super_admin && <Chip label="Super admin" size="small" color="secondary" sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }} />}
    {user.role && (
      <Chip label={user.role === 'editor' ? 'Editor' : 'Admin'} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600 }} />
    )}
  </Box>
);

// Every organization the account belongs to, with its role there.
const Memberships = ({ user }) => {
  const list = user.memberships || [];
  if (!list.length) return <Typography variant="body2" color="text.disabled">{user.is_super_admin ? 'All (super admin)' : 'None'}</Typography>;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, minWidth: 0 }}>
      {list.slice(0, 3).map((m) => (
        <Typography key={m.organization_id} variant="body2" noWrap>
          {m.organization_name} <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>· {m.role === 'editor' ? 'Editor' : 'Admin'}</Box>
        </Typography>
      ))}
      {list.length > 3 && <Typography variant="caption" color="text.secondary">+{list.length - 3} more</Typography>}
    </Box>
  );
};

const LastLogin = ({ user }) => (
  user.last_login_at ? (
    <Tooltip title={formatDateTime(user.last_login_at)} placement="top-start">
      <Typography variant="body2" color="text.secondary" component="span">{formatRelative(user.last_login_at)}</Typography>
    </Tooltip>
  ) : <Typography variant="body2" color="text.disabled">Never signed in</Typography>
);

export const TwoFactorBadge = ({ user }) => (
  <Tooltip title={user.two_factor_enabled ? 'Two-factor authentication is on' : 'Will set up two-factor at next sign-in'}>
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: user.two_factor_enabled ? 'success.main' : 'warning.main' }}>
      {user.two_factor_enabled ? <VerifiedUser sx={{ fontSize: 15 }} /> : <GppMaybeOutlined sx={{ fontSize: 15 }} />}
      <Typography variant="caption" fontWeight={600}>{user.two_factor_enabled ? '2FA' : 'Setup pending'}</Typography>
    </Box>
  </Tooltip>
);

const UserActions = ({ user, isSelf, onEdit, onDelete, onReset, onNotifications, onResetLink, deleteLabel }) => (
  <Cell align="right" sx={{ whiteSpace: 'nowrap' }}>
    {user.two_factor_enabled && onReset && (
      <Tooltip title="Reset two-factor"><IconButton size="small" onClick={() => onReset(user)} aria-label={`Reset two-factor for ${user.username}`}><LockReset fontSize="small" /></IconButton></Tooltip>
    )}
    {onResetLink && user.is_active && (
      <Tooltip title="Send a reset link">
        <IconButton size="small" onClick={() => onResetLink(user)} aria-label={`Send a reset link to ${user.username}`}>
          <KeyOutlined fontSize="small" />
        </IconButton>
      </Tooltip>
    )}
    {onNotifications && (
      <Tooltip title="Email notifications">
        <IconButton size="small" onClick={() => onNotifications(user)} aria-label={`Email notifications for ${user.username}`}>
          <NotificationsNoneOutlined fontSize="small" />
        </IconButton>
      </Tooltip>
    )}
    <Tooltip title="Edit"><IconButton size="small" onClick={() => onEdit(user)} aria-label={`Edit ${user.username}`}><EditOutlined fontSize="small" /></IconButton></Tooltip>
    {!isSelf && (
      <Tooltip title={deleteLabel}>
        <IconButton size="small" onClick={() => onDelete(user)} aria-label={`${deleteLabel} ${user.username}`}
          sx={{ '@media (hover: hover)': { '&:hover': { color: 'error.main' } } }}>
          <DeleteOutline fontSize="small" />
        </IconButton>
      </Tooltip>
    )}
  </Cell>
);

const UserRow = ({ user, showOrg, isSelf, onEdit, onDelete, onReset, onNotifications, onResetLink, deleteLabel }) => (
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
        {showOrg && user.memberships?.length > 0 && (
          <Typography variant="caption" color="text.secondary">{user.memberships.map((m) => m.organization_name).join(', ')}</Typography>
        )}
      </Box>
    </Cell>
    {showOrg && (
      <Cell hideBelow="md">
        <Memberships user={user} />
      </Cell>
    )}
    <Cell hideBelow="md"><RoleChip user={user} /></Cell>
    <Cell hideBelow="md">
      <StatusDot active={user.is_active} label={user.is_active ? 'Active' : 'Inactive'} activeColor="success" />
      <Box sx={{ mt: 0.25 }}><TwoFactorBadge user={user} /></Box>
    </Cell>
    <Cell hideBelow="md"><LastLogin user={user} /></Cell>
    <UserActions user={user} isSelf={isSelf} onEdit={onEdit} onDelete={onDelete} onReset={onReset}
      onNotifications={onNotifications} onResetLink={onResetLink} deleteLabel={deleteLabel} />
  </ListRow>
);

// onLinkCreated runs after a reset link is made (e.g. to refresh open links).
const UserTable = ({ users, loading, showOrg, onEdit, onDelete, onChanged, onLinkCreated, empty, deleteLabel = 'Delete' }) => {
  const { user: me } = useAuth();
  const [resetting, setResetting] = useState(null);
  const [notifying, setNotifying] = useState(null);
  const [linking, setLinking] = useState(null);
  const supers = me?.is_super_admin;
  const createResetLink = async (user, sendEmail) => {
    const r = await platformAPI.resetLink(user.id, sendEmail);
    onLinkCreated?.();
    return r.data;
  };
  return (
    <ListShell>
      <ListHeader template={template(showOrg).md}>
        <span />
        <HeaderCell>User</HeaderCell>
        {showOrg && <HeaderCell>Organizations</HeaderCell>}
        <HeaderCell>Role</HeaderCell>
        <HeaderCell>Status</HeaderCell>
        <HeaderCell>Last login</HeaderCell>
        <HeaderCell align="right">Actions</HeaderCell>
      </ListHeader>
      {loading && <SkeletonRows count={3} />}
      {!loading && users.length === 0 && empty}
      {users.map((u) => (
        <UserRow key={u.id} user={u} showOrg={showOrg} isSelf={u.id === me?.id} onEdit={onEdit} onDelete={onDelete} deleteLabel={deleteLabel}
          onReset={supers ? setResetting : undefined} onNotifications={supers ? setNotifying : undefined}
          onResetLink={supers ? setLinking : undefined} />
      ))}
      <UserNotificationsDialog user={notifying} onClose={() => setNotifying(null)} />
      <ResetLinkDialog user={linking} onCreate={createResetLink} onClose={() => setLinking(null)} />
      <ResetTwoFactorDialog user={resetting} isSelf={resetting?.id === me?.id} onClose={() => setResetting(null)}
        onDone={(u) => { setResetting(null); onChanged?.(u); }} />
    </ListShell>
  );
};

export default UserTable;
