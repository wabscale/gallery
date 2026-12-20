import { Box, Typography, Switch, TextField, MenuItem } from '@mui/material';
import { alpha } from '@mui/material/styles';

// One labelled on/off setting with an explanation.
export const ToggleRow = ({ icon, label, description, checked, onChange, disabled, children }) => (
  <Box sx={{ py: 1.25, '& + &': { borderTop: '1px solid', borderColor: 'divider' } }}>
    <Box component="label" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, cursor: disabled ? 'default' : 'pointer' }}>
      <Box sx={{ display: 'flex', color: checked ? 'primary.main' : 'text.secondary', '& svg': { fontSize: 20 }, transition: 'color .2s' }}>{icon}</Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={600}>{label}</Typography>
        {description && <Typography variant="caption" color="text.secondary" component="div">{description}</Typography>}
      </Box>
      <Switch size="small" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </Box>
    {children && checked && <Box sx={{ pl: { xs: 0, sm: 4.5 }, pt: 1.5, display: 'grid', gap: 1.5 }}>{children}</Box>}
  </Box>
);

export const SelectField = ({ label, value, options, onChange, disabled, helperText }) => (
  <TextField select fullWidth size="small" label={label} value={value ?? ''} disabled={disabled} helperText={helperText}
    onChange={(e) => onChange(e.target.value)}>
    {options.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
  </TextField>
);

// Two-way segmented choice, e.g. Private / Public.
export const Segmented = ({ value, options, onChange, disabled }) => (
  <Box role="radiogroup" sx={{
    display: 'grid', gridTemplateColumns: `repeat(${options.length}, 1fr)`, p: 0.5, gap: 0.5, borderRadius: 2,
    bgcolor: (t) => alpha(t.palette.text.primary, 0.04), border: '1px solid', borderColor: 'divider',
  }}>
    {options.map((o) => {
      const active = o.value === value;
      return (
        <Box key={String(o.value)} component="button" type="button" role="radio" aria-checked={active} disabled={disabled}
          onClick={() => onChange(o.value)} sx={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.75, py: 0.9, px: 1, border: 0,
            borderRadius: 1.5, font: 'inherit', fontSize: '0.85rem', fontWeight: 600, cursor: disabled ? 'default' : 'pointer',
            color: active ? 'primary.main' : 'text.secondary', transition: 'all .2s',
            bgcolor: active ? 'background.paper' : 'transparent',
            boxShadow: (t) => (active ? `0 1px 3px ${alpha('#000', 0.25)}, inset 0 0 0 1px ${alpha(t.palette.primary.main, 0.35)}` : 'none'),
            '& svg': { fontSize: 18 },
          }}>
          {o.icon}{o.label}
        </Box>
      );
    })}
  </Box>
);

export const GroupLabel = ({ children }) => (
  <Typography variant="overline" color="text.secondary" component="div"
    sx={{ letterSpacing: '0.1em', lineHeight: 1.6, mt: 2, mb: 0.25, '&:first-of-type': { mt: 0 } }}>
    {children}
  </Typography>
);
