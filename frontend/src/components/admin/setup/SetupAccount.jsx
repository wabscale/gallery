import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Box, Button, CircularProgress } from '@mui/material';
import { LinkOff } from '@mui/icons-material';
import { authAPI } from '../../../services/api';
import { useAuth } from '../../../hooks/useAuth';
import { BrandPanel, useHostBrand } from '../Login';
import StepHeader from '../auth/StepHeader';
import TwoFactorSetup from '../auth/TwoFactorSetup';
import SetupForm from './SetupForm';

const INVALID = 'This link has expired or was already used. Links work once; ask whoever sent it for a new one.';

const InvalidLink = ({ message, onSignIn }) => (
  <Box>
    <StepHeader icon={<LinkOff />} title="This link does not work" subtitle={message} />
    <Button fullWidth variant="outlined" size="large" onClick={onSignIn} sx={{ py: 1.25 }}>Go to sign-in</Button>
  </Box>
);

// Loads what the link is for; `step` is loading | invalid | form | two_factor.
const useSetupLink = (token) => {
  const [state, setState] = useState({ step: token ? 'loading' : 'invalid', details: null, message: INVALID });
  useEffect(() => {
    if (!token) return;
    authAPI.linkDetails(token)
      .then((r) => setState({ step: 'form', details: r.data }))
      .catch((err) => setState({ step: 'invalid', message: err.response?.status === 404 ? INVALID : err.response?.data?.error || INVALID }));
  }, [token]);
  return [state, setState];
};

const useRedeem = (token, setState) => {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const redeem = async (data) => {
    setSaving(true);
    setError('');
    // Whoever is signed in on this browser is signed out first.
    // Not being signed in (401) is expected here, so that failure is ignored.
    await authAPI.logout().catch(() => {});
    try {
      const r = await authAPI.redeemLink(token, data);
      setState((s) => ({ ...s, step: 'two_factor', username: r.data.username }));
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };
  return { error, saving, redeem };
};

// Public page behind an invite or reset link: choose a password, then set up 2FA.
const SetupAccount = () => {
  const navigate = useNavigate();
  const { completeSignIn } = useAuth();
  const brand = useHostBrand();
  const [params] = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useSetupLink(token);
  const { error, saving, redeem } = useRedeem(token, setState);
  const toSignIn = useCallback(() => navigate('/admin/login', { replace: true }), [navigate]);
  const finish = (admin) => { completeSignIn(admin); navigate('/admin', { replace: true }); };

  return (
    <Box sx={{ minHeight: '100dvh', display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.1fr 1fr' } }}>
      <BrandPanel brand={brand} />
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: { xs: 3, sm: 6 }, bgcolor: 'background.default' }}>
        <Box key={state.step} sx={{ width: '100%', maxWidth: 420, animation: 'stepIn 0.35s ease',
          '@keyframes stepIn': { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
          '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}>
          {state.step === 'loading' && <CircularProgress size={28} />}
          {state.step === 'invalid' && <InvalidLink message={state.message} onSignIn={toSignIn} />}
          {state.step === 'form' && <SetupForm details={state.details} error={error} saving={saving} onSubmit={redeem} />}
          {state.step === 'two_factor' && <TwoFactorSetup username={state.username} onSuccess={finish} onRestart={toSignIn} />}
        </Box>
      </Box>
    </Box>
  );
};

export default SetupAccount;
