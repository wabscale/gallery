import { Box, Paper, Typography, TextField, InputAdornment, MenuItem } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { intervalLabel } from './syncFormat';

// A titled panel used across the Drive sync page.
export const SectionCard = ({ icon, title, subtitle, action, children, sx, contentSx }) => (
  <Paper sx={{
    borderRadius: 3, border: '1px solid', borderColor: (t) => alpha(t.palette.primary.main, 0.15),
    overflow: 'hidden', ...sx,
  }}>
    {title && (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: { xs: 2, sm: 2.5 }, pt: 2.25, pb: 1.5 }}>
        {icon && (
          <Box sx={{
            display: 'flex', p: 0.85, borderRadius: 1.5, color: 'primary.main',
            bgcolor: (t) => alpha(t.palette.primary.main, 0.1), '& svg': { fontSize: 18 },
          }}>{icon}</Box>
        )}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ lineHeight: 1.3 }}>{title}</Typography>
          {subtitle && <Typography variant="caption" color="text.secondary" component="div">{subtitle}</Typography>}
        </Box>
        {action}
      </Box>
    )}
    <Box sx={{ px: { xs: 2, sm: 2.5 }, pb: 2.5, pt: title ? 0 : 2.5, ...contentSx }}>{children}</Box>
  </Paper>
);

export const InstagramField = ({ value, onChange, disabled, size }) => (
  <TextField fullWidth size={size} label="Photographer Instagram" value={value || ''} disabled={disabled}
    onChange={(e) => onChange(e.target.value.replace(/^@+/, ''))} placeholder="yourhandle"
    helperText="Credited as Photographer on every new gallery"
    slotProps={{ input: { startAdornment: <InputAdornment position="start">@</InputAdornment> } }} />
);

export const IntervalSelect = ({ value, intervals, onChange, disabled, size }) => (
  <TextField select fullWidth size={size} label="Check for new photos" value={value} disabled={disabled}
    onChange={(e) => onChange(Number(e.target.value))}
    helperText="New folders and photos are picked up on this schedule">
    {intervals.map((m) => <MenuItem key={m} value={m}>{intervalLabel(m)}</MenuItem>)}
  </TextField>
);

// Small glowing dot; pulses while live.
export const PulseDot = ({ color = 'success', live = true, size = 8 }) => (
  <Box component="span" sx={{
    position: 'relative', display: 'inline-flex', width: size, height: size, flexShrink: 0,
    '&::before, &::after': {
      content: '""', position: 'absolute', inset: 0, borderRadius: '50%', bgcolor: live ? `${color}.main` : 'text.disabled',
    },
    '&::after': live ? {
      animation: 'syncPulse 1.8s ease-out infinite',
      '@keyframes syncPulse': { '0%': { transform: 'scale(1)', opacity: 0.7 }, '100%': { transform: 'scale(2.8)', opacity: 0 } },
      '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
    } : { display: 'none' },
  }} />
);
