import { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Stepper, Step, StepLabel, TextField, Box,
  Typography, Alert, IconButton, Chip, InputAdornment, useMediaQuery,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Add, Close, Dns, InfoOutlined } from '@mui/icons-material';
import { ThemePickerWithPreview, AccentField, slugify, themeLabel } from './shared';
import { useAdminOrg } from '../../../hooks/useAdminOrg';

const STEPS = ['Identity', 'Domain', 'Look', 'First admin', 'Review'];

export const EMPTY_ORG = {
  name: '', slug: '', slugTouched: false, tagline: '', contact_email: '', domains: [], domainInput: '',
  theme: 'editorial', accent_color: '', admin: { username: '', email: '', password: '' },
};

const DOMAIN_RE = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;
const normalizeDomain = (v) => v.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').split('/')[0].split(':')[0].replace(/\.$/, '');

export const DnsHint = ({ sx }) => (
  <Box sx={{ display: 'flex', gap: 1.25, p: 1.5, borderRadius: 2, bgcolor: (t) => alpha(t.palette.info.main, 0.08), border: '1px solid', borderColor: (t) => alpha(t.palette.info.main, 0.25), ...sx }}>
    <Dns color="info" fontSize="small" sx={{ mt: 0.25 }} />
    <Typography variant="body2" color="text.secondary">
      Point the domain at this server with an A/AAAA record (or a CNAME to the main site domain).
      Once DNS resolves, an HTTPS certificate is issued automatically. The primary domain is used for share links.
    </Typography>
  </Box>
);

const IdentityStep = ({ form, set }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
    <TextField autoFocus required label="Organization name" value={form.name}
      onChange={(e) => set({ name: e.target.value, ...(!form.slugTouched && { slug: slugify(e.target.value) }) })} />
    <TextField required label="Slug" value={form.slug}
      onChange={(e) => set({ slug: slugify(e.target.value), slugTouched: true })}
      helperText={`Used for the fallback address /o/${form.slug || 'slug'}`}
      slotProps={{ input: { startAdornment: <InputAdornment position="start">/o/</InputAdornment> }, htmlInput: { style: { fontFamily: 'monospace' } } }} />
    <TextField label="Tagline" value={form.tagline} onChange={(e) => set({ tagline: e.target.value })} placeholder="Wedding and portrait photography in Brooklyn" />
    <TextField label="Contact email" type="email" value={form.contact_email} onChange={(e) => set({ contact_email: e.target.value })} />
  </Box>
);

const DomainStep = ({ form, set }) => {
  const candidate = normalizeDomain(form.domainInput);
  const valid = DOMAIN_RE.test(candidate) && !form.domains.includes(candidate);
  const add = () => valid && set({ domains: [...form.domains, candidate], domainInput: '' });
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="body2" color="text.secondary">
        Custom domains are optional. Without one, the site is reachable at <Box component="code" sx={{ fontWeight: 600 }}>/o/{form.slug}</Box> on the main domain, and you can add domains later.
      </Typography>
      <Box sx={{ display: 'flex', gap: 1 }}>
        <TextField fullWidth size="small" label="Domain" placeholder="photos.example.com" value={form.domainInput}
          onChange={(e) => set({ domainInput: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())}
          error={!!form.domainInput && !valid} helperText={form.domainInput && !valid ? 'Enter a valid, new domain name' : ' '} />
        <Button variant="outlined" startIcon={<Add />} onClick={add} disabled={!valid} sx={{ height: 40, flexShrink: 0 }}>Add</Button>
      </Box>
      {form.domains.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {form.domains.map((d, i) => (
            <Chip key={d} label={i === 0 ? `${d} (primary)` : d} onDelete={() => set({ domains: form.domains.filter((x) => x !== d) })}
              color={i === 0 ? 'primary' : 'default'} variant="outlined" />
          ))}
        </Box>
      )}
      <DnsHint />
    </Box>
  );
};

// The new organization has no content yet, so the preview borrows the
// default organization's site as a sample.
const useSampleSite = () => {
  const { available } = useAdminOrg();
  return available.find((o) => o.is_default) || available[0];
};

const LookStep = ({ form, set }) => {
  const sample = useSampleSite();
  return (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
    <Typography variant="body2" color="text.secondary">Pick the starting look for the public site. Admins can change it any time.</Typography>
    <ThemePickerWithPreview value={form.theme} onChange={(theme) => set({ theme })} accent={form.accent_color} slug={sample?.slug}
      note={sample ? `Sample preview using ${sample.name}'s photos and text. Hover a theme to try it.` : undefined} />
    <AccentField value={form.accent_color} onChange={(accent_color) => set({ accent_color })} />
  </Box>
  );
};

