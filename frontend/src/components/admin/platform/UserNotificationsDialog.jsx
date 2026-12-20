import { useCallback, useEffect, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Alert, Skeleton, Box, Typography } from '@mui/material';
import { NotificationsActive } from '@mui/icons-material';
import { platformAPI } from '../../../services/api';
import NotificationPrefs, { useNotificationPrefs } from '../common/NotificationPrefs';

const Loading = () => (
  <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
    <Skeleton variant="rounded" height={74} />
    {[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={40} />)}
  </Box>
);

const Editor = ({ user, initial }) => {
  const save = useCallback((patch) => platformAPI.updateUserNotifications(user.id, patch).then((r) => r.data.notifications),
    [user.id]);
  const { prefs, error, setError, change } = useNotificationPrefs(initial, save);
  return <NotificationPrefs prefs={prefs} email={user.email} error={error} onChange={change} onDismissError={() => setError('')} />;
};

// Super admin: choose which notification emails another account receives.
// Changes save as each switch is flipped.
const UserNotificationsDialog = ({ user: selected, onClose }) => {
  const [initial, setInitial] = useState(null);
  const [error, setError] = useState('');
  // The dialog stays mounted while it animates closed after `selected` is
  // cleared, so keep showing the last user until then.
  const [user, setUser] = useState(selected);
  useEffect(() => {
    if (!selected) return;
    setUser(selected);
    setInitial(null);
    setError('');
    platformAPI.userNotifications(selected.id)
      .then((r) => setInitial(r.data.notifications))
      .catch((err) => setError(err.response?.data?.error || 'Could not load notification settings'));
  }, [selected]);

  return (
    <Dialog open={!!selected} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <NotificationsActive color="primary" />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h6" component="div" lineHeight={1.3}>Notifications</Typography>
          <Typography variant="caption" color="text.secondary" component="div" noWrap>{user?.username}</Typography>
        </Box>
      </DialogTitle>
      <DialogContent sx={{ px: 0, pb: 0 }} dividers>
        {error && <Alert severity="error" sx={{ m: 2 }}>{error}</Alert>}
        {!error && (initial && user ? <Editor user={user} initial={initial} /> : <Loading />)}
      </DialogContent>
      <DialogActions>
        <Typography variant="caption" color="text.secondary" sx={{ flex: 1, pl: 1 }}>Changes save automatically</Typography>
        <Button onClick={onClose}>Done</Button>
      </DialogActions>
    </Dialog>
  );
};

export default UserNotificationsDialog;
