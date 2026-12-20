import { Box, Chip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { InfoOutlined } from '@mui/icons-material';
import { AccessSection, WatermarkSection, ProofingSection, DisplaySection } from './DefaultsSections';
import { THEME_OPTIONS } from './syncFormat';

// What the server expects: the password is write-only, has_password is display-only.
export const defaultsPayload = (draft) => {
  const { has_password: _hasPassword, password, clear_password: clearPassword, ...rest } = draft;
  return { ...rest, ...(password ? { password } : {}), ...(clearPassword ? { clear_password: true } : {}) };
};

const summaryParts = (d) => {
  const willHavePassword = d.password ? true : d.clear_password ? false : d.has_password;
  return [
    d.is_public ? 'Public' : 'Private',
    willHavePassword && 'Password',
    d.allow_download ? 'Downloads on' : 'No downloads',
    d.collect_emails && 'Email gate',
    d.watermark_enabled && (d.watermark_text ? `Watermark "${d.watermark_text}"` : 'Watermark'),
    d.proofing_enabled && (d.proofing_limit ? `Proofing (up to ${d.proofing_limit})` : 'Proofing'),
    d.create_share_link && 'Client link',
    d.display_theme && THEME_OPTIONS.find((t) => t.value === d.display_theme)?.label,
    d.category && d.category,
  ].filter(Boolean);
};

export const DefaultsSummary = ({ value, dense }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
    {summaryParts(value).map((part) => (
      <Chip key={part} label={part} size="small" variant="outlined"
        sx={{ height: dense ? 22 : 24, fontWeight: 600, fontSize: '0.72rem', borderColor: (t) => alpha(t.palette.primary.main, 0.3) }} />
    ))}
  </Box>
);

// Settings every gallery created by the Drive sync starts with.
const GalleryDefaultsEditor = ({ value, onChange, disabled }) => {
  const set = (patch) => onChange({ ...value, ...patch });
  return (
    <Box>
      <Box sx={{
        display: 'flex', gap: 1.25, alignItems: 'flex-start', p: 1.5, mb: 2, borderRadius: 2,
        bgcolor: (t) => alpha(t.palette.primary.main, 0.05), border: '1px dashed', borderColor: (t) => alpha(t.palette.primary.main, 0.25),
      }}>
        <InfoOutlined sx={{ fontSize: 18, color: 'primary.main', mt: 0.25 }} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 0.75 }}>
            New galleries will start like this. Changes apply to galleries created from now on; existing ones keep their settings.
          </Typography>
          <DefaultsSummary value={value} dense />
        </Box>
      </Box>
      <AccessSection value={value} set={set} disabled={disabled} />
      <WatermarkSection value={value} set={set} disabled={disabled} />
      <ProofingSection value={value} set={set} disabled={disabled} />
      <DisplaySection value={value} set={set} disabled={disabled} />
    </Box>
  );
};

export default GalleryDefaultsEditor;
