import { useEffect, useState } from 'react';
import { Box, Grid, TextField, Button, Alert, InputAdornment, Typography } from '@mui/material';
import { Badge, Palette, Storage, Star, Save } from '@mui/icons-material';
import { platformAPI } from '../../../../services/api';
import { SectionCard, SwitchRow } from '../../details/fields';
import { ThemePickerWithPreview, AccentField, QuotaMeter, slugify, errorText } from '../shared';

const toForm = (org) => ({
  name: org.name, slug: org.slug, tagline: org.tagline || '', contact_email: org.contact_email || '',
  theme: org.theme, accent_color: org.accent_color || '', storage_quota_mb: org.storage_quota_mb ?? '',
});

const changedFields = (form, org) => {
  const base = toForm(org);
  const diff = Object.fromEntries(Object.entries(form).filter(([k, v]) => v !== base[k]));
  if ('accent_color' in diff) diff.accent_color = diff.accent_color || null;
  if ('storage_quota_mb' in diff) diff.storage_quota_mb = diff.storage_quota_mb === '' ? null : Number(diff.storage_quota_mb);
  return diff;
};

const useStorageUsage = (orgId) => {
  const [usage, setUsage] = useState(null);
  useEffect(() => {
    platformAPI.orgAnalytics(orgId, 7).then((r) => setUsage(r.data.inventory)).catch(() => {});
  }, [orgId]);
  return usage;
};

const IdentityCard = ({ form, set, org }) => (
  <SectionCard icon={<Badge />} title="Identity" subtitle="Name and addresses">
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TextField fullWidth label="Name" value={form.name} onChange={(e) => set({ name: e.target.value })} />
      <TextField fullWidth label="Slug" value={form.slug} onChange={(e) => set({ slug: slugify(e.target.value) })}
        helperText={form.slug !== org.slug ? `Links using /o/${org.slug} will stop working` : 'Fallback address when no domain is used'}
        error={form.slug !== org.slug}
        slotProps={{ input: { startAdornment: <InputAdornment position="start">/o/</InputAdornment> }, htmlInput: { style: { fontFamily: 'monospace' } } }} />
      <TextField fullWidth label="Tagline" value={form.tagline} onChange={(e) => set({ tagline: e.target.value })} />
      <TextField fullWidth type="email" label="Contact email" value={form.contact_email} onChange={(e) => set({ contact_email: e.target.value })} />
    </Box>
  </SectionCard>
);

const LimitsCard = ({ form, set, org, usage, onMakeDefault }) => (
  <SectionCard icon={<Storage />} title="Limits & role" subtitle="Storage quota and platform default">
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TextField fullWidth type="number" label="Storage quota" value={form.storage_quota_mb}
        onChange={(e) => set({ storage_quota_mb: e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10) || 0) })}
        helperText="Uploads are refused once the quota is reached. Empty means unlimited."
        slotProps={{ input: { endAdornment: <InputAdornment position="end">MB</InputAdornment> }, htmlInput: { min: 0 } }} />
      {usage && (
        <Box>
          <Typography variant="overline" color="text.secondary">Current usage</Typography>
          <QuotaMeter used={usage.storage_bytes} quota={form.storage_quota_mb ? form.storage_quota_mb * 1024 * 1024 : null} />
          <Typography variant="caption" color="text.secondary">{usage.photos.toLocaleString()} photos in {usage.galleries} galleries</Typography>
        </Box>
      )}
      <SwitchRow icon={<Star />} label="Default organization"
        description={org.is_default ? 'Serves the main domain and any unknown host' : 'Make this the site for the main domain and unknown hosts'}
        checked={org.is_default} onChange={(v) => v && !org.is_default && onMakeDefault()} />
    </Box>
  </SectionCard>
);

const SettingsTab = ({ org, onUpdate }) => {
  const [form, setForm] = useState(toForm(org));
  const [status, setStatus] = useState({ error: '', saved: false, saving: false });
  const usage = useStorageUsage(org.id);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const diff = changedFields(form, org);
  const dirty = Object.keys(diff).length > 0;

  useEffect(() => setForm(toForm(org)), [org]);

  const save = async (data = diff) => {
    setStatus({ error: '', saved: false, saving: true });
    try {
      await onUpdate(data);
      setStatus({ error: '', saved: true, saving: false });
    } catch (err) {
      setStatus({ error: errorText(err, 'Failed to save'), saved: false, saving: false });
    }
  };

  return (
    <Box>
      {status.error && <Alert severity="error" sx={{ mb: 2 }}>{status.error}</Alert>}
      {status.saved && !dirty && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setStatus((s) => ({ ...s, saved: false }))}>Settings saved</Alert>}
      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 7 }} sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <IdentityCard form={form} set={set} org={org} />
          <SectionCard icon={<Palette />} title="Look" subtitle="Default public theme and accent">
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              <ThemePickerWithPreview value={form.theme} onChange={(theme) => set({ theme })} accent={form.accent_color} slug={org.slug}
                note="Hover a theme to preview it on this organization's site. Save to apply." />
              <AccentField value={form.accent_color} onChange={(accent_color) => set({ accent_color })} />
            </Box>
          </SectionCard>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <LimitsCard form={form} set={set} org={org} usage={usage} onMakeDefault={() => save({ is_default: true })} />
        </Grid>
      </Grid>
      <SaveBar dirty={dirty} saving={status.saving} onSave={() => save()} onReset={() => setForm(toForm(org))} />
    </Box>
  );
};

const SaveBar = ({ dirty, saving, onSave, onReset }) => (
  <Box sx={{
    position: 'sticky', bottom: 16, mt: 2.5, display: 'flex', justifyContent: 'flex-end', gap: 1, p: 1.25, borderRadius: 2,
    bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', boxShadow: 6,
    opacity: dirty ? 1 : 0, transform: dirty ? 'none' : 'translateY(8px)', pointerEvents: dirty ? 'auto' : 'none', transition: 'all 0.2s',
  }}>
    <Typography variant="body2" color="text.secondary" sx={{ flex: 1, alignSelf: 'center', pl: 1 }}>You have unsaved changes</Typography>
    <Button onClick={onReset} disabled={saving}>Discard</Button>
    <Button variant="contained" startIcon={<Save />} onClick={onSave} disabled={saving}>{saving ? 'Saving...' : 'Save changes'}</Button>
  </Box>
);

export default SettingsTab;
