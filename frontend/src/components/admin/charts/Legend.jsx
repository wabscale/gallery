import { Box, Typography } from '@mui/material';

// Series key: a colored mark beside text-colored labels.
const Legend = ({ items, sx }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, ...sx }}>
    {items.map((item) => (
      <Box key={item.label} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        <Box sx={{ width: item.line ? 14 : 10, height: item.line ? 2 : 10, borderRadius: item.line ? 1 : 0.5, bgcolor: item.color }} />
        <Typography variant="caption" color="text.secondary">{item.label}</Typography>
      </Box>
    ))}
  </Box>
);

export default Legend;
