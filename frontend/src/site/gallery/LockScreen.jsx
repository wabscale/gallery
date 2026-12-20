import { useState } from 'react';
import { Box, Typography, TextField, Button, Alert, Link, InputAdornment, IconButton, Chip, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Lock, AlternateEmail, ArrowBack, Visibility, VisibilityOff, FavoriteBorder, PhotoLibrary } from '@mui/icons-material';
import { galleriesAPI } from '../../services/api';
import { useSite } from '../SiteContext';

const GATES = {
  password: { icon: <Lock />, title: 'This gallery is private', body: 'Enter the password you were given to view the photos.', action: 'Unlock gallery' },
  email: { icon: <AlternateEmail />, title: 'Almost there', body: 'Enter your email address to open the gallery.', action: 'View gallery' },
};

const useGateSubmit = (slug, gate, onUnlocked) => {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (gate === 'password') await galleriesAPI.authenticate(slug, value);
      else await galleriesAPI.submitEmail(slug, value);
      setValue('');
      await onUnlocked();
    } catch (err) {
      setError(err.response?.data?.error || (gate === 'password' ? 'Incorrect password' : 'Please enter a valid email'));
    } finally {
      setBusy(false);
    }
  };
  return { value, setValue, error, busy, submit };
};

const GateForm = ({ slug, gate, lock, onUnlocked }) => {
  const { link } = useSite();
  const copy = GATES[gate];
  const { value, setValue, error, busy, submit } = useGateSubmit(slug, gate, onUnlocked);
  const [show, setShow] = useState(false);
  const isPassword = gate === 'password';

  return (
    <Box component="form" onSubmit={submit} sx={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'inline-flex', alignSelf: 'flex-start', p: 1.25, borderRadius: '50%', color: 'primary.main', bgcolor: (t) => alpha(t.palette.primary.main, 0.12) }}>
        {copy.icon}
      </Box>
      <Box>
        {lock.proofing_enabled && (
          <Chip icon={<FavoriteBorder />} label="Client proofing gallery" size="small" variant="outlined" sx={{ mb: 1.5, borderColor: 'divider', color: 'text.secondary' }} />
        )}
        <Typography variant="overline" color="text.secondary" component="div">{copy.title}</Typography>
        <Typography variant="h4" component="h1" sx={{ fontSize: { xs: '2rem', sm: '2.4rem' }, lineHeight: 1.1, overflowWrap: 'anywhere' }}>{lock.gallery_name}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{copy.body}</Typography>
      </Box>
      {error && <Alert severity="error" variant="outlined">{error}</Alert>}
      <TextField
        key={gate} autoFocus fullWidth required value={value} onChange={(e) => setValue(e.target.value)} disabled={busy}
        type={isPassword ? (show ? 'text' : 'password') : 'email'} label={isPassword ? 'Password' : 'Email address'}
        autoComplete={isPassword ? 'current-password' : 'email'}
        slotProps={{ input: { endAdornment: isPassword && (
          <InputAdornment position="end">
            <IconButton onClick={() => setShow((s) => !s)} edge="end" aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <VisibilityOff /> : <Visibility />}
            </IconButton>
          </InputAdornment>
        ) } }}
      />
      <Button type="submit" variant="contained" size="large" disabled={busy || !value}>{busy ? 'Checking...' : copy.action}</Button>
      <Link href={link('/')} underline="hover" color="text.secondary" variant="body2" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, alignSelf: 'flex-start' }}>
        <ArrowBack sx={{ fontSize: 16 }} /> Back to all galleries
      </Link>
    </Box>
  );
};

const CoverArt = ({ url, alt = '', sx }) => (
  <Box sx={{
    position: 'relative', overflow: 'hidden', ...sx,
    background: (t) => `linear-gradient(135deg, ${alpha(t.palette.primary.main, 0.35)}, ${alpha(t.palette.secondary.main, 0.2)})`,
  }}>
    {url ? (
      <Box component="img" src={url} alt={alt} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', animation: 'lockZoom 18s ease-out both',
        '@keyframes lockZoom': { from: { transform: 'scale(1.08)' }, to: { transform: 'scale(1)' } } }} />
    ) : (
      <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: (t) => alpha(t.palette.text.primary, 0.25) }}>
        <PhotoLibrary sx={{ fontSize: 72 }} />
      </Box>
    )}
  </Box>
);

const SplitLock = ({ lock, form }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.1fr 1fr' }, minHeight: { md: 'calc(100vh - 72px)' } }}>
    <CoverArt url={lock.cover_url} alt={lock.gallery_name ? `Cover of ${lock.gallery_name}` : ''} sx={{ minHeight: { xs: 240, sm: 320, md: 'auto' } }} />
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: { xs: 3, sm: 6 } }}>{form}</Box>
  </Box>
);

const CoverLock = ({ lock, form }) => (
  <Box sx={{ position: 'relative', minHeight: 'calc(100vh - 72px)', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
    <CoverArt url={lock.cover_url} alt={lock.gallery_name ? `Cover of ${lock.gallery_name}` : ''} sx={{ position: 'absolute', inset: 0, '& img': { filter: 'blur(2px) brightness(0.55)' } }} />
    <Box sx={{
      position: 'relative', p: { xs: 3, sm: 5 }, width: '100%', maxWidth: 460, display: 'flex', justifyContent: 'center',
      bgcolor: (t) => alpha(t.palette.background.default, t.palette.mode === 'dark' ? 0.72 : 0.86),
      backdropFilter: 'blur(18px)', borderRadius: (t) => `${Math.min(t.site.radius, 20)}px`,
      border: '1px solid', borderColor: 'divider', boxShadow: '0 30px 80px rgba(0,0,0,0.35)',
    }}>
      {form}
    </Box>
  </Box>
);

const CardLock = ({ lock, form }) => (
  <Box sx={{ minHeight: 'calc(100vh - 72px)', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
    <Box sx={{ width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <CoverArt url={lock.cover_url} alt={lock.gallery_name ? `Cover of ${lock.gallery_name}` : ''} sx={{ width: '100%', aspectRatio: '4 / 3', borderRadius: (t) => `${t.site.radius}px` }} />
      {form}
    </Box>
  </Box>
);

const COMPOSITIONS = { split: SplitLock, cover: CoverLock, card: CardLock };

// Password / email gate shown before a private gallery opens, composed
// around the gallery's cover according to the theme's lock style.
const LockScreen = ({ slug, gate, lock, onUnlocked }) => {
  const theme = useTheme();
  const Composition = COMPOSITIONS[theme.site?.lock] || SplitLock;
  return <Composition lock={lock} form={<GateForm slug={slug} gate={gate} lock={lock} onUnlocked={onUnlocked} />} />;
};

export default LockScreen;
