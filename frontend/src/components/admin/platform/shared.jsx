import { useState } from 'react';
import { Box, Chip, LinearProgress, Typography, ButtonBase, TextField, InputAdornment } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Check } from '@mui/icons-material';
import LivePreview from '../site/LivePreview';
import { SITE_THEMES, THEME_IDS } from '../../../site/themes';
import { formatBytes } from '../charts';

export const themeLabel = (id) => SITE_THEMES[id]?.label || id;

export const orgAddress = (org) => org.primary_domain || org.domains?.find((d) => d.is_primary)?.domain || `/o/${org.slug}`;

export const slugify = (value) => value.toLowerCase().trim()
  .replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100);

export const errorText = (err, fallback) => err?.response?.data?.error || fallback;

export const OrgStatusChip = ({ org, size = 'small' }) => (
  <Box sx={{ display: 'inline-flex', gap: 0.75, flexWrap: 'wrap' }}>
    <Chip
      size={size}
      label={org.is_active ? 'Active' : 'Suspended'}
      color={org.is_active ? 'success' : 'error'}
      variant="outlined"
      sx={{ height: 22, fontWeight: 600, fontSize: '0.7rem' }}
    />
    {org.is_default && <Chip size={size} label="Default" color="primary" variant="outlined" sx={{ height: 22, fontWeight: 600, fontSize: '0.7rem' }} />}
  </Box>
);

const quotaTone = (ratio) => (ratio >= 0.95 ? 'error' : ratio >= 0.8 ? 'warning' : 'primary');

// Storage used against an optional quota. Without a quota it shows usage only.
export const QuotaMeter = ({ used, quota, compact }) => {
  const ratio = quota ? Math.min(1, used / quota) : 0;
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant={compact ? 'body2' : 'body2'} fontWeight={600} noWrap sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {formatBytes(used)}
        <Typography component="span" variant="caption" color="text.secondary">
          {quota ? ` of ${formatBytes(quota)}` : ' · no quota'}
        </Typography>
      </Typography>
      {quota ? (
        <LinearProgress
          variant="determinate"
          value={ratio * 100}
          color={quotaTone(ratio)}
          aria-label={`${Math.round(ratio * 100)}% of storage quota used`}
          sx={{ mt: 0.5, height: 5, borderRadius: 3, bgcolor: 'action.hover' }}
        />
      ) : null}
    </Box>
  );
};

// A tiny mock of each public theme: page background, heading font and accent.
const ThemeSwatch = ({ spec, accent }) => (
  <Box sx={{ width: '100%', aspectRatio: '16 / 10', borderRadius: 1, overflow: 'hidden', bgcolor: spec.background, border: '1px solid', borderColor: alpha(spec.text, 0.12), p: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
    <Typography sx={{ fontFamily: spec.headingFont, textTransform: spec.headingTransform, fontWeight: spec.headingWeight, color: spec.text, fontSize: '0.95rem', lineHeight: 1 }}>
      Aa
    </Typography>
    <Box sx={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '3px' }}>
      {[0.5, 0.3, 0.42].map((o) => <Box key={o} sx={{ bgcolor: alpha(spec.text, o * 0.5), borderRadius: `${Math.min(spec.radius, 4)}px` }} />)}
    </Box>
    <Box sx={{ height: 4, width: '40%', borderRadius: 1, bgcolor: accent || spec.accent }} />
  </Box>
);

export const ThemePicker = ({ value, onChange, accent, onPreview }) => (
  <Box role="radiogroup" aria-label="Site theme" onMouseLeave={() => onPreview?.(null)}
    sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' }, gap: 1.25 }}>
    {THEME_IDS.map((id) => {
      const spec = SITE_THEMES[id];
      const selected = value === id;
      return (
        <ButtonBase
          key={id}
          role="radio"
          aria-checked={selected}
          onClick={() => onChange(id)}
          onMouseEnter={() => onPreview?.(id)}
          onFocus={() => onPreview?.(id)}
          title={spec.description}
          sx={{
            position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0.75, p: 1,
            borderRadius: 2, border: '1px solid', textAlign: 'left',
            borderColor: selected ? 'primary.main' : 'divider',
            boxShadow: (t) => (selected ? `0 0 0 1px ${t.palette.primary.main} inset` : 'none'),
            bgcolor: (t) => (selected ? alpha(t.palette.primary.main, 0.06) : 'transparent'),
            '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
          }}
        >
          <ThemeSwatch spec={spec} accent={selected ? accent : null} />
          <Typography variant="caption" fontWeight={700}>{spec.label}</Typography>
          {selected && (
            <Box sx={{ position: 'absolute', top: 6, right: 6, width: 18, height: 18, borderRadius: '50%', bgcolor: 'primary.main', color: 'primary.contrastText', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Check sx={{ fontSize: 13 }} />
            </Box>
          )}
        </ButtonBase>
      );
    })}
  </Box>
);

// Native color input paired with a hex text field. Empty means theme default.
export const AccentField = ({ value, onChange, label = 'Accent color' }) => (
  <TextField
    size="small"
    fullWidth
    label={label}
    value={value || ''}
    placeholder="Theme default"
    onChange={(e) => onChange(e.target.value)}
    helperText="Optional. Leave empty to use the theme's own accent."
    slotProps={{
      input: {
        startAdornment: (
          <InputAdornment position="start">
            <Box component="input" type="color" aria-label="Pick accent color" value={/^#[0-9a-f]{6}$/i.test(value || '') ? value : '#888888'}
              onChange={(e) => onChange(e.target.value)}
              sx={{ width: 26, height: 26, p: 0, border: 'none', bgcolor: 'transparent', cursor: 'pointer' }} />
          </InputAdornment>
        ),
      },
    }}
  />
);

export const MetaItem = ({ icon, children }) => (
  <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, color: 'text.secondary', minWidth: 0, '& svg': { fontSize: 16 } }}>
    {icon}
    <Typography variant="body2" color="text.secondary" noWrap>{children}</Typography>
  </Box>
);


// Theme choices with a live preview of a site underneath. `slug` is the
// organization whose site is shown; `note` explains when it is a sample.
export const ThemePickerWithPreview = ({ value, onChange, accent, slug, note }) => {
  const [hovered, setHovered] = useState(null);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <ThemePicker value={value} onChange={onChange} accent={accent} onPreview={setHovered} />
      {slug && (
        <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
          <LivePreview slug={slug} themeId={hovered || value} accent={accent || null} hovering={!!hovered && hovered !== value}
            height={700} note={note} />
        </Box>
      )}
    </Box>
  );
};