const AdminStep = ({ form, set }) => {
  const update = (patch) => set({ admin: { ...form.admin, ...patch } });
  const short = form.admin.password && form.admin.password.length < 8;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="body2" color="text.secondary">
        Create the organization's first admin so they can sign in and manage their own galleries. Leave empty to skip; you can add members later.
      </Typography>
      <TextField label="Username" value={form.admin.username} onChange={(e) => update({ username: e.target.value })} />
      <TextField label="Email" type="email" value={form.admin.email} onChange={(e) => update({ email: e.target.value })} />
      <TextField label="Password" type="password" value={form.admin.password} onChange={(e) => update({ password: e.target.value })}
        error={short} helperText="At least 8 characters" autoComplete="new-password" />
    </Box>
  );
};

const ReviewRow = ({ label, children }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 2, py: 1.25, borderBottom: '1px solid', borderColor: 'divider', '&:last-of-type': { border: 0 } }}>
    <Typography variant="body2" color="text.secondary">{label}</Typography>
    <Typography variant="body2" fontWeight={600} sx={{ wordBreak: 'break-word' }}>{children}</Typography>
  </Box>
);

const ReviewStep = ({ form }) => (
  <Box>
    <ReviewRow label="Name">{form.name}</ReviewRow>
    <ReviewRow label="Address">{form.domains[0] || `/o/${form.slug}`}</ReviewRow>
    {form.domains.length > 1 && <ReviewRow label="Other domains">{form.domains.slice(1).join(', ')}</ReviewRow>}
    <ReviewRow label="Theme">{themeLabel(form.theme)}{form.accent_color ? ` with ${form.accent_color}` : ''}</ReviewRow>
    <ReviewRow label="First admin">{form.admin.username ? `${form.admin.username} (${form.admin.email})` : 'None, add later'}</ReviewRow>
  </Box>
);

const stepValid = (step, form) => {
  if (step === 0) return form.name.trim() && form.slug;
  if (step === 3) {
    const a = form.admin;
    const any = a.username || a.email || a.password;
    return !any || (a.username && a.email.includes('@') && a.password.length >= 8);
  }
  return true;
};

const payload = (form) => ({
  name: form.name.trim(), slug: form.slug, tagline: form.tagline, contact_email: form.contact_email,
  domains: form.domains, theme: form.theme, accent_color: form.accent_color || null,
  admin: form.admin.username ? form.admin : undefined,
});

const StepBody = ({ step, form, set }) => {
  const Body = [IdentityStep, DomainStep, LookStep, AdminStep, ReviewStep][step];
  return <Body form={form} set={set} />;
};

const CreateOrgWizard = ({ open, onClose, onCreate }) => {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(EMPTY_ORG);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const fullScreen = useMediaQuery((t) => t.breakpoints.down('sm'));
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const close = () => { if (!saving) { onClose(); setStep(0); setForm(EMPTY_ORG); setError(''); } };
  const create = async () => {
    setSaving(true);
    setError('');
    try {
      await onCreate(payload(form));
      setStep(0);
      setForm(EMPTY_ORG);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create organization');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={close} maxWidth="md" fullWidth fullScreen={fullScreen}>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, pr: 1 }}>
        <Box sx={{ flex: 1 }}>New organization</Box>
        <IconButton onClick={close} aria-label="Close"><Close /></IconButton>
      </DialogTitle>
      <DialogContent>
        <Stepper activeStep={step} alternativeLabel sx={{ mb: 3, mt: 1, '& .MuiStepLabel-label': { display: { xs: 'none', sm: 'block' } } }}>
          {STEPS.map((label) => <Step key={label}><StepLabel>{label}</StepLabel></Step>)}
        </Stepper>
        <Typography variant="overline" color="text.secondary" sx={{ display: { sm: 'none' } }}>Step {step + 1} of {STEPS.length}: {STEPS[step]}</Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }} icon={<InfoOutlined />}>{error}</Alert>}
        <StepBody step={step} form={form} set={set} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={() => (step ? setStep(step - 1) : close())} disabled={saving}>{step ? 'Back' : 'Cancel'}</Button>
        <Box sx={{ flex: 1 }} />
        {step === 3 && !form.admin.username && <Button onClick={() => setStep(4)}>Skip</Button>}
        {step < STEPS.length - 1 ? (
          <Button variant="contained" onClick={() => setStep(step + 1)} disabled={!stepValid(step, form)}>Continue</Button>
        ) : (
          <Button variant="contained" onClick={create} disabled={saving}>{saving ? 'Creating...' : 'Create organization'}</Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default CreateOrgWizard;
