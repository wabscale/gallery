import { useEffect, useState } from 'react';
import { Container, Grid, Box, Typography, TextField, Button, Alert, Avatar, Skeleton, Chip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Password, NotificationsActive } from '@mui/icons-material';
import { SectionCard, SwitchRow } from '../details/fields';
import { ListShell } from '../common/DataList';
import { accountAPI } from '../../../services/api';
import { formatRelative } from '../common/format';
import SecurityCard from './SecurityCard';

const PasswordCard = ({ account }) => {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const mismatch = form.confirm && form.next !== form.confirm;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const r = await accountAPI.changePassword(form.current, form.next);
      setResult({ severity: 'success', text: r.data.message });
      setForm({ current: '', next: '', confirm: '' });
    } catch (err) {
      setResult({ severity: 'error', text: err.response?.data?.error || 'Could not change password' });
    } finally {
      setBusy(false);
    }
  };
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  return (
    <SectionCard icon={<Password />} title="Password"
      subtitle={account.password_changed_at ? `Changed ${formatRelative(account.password_changed_at)}` : 'Changing it signs you out on other devices'}>
      <Box component="form" onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {result && <Alert severity={result.severity}>{result.text}</Alert>}
        <TextField size="small" type="password" label="Current password" value={form.current} onChange={set('current')} autoComplete="current-password" />
        <TextField size="small" type="password" label="New password" value={form.next} onChange={set('next')} autoComplete="new-password"
          helperText="At least 8 characters" />
        <TextField size="small" type="password" label="Confirm new password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password"
          error={!!mismatch} helperText={mismatch ? 'Passwords do not match' : ' '} />
        <Box><Button type="submit" variant="contained" disabled={busy || !form.current || form.next.length < 8 || mismatch}>Change password</Button></Box>
      </Box>
    </SectionCard>
  );
};

const NotificationsCard = ({ account, onChange }) => {
  const toggle = async (key, enabled) => {
    const r = await accountAPI.updateNotifications({ [key]: enabled });
    onChange(r.data.notifications);
  };
  return (
    <SectionCard icon={<NotificationsActive />} title="Email notifications" subtitle={`Sent to ${account.email}. Security emails are always sent.`} flush>
      {account.notifications.map((n) => (
        <SwitchRow key={n.key} label={n.label} description={n.description} checked={n.enabled} onChange={(v) => toggle(n.key, v)} />
      ))}
    </SectionCard>
  );
};

const Header = ({ account }) => (
  <ListShell sx={{ p: { xs: 2, sm: 3 }, mb: { xs: 2, sm: 2.5 }, display: 'flex', alignItems: 'center', gap: 2.5, flexWrap: 'wrap' }}>
    <Avatar sx={{ width: 64, height: 64, fontSize: '1.6rem', fontWeight: 700, color: 'primary.main', bgcolor: (t) => alpha(t.palette.primary.main, 0.12) }}>
      {account.username[0].toUpperCase()}
    </Avatar>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="h5" noWrap>{account.username}</Typography>
      <Typography variant="body2" color="text.secondary" noWrap>{account.email}</Typography>
      <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 1 }}>
        {account.organizations.map((o) => (
          <Chip key={o.id} size="small" variant="outlined" label={`${o.name} · ${o.role === 'editor' ? 'Editor' : 'Admin'}`} sx={{ height: 22 }} />
        ))}
      </Box>
    </Box>
    {account.is_super_admin && <Chip label="Super admin" color="secondary" variant="outlined" />}
  </ListShell>
);

// The signed-in admin's own settings.
const AccountPage = () => {
  const [account, setAccount] = useState(null);
  const load = () => accountAPI.get().then((r) => setAccount(r.data));
  useEffect(() => { load(); }, []);

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2.5, sm: 4 } }}>
      {!account ? <Skeleton variant="rounded" height={300} /> : (
        <>
          <Header account={account} />
          <Grid container spacing={{ xs: 2, sm: 2.5 }}>
            <Grid size={{ xs: 12, md: 6 }} sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 2.5 } }}>
              <SecurityCard account={account} onChanged={load} />
              <PasswordCard account={account} />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <NotificationsCard account={account} onChange={(notifications) => setAccount({ ...account, notifications })} />
            </Grid>
          </Grid>
        </>
      )}
    </Container>
  );
};

export default AccountPage;
