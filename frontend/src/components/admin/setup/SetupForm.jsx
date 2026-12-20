import { useState } from 'react';
import { Alert, Box, Button, CircularProgress, IconButton, InputAdornment, TextField } from '@mui/material';
import { ArrowForward, LockOutlined, PersonOutline, Visibility, VisibilityOff, MailOutline, KeyOutlined, PersonAddAlt1 } from '@mui/icons-material';
import StepHeader from '../auth/StepHeader';

export const MIN_PASSWORD = 8;

const PasswordInput = ({ label, value, onChange, show, onToggle, error, helperText, autoFocus }) => (
  <TextField fullWidth required type={show ? 'text' : 'password'} label={label} value={value} autoComplete="new-password"
    onChange={(e) => onChange(e.target.value)} error={error} helperText={helperText} autoFocus={autoFocus}
    slotProps={{ input: {
      startAdornment: <InputAdornment position="start"><LockOutlined fontSize="small" /></InputAdornment>,
      endAdornment: onToggle && (
        <InputAdornment position="end">
          <IconButton onClick={onToggle} edge="end" aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
          </IconButton>
        </InputAdornment>
      ),
    } }} />
);

const Header = ({ details }) => (details.purpose === 'reset'
  ? <StepHeader icon={<KeyOutlined />} title="Choose a new password"
      subtitle={`Set a new password for ${details.username}, then set up two-factor sign-in again. Your other sessions end.`} />
  : <StepHeader icon={<PersonAddAlt1 />} title="Create your account"
      subtitle={`You were invited to ${details.organization_name || 'the admin workspace'}. Choose a username and password, then protect your account with two-factor sign-in.`} />);

const readOnlyEmail = { input: { readOnly: true, startAdornment: <InputAdornment position="start"><MailOutline fontSize="small" /></InputAdornment> } };
const userAdornment = { input: { startAdornment: <InputAdornment position="start"><PersonOutline fontSize="small" /></InputAdornment> } };

// Password (and, for invites, username) for a valid setup link.
const SetupForm = ({ details, error, saving, onSubmit }) => {
  const invite = details.purpose === 'invite';
  const [username, setUsername] = useState(details.username || '');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [show, setShow] = useState(false);
  const mismatch = repeat.length > 0 && repeat !== password;
  const ready = password.length >= MIN_PASSWORD && repeat === password && (!invite || username.trim());
  const submit = (e) => { e.preventDefault(); if (ready) onSubmit({ username: invite ? username.trim() : undefined, password }); };

  return (
    <Box component="form" onSubmit={submit} noValidate>
      <Header details={details} />
      {error && <Alert severity="error" sx={{ mb: 2.5 }}>{error}</Alert>}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TextField fullWidth label="Email" value={details.email} disabled slotProps={readOnlyEmail} />
        {invite && <TextField fullWidth required autoFocus label="Username" value={username} autoComplete="username"
          onChange={(e) => setUsername(e.target.value)} helperText="You can sign in with this or your email" slotProps={userAdornment} />}
        <PasswordInput label="Password" value={password} onChange={setPassword} show={show} onToggle={() => setShow(!show)}
          autoFocus={!invite} helperText={`At least ${MIN_PASSWORD} characters. A short sentence is easy to remember.`} />
        <PasswordInput label="Repeat password" value={repeat} onChange={setRepeat} show={show}
          error={mismatch} helperText={mismatch ? 'The passwords are different' : ' '} />
      </Box>
      <Button type="submit" fullWidth variant="contained" size="large" disabled={saving || !ready}
        endIcon={saving ? <CircularProgress size={18} color="inherit" /> : <ArrowForward />} sx={{ mt: 2, py: 1.25 }}>
        {saving ? 'Saving' : 'Continue'}
      </Button>
    </Box>
  );
};

export default SetupForm;
