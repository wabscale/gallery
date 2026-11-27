import { Box, Typography } from '@mui/material';

// Floating tooltip positioned inside a relatively positioned chart box.
// Flips to the left of the pointer near the right edge.
const ChartTooltip = ({ x, y, containerWidth, title, rows }) => {
  const flip = x > containerWidth * 0.6;
  return (
    <Box
      role="tooltip"
      sx={{
        position: 'absolute', top: Math.max(0, y), left: x, pointerEvents: 'none', zIndex: 2,
        transform: flip ? 'translate(calc(-100% - 12px), -50%)' : 'translate(12px, -50%)',
        minWidth: 140, px: 1.5, py: 1, borderRadius: 1.5,
        bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider',
        boxShadow: (theme) => (theme.palette.mode === 'dark' ? '0 8px 24px rgba(0,0,0,0.5)' : '0 8px 24px rgba(0,0,0,0.12)'),
      }}
    >
      <Typography variant="caption" fontWeight={700} component="div" sx={{ mb: 0.5 }}>{title}</Typography>
      {rows.map((row) => (
        <Box key={row.label} sx={{ display: 'flex', alignItems: 'center', gap: 1, lineHeight: 1.7 }}>
          {row.color && <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: row.color, flexShrink: 0 }} />}
          <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>{row.label}</Typography>
          <Typography variant="caption" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>{row.value}</Typography>
        </Box>
      ))}
    </Box>
  );
};

export default ChartTooltip;
