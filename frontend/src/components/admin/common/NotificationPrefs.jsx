import { useEffect, useState } from 'react';
import { Box, Typography, Switch, Alert, Collapse, Chip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { MarkEmailRead, MailOutline, ShieldOutlined } from '@mui/icons-material';

// Email notification preferences: a master switch plus opt-in types. Shared by
// the account page (your own) and Platform > All users (a super admin editing
// someone else's). `save(patch)` must resolve to the updated preferences.

const applyPatch = (prefs, patch) => ({
  email_enabled: patch.email_enabled ?? prefs.email_enabled,
  types: prefs.types.map((t) => (t.key in patch ? { ...t, enabled: patch[t.key] } : t)),
});

// Optimistic updates, rolled back with an error message when saving fails.
export const useNotificationPrefs = (initial, save) => {
  const [prefs, setPrefs] = useState(initial);
  const [error, setError] = useState('');
  useEffect(() => { setPrefs(initial); }, [initial]);

  const change = async (patch) => {
    const before = prefs;
    setPrefs(applyPatch(prefs, patch));
    setError('');
    try {
      setPrefs(await save(patch));
    } catch (err) {
      setPrefs(before);
      setError(err.response?.data?.error || 'Could not save that change');
    }
  };
  return { prefs, error, setError, change };
};

const MasterSwitch = ({ on, email, onToggle }) => (
  <Box component="label" sx={{
    display: 'flex', alignItems: 'center', gap: 1.75, p: { xs: 1.75, sm: 2 }, m: { xs: 1.5, sm: 2 }, mb: 1, cursor: 'pointer',
    borderRadius: 2, border: '1px solid', transition: 'border-color 0.25s, background-color 0.25s',
    borderColor: (t) => alpha(on ? t.palette.primary.main : t.palette.text.secondary, on ? 0.45 : 0.2),
    bgcolor: (t) => alpha(on ? t.palette.primary.main : t.palette.text.secondary, on ? 0.08 : 0.04),
  }}>
    <Box sx={{
      width: 42, height: 42, borderRadius: 1.5, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: on ? 'primary.main' : 'text.secondary', bgcolor: (t) => alpha(on ? t.palette.primary.main : t.palette.text.secondary, 0.12),
      transition: 'color 0.25s, background-color 0.25s',
    }}>
      {on ? <MarkEmailRead /> : <MailOutline />}
    </Box>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography fontWeight={700}>Email notifications</Typography>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ overflowWrap: 'anywhere' }}>
        {on ? `On. Sent to ${email} for the types chosen below.` : `Off. Nothing below is emailed to ${email}.`}
      </Typography>
    </Box>
    <Switch checked={on} onChange={(e) => onToggle(e.target.checked)} inputProps={{ 'aria-label': 'Email notifications' }} />
  </Box>
);

const TypeRow = ({ type, disabled, onToggle }) => (
  <Box component="label" sx={{
    display: 'flex', alignItems: 'center', gap: 1.5, py: 1.25, px: { xs: 2, sm: 2.5 },
    cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.5 : 1, transition: 'opacity 0.25s',
    '&:not(:last-of-type)': { borderBottom: '1px solid', borderColor: 'divider' },
  }}>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="body2" fontWeight={600}>{type.label}</Typography>
      <Typography variant="caption" color="text.secondary" component="div">{type.description}</Typography>
    </Box>
    <Switch size="small" checked={type.enabled} disabled={disabled} onChange={(e) => onToggle(e.target.checked)}
      inputProps={{ 'aria-label': type.label }} />
  </Box>
);

const TypesHeader = ({ prefs }) => {
  const count = prefs.types.filter((t) => t.enabled).length;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, px: { xs: 2, sm: 2.5 }, pt: 1.5, pb: 0.5 }}>
      <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.6, letterSpacing: '0.08em' }}>What to email</Typography>
      <Chip size="small" variant="outlined" label={`${count} of ${prefs.types.length} on`} sx={{ height: 20, fontSize: '0.68rem' }} />
    </Box>
  );
};

const NotificationPrefs = ({ prefs, email, error, onChange, onDismissError }) => (
  <Box>
    <MasterSwitch on={prefs.email_enabled} email={email} onToggle={(v) => onChange({ email_enabled: v })} />
    <Collapse in={!!error}>
      <Alert severity="error" onClose={onDismissError} sx={{ mx: { xs: 1.5, sm: 2 }, mb: 1 }}>{error}</Alert>
    </Collapse>
    <TypesHeader prefs={prefs} />
    <Collapse in={!prefs.email_enabled}>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ px: { xs: 2, sm: 2.5 }, pb: 0.5 }}>
        Turn on email notifications to choose what you get.
      </Typography>
    </Collapse>
    <Box>
      {prefs.types.map((t) => (
        <TypeRow key={t.key} type={t} disabled={!prefs.email_enabled} onToggle={(v) => onChange({ [t.key]: v })} />
      ))}
    </Box>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: { xs: 2, sm: 2.5 }, py: 1.5, color: 'text.secondary',
      borderTop: '1px solid', borderColor: 'divider', bgcolor: (t) => alpha(t.palette.text.secondary, 0.03) }}>
      <ShieldOutlined sx={{ fontSize: 16 }} />
      <Typography variant="caption">Security emails (two-factor, password and new account) are always sent.</Typography>
    </Box>
  </Box>
);

export default NotificationPrefs;
