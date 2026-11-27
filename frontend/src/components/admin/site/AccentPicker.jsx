import { useState, useEffect } from 'react';
import { Box, ButtonBase, TextField, Tooltip, Typography, InputAdornment } from '@mui/material';
import { Check, AutoAwesome } from '@mui/icons-material';

const PRESETS = ['#00d9d9', '#2563eb', '#7c3aed', '#db2777', '#dc2626', '#ea580c', '#ca8a04', '#16a34a', '#0d9488', '#9a3412', '#8b5e3c', '#111111'];
const HEX = /^#[0-9a-fA-F]{6}$/;

const Swatch = ({ color, selected, onClick, label, children }) => (
  <Tooltip title={label}>
    <ButtonBase onClick={onClick} aria-label={label} aria-pressed={selected} sx={{
      width: 36, height: 36, borderRadius: '50%', bgcolor: color, color: '#fff',
      border: '2px solid', borderColor: selected ? 'text.primary' : 'transparent',
      boxShadow: (t) => `inset 0 0 0 2px ${t.palette.background.paper}`,
      '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
    }}>
      {children || (selected && <Check sx={{ fontSize: 18, filter: 'drop-shadow(0 0 2px rgba(0,0,0,0.6))' }} />)}
    </ButtonBase>
  </Tooltip>
);

// Accent color: theme default, a preset, or any hex value.
const AccentPicker = ({ value, themeDefault, onChange }) => {
  const [custom, setCustom] = useState(value || '');
  useEffect(() => setCustom(value || ''), [value]);

  const commitCustom = (v) => {
    setCustom(v);
    if (HEX.test(v)) onChange(v.toLowerCase());
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        <Swatch color={themeDefault} selected={!value} onClick={() => onChange(null)} label="Theme default">
          <AutoAwesome sx={{ fontSize: 16, filter: 'drop-shadow(0 0 2px rgba(0,0,0,0.6))' }} />
        </Swatch>
        {PRESETS.map((c) => <Swatch key={c} color={c} selected={value === c} onClick={() => onChange(c)} label={c} />)}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Box component="input" type="color" value={HEX.test(custom) ? custom : themeDefault} onChange={(e) => commitCustom(e.target.value)}
          aria-label="Pick a custom color" sx={{ width: 40, height: 40, p: 0, border: 'none', bgcolor: 'transparent', cursor: 'pointer' }} />
        <TextField size="small" label="Custom hex" value={custom} onChange={(e) => commitCustom(e.target.value)}
          error={!!custom && !HEX.test(custom)} placeholder={themeDefault}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Box sx={{ width: 14, height: 14, borderRadius: 0.5, bgcolor: HEX.test(custom) ? custom : themeDefault }} /></InputAdornment> } }}
          sx={{ maxWidth: 200 }} />
      </Box>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>
        Used for buttons, links and highlights across your public site.
      </Typography>
    </Box>
  );
};

export default AccentPicker;
