import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Box, TextField, Button, Typography, Alert, InputAdornment, IconButton, CircularProgress, Avatar,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Visibility, VisibilityOff, PersonOutline, LockOutlined, ArrowForward } from '@mui/icons-material';
import { useAuth } from '../../hooks/useAuth';
import { authAPI, siteAPI } from '../../services/api';
import TwoFactorChallenge from './auth/TwoFactorChallenge';
import TwoFactorSetup from './auth/TwoFactorSetup';
import { getThemeSpec } from '../../site/themes';

// Branding for the organization behind the current host, so a photographer
// signing in on their own domain sees their own name and logo.
export const useHostBrand = () => {
  const [brand, setBrand] = useState(null);
  useEffect(() => {
    siteAPI.get()
      .then((r) => {
        const site = r.data;
        setBrand({
          name: site.name,
          tagline: site.tagline,
          logo: site.logo_url,
          accent: site.accent_color || getThemeSpec(site.theme).accent,
          image: site.banner_slides?.[0]?.image_url || null,
        });
      })
      .catch(() => setBrand({ name: 'Gallery', accent: null }));
  }, []);
  return brand;
};

export const BrandPanel = ({ brand }) => (
  <Box sx={{
    position: 'relative', display: { xs: 'none', md: 'flex' }, flexDirection: 'column', justifyContent: 'space-between',
    p: 5, overflow: 'hidden', color: '#fff', bgcolor: '#0b0b10',
  }}>
    {brand?.image && (
      <Box aria-hidden sx={{
        position: 'absolute', inset: 0, backgroundImage: `url(${brand.image})`, backgroundSize: 'cover', backgroundPosition: 'center',
        animation: 'loginDrift 30s ease-in-out infinite alternate',
        '@keyframes loginDrift': { from: { transform: 'scale(1.05)' }, to: { transform: 'scale(1.15) translate(-2%, -1%)' } },
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
      }} />
    )}
    <Box aria-hidden sx={{
      position: 'absolute', inset: 0,
      background: (t) => `linear-gradient(160deg, ${alpha(brand?.accent || t.palette.primary.main, 0.55)} 0%, rgba(8,8,12,0.55) 45%, rgba(8,8,12,0.92) 100%)`,
    }} />
    <Box sx={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 1.5 }}>
      {brand?.logo && <Box component="img" src={brand.logo} alt="" sx={{ height: 40, maxWidth: 180, objectFit: 'contain' }} />}
    </Box>
    <Box sx={{ position: 'relative' }}>
      <Typography sx={{ fontSize: '2.6rem', fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.1 }}>{brand?.name || ' '}</Typography>
      {brand?.tagline && <Typography sx={{ mt: 1.5, opacity: 0.8, maxWidth: 420 }}>{brand.tagline}</Typography>}
      <Typography variant="overline" sx={{ display: 'block', mt: 4, opacity: 0.6, letterSpacing: '0.2em' }}>Admin workspace</Typography>
    </Box>
  </Box>
);

const PasswordField = ({ value, onChange, disabled }) => {
  const [show, setShow] = useState(false);
  return (
    <TextField fullWidth required type={show ? 'text' : 'password'} label="Password" value={value} autoComplete="current-password"
      onChange={(e) => onChange(e.target.value)} disabled={disabled}
      slotProps={{ input: {
        startAdornment: <InputAdornment position="start"><LockOutlined fontSize="small" /></InputAdornment>,
        endAdornment: (
          <InputAdornment position="end">
            <IconButton onClick={() => setShow(!show)} edge="end" aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
            </IconButton>
          </InputAdornment>
        ),
      } }} />
  );
};

const FormHeader = ({ brand }) => (
  <Box sx={{ mb: 4 }}>
    <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center', gap: 1.5, mb: 3 }}>
      <Avatar variant="rounded" src={brand?.logo || undefined}
        sx={{ width: 44, height: 44, bgcolor: (t) => alpha(t.palette.primary.main, 0.12), color: 'primary.main', fontWeight: 700, '& img': { objectFit: 'contain' } }}>
        {brand?.name?.slice(0, 1)}
      </Avatar>
      <Typography variant="h6" fontWeight={700}>{brand?.name}</Typography>
    </Box>
    <Typography variant="h4" component="h1" sx={{ fontSize: { xs: '1.75rem', sm: '2rem' } }}>Welcome back</Typography>
    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>Sign in to manage galleries, clients and your site.</Typography>
  </Box>
);

const PasswordStep = ({ brand, onNext, notice }) => {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      onNext(await login(username.trim(), password));
    } catch (err) {
      setError(err.response?.data?.error || 'Could not sign in. Check your connection and try again.');
      setLoading(false);
    }
  };

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate>
      <FormHeader brand={brand} />
      {notice && !error && <Alert severity="info" sx={{ mb: 2.5 }}>{notice}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2.5 }}>{error}</Alert>}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TextField fullWidth required autoFocus label="Username or email" value={username} autoComplete="username"
          onChange={(e) => setUsername(e.target.value)} disabled={loading}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><PersonOutline fontSize="small" /></InputAdornment> } }} />
        <PasswordField value={password} onChange={setPassword} disabled={loading} />
      </Box>
      <Button type="submit" fullWidth variant="contained" size="large" disabled={loading || !username || !password}
        endIcon={loading ? <CircularProgress size={18} color="inherit" /> : <ArrowForward />} sx={{ mt: 3, py: 1.25 }}>
        {loading ? 'Signing in' : 'Sign in'}
      </Button>
    </Box>
  );
};

// Resume a two-factor step after a reload (the pending sign-in lives server-side).
const usePendingStep = (setStep) => {
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    authAPI.pending()
      .then((r) => { if (r.data.status) setStep({ name: r.data.status, username: r.data.username }); })
      .finally(() => setChecked(true));
  }, [setStep]);
  return checked;
};

const Login = () => {
  const navigate = useNavigate();
  const { completeSignIn } = useAuth();
  const brand = useHostBrand();
  const [step, setStep] = useState({ name: 'password' });
  const checked = usePendingStep(setStep);

  const finish = (admin) => {
    completeSignIn(admin);
    navigate('/admin');
  };
  const restart = useCallback((notice) => setStep({ name: 'password', notice }), []);

  return (
    <Box sx={{ minHeight: '100dvh', display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.1fr 1fr' } }}>
      <BrandPanel brand={brand} />
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: { xs: 3, sm: 6 }, bgcolor: 'background.default', position: 'relative', zIndex: 1 }}>
        <Box key={step.name} sx={{ width: '100%', maxWidth: 400, animation: 'stepIn 0.35s ease',
          '@keyframes stepIn': { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
          '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}>
          {!checked && <CircularProgress size={28} />}
          {checked && step.name === 'password' && (
            <PasswordStep brand={brand} notice={step.notice} onNext={(data) => setStep({ name: data.status, username: data.username })} />
          )}
          {checked && step.name === 'two_factor' && <TwoFactorChallenge username={step.username} onSuccess={finish} onRestart={restart} />}
          {checked && step.name === 'two_factor_setup' && <TwoFactorSetup username={step.username} onSuccess={finish} onRestart={restart} />}
        </Box>
      </Box>
    </Box>
  );
};

export default Login;
