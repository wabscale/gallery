import { useState } from 'react';
import { Box, Button, Chip, TextField, Slider, Typography } from '@mui/material';
import {
  LockOutlined, PublicOutlined, Password, Download, AlternateEmail, BrandingWatermark,
  FavoriteBorder, Link as LinkIcon,
} from '@mui/icons-material';
import { ToggleRow, SelectField, Segmented, GroupLabel } from './DefaultsControls';
import { POSITION_OPTIONS, SORT_OPTIONS, ASPECT_OPTIONS, HOVER_OPTIONS, THEME_OPTIONS } from './syncFormat';

const VISIBILITY = [
  { value: false, label: 'Private', icon: <LockOutlined /> },
  { value: true, label: 'Public', icon: <PublicOutlined /> },
];

const PasswordControl = ({ value, set, disabled }) => {
  const [editing, setEditing] = useState(false);
  const pending = value.password !== undefined && value.password !== '';
  if (value.has_password && !value.clear_password && !editing && !pending) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Chip size="small" color="primary" variant="outlined" icon={<Password />} label="Password set" />
        <Button size="small" disabled={disabled} onClick={() => setEditing(true)}>Change</Button>
        <Button size="small" color="error" disabled={disabled} onClick={() => set({ clear_password: true, password: '' })}>Remove</Button>
      </Box>
    );
  }
  return (
    <TextField size="small" fullWidth type="password" label="Default password (optional)" autoComplete="new-password"
      value={value.password || ''} disabled={disabled} onChange={(e) => set({ password: e.target.value, clear_password: false })}
      helperText={value.clear_password ? 'The default password will be removed when you save' : 'Leave empty for no password'} />
  );
};

export const AccessSection = ({ value, set, disabled }) => (
  <>
    <GroupLabel>Access</GroupLabel>
    <Segmented value={!!value.is_public} options={VISIBILITY} disabled={disabled} onChange={(v) => set({ is_public: v })} />
    <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.75, mb: 1 }}>
      {value.is_public ? 'Listed on your public site as soon as they are imported.' : 'Hidden from your site; share them with a link.'}
    </Typography>
    <Box sx={{ my: 1.5 }}><PasswordControl value={value} set={set} disabled={disabled} /></Box>
    <ToggleRow icon={<Download />} label="Allow downloads" description="Visitors can download photos and the full ZIP"
      checked={value.allow_download} disabled={disabled} onChange={(v) => set({ allow_download: v })} />
    <ToggleRow icon={<AlternateEmail />} label="Ask for an email" description="Visitors leave their email before viewing"
      checked={value.collect_emails} disabled={disabled} onChange={(v) => set({ collect_emails: v })} />
    <ToggleRow icon={<LinkIcon />} label="Create a client link" description="Each gallery gets its own private share link"
      checked={value.create_share_link} disabled={disabled} onChange={(v) => set({ create_share_link: v })} />
  </>
);

export const WatermarkSection = ({ value, set, disabled }) => (
  <>
    <GroupLabel>Watermark</GroupLabel>
    <ToggleRow icon={<BrandingWatermark />} label="Watermark photos" description="Text stamped on previews and downloads"
      checked={value.watermark_enabled} disabled={disabled} onChange={(v) => set({ watermark_enabled: v })}>
      <TextField size="small" fullWidth label="Watermark text" value={value.watermark_text || ''} disabled={disabled}
        onChange={(e) => set({ watermark_text: e.target.value })} placeholder="Your studio name" />
      <SelectField label="Position" value={value.watermark_position} options={POSITION_OPTIONS} disabled={disabled}
        onChange={(v) => set({ watermark_position: v })} />
      <Box sx={{ px: 0.5 }}>
        <Typography variant="caption" color="text.secondary">Opacity {value.watermark_opacity}%</Typography>
        <Slider size="small" min={5} max={100} step={5} value={value.watermark_opacity || 30} disabled={disabled}
          onChange={(_, v) => set({ watermark_opacity: v })} aria-label="Watermark opacity" />
      </Box>
    </ToggleRow>
  </>
);

export const ProofingSection = ({ value, set, disabled }) => (
  <>
    <GroupLabel>Client proofing</GroupLabel>
    <ToggleRow icon={<FavoriteBorder />} label="Let clients pick favorites" description="Clients heart photos and submit a selection"
      checked={value.proofing_enabled} disabled={disabled} onChange={(v) => set({ proofing_enabled: v })}>
      <TextField size="small" fullWidth type="number" label="Selection limit" value={value.proofing_limit ?? ''} disabled={disabled}
        onChange={(e) => set({ proofing_limit: e.target.value === '' ? null : Number(e.target.value) })}
        helperText="Leave empty for no limit" slotProps={{ htmlInput: { min: 1 } }} />
    </ToggleRow>
  </>
);

export const DisplaySection = ({ value, set, disabled }) => (
  <>
    <GroupLabel>Display</GroupLabel>
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5, mt: 1 }}>
      <SelectField label="Photo order" value={value.image_sort} options={SORT_OPTIONS} disabled={disabled}
        onChange={(v) => set({ image_sort: v })} />
      <SelectField label="Thumbnail shape" value={value.thumbnail_aspect_ratio} options={ASPECT_OPTIONS} disabled={disabled}
        onChange={(v) => set({ thumbnail_aspect_ratio: v })} />
      <SelectField label="Cover hover effect" value={value.hover_animation} options={HOVER_OPTIONS} disabled={disabled}
        onChange={(v) => set({ hover_animation: v })} />
      <SelectField label="Theme" value={value.display_theme || ''} disabled={disabled}
        options={[{ value: '', label: 'Organization default' }, ...THEME_OPTIONS]}
        onChange={(v) => set({ display_theme: v || null })} />
      <TextField size="small" fullWidth label="Category" value={value.category || ''} disabled={disabled}
        onChange={(e) => set({ category: e.target.value })} placeholder="e.g. Weddings" sx={{ gridColumn: { sm: '1 / -1' } }}
        helperText="Groups galleries in the collection filters" />
    </Box>
  </>
);
