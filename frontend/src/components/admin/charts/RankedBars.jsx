import { Box, Typography, useTheme } from '@mui/material';
import { seriesColor } from './palette';
import { formatCount } from './format';

// Horizontal ranking (top galleries, referrers): label above a thin bar,
// value at the tip. `leading` renders an optional thumbnail/icon per row.
const RankedBars = ({ items, format = formatCount, colorIndex = 0, emptyText = 'No data yet' }) => {
  const theme = useTheme();
  const max = Math.max(1, ...items.map((i) => i.value));
  const color = seriesColor(theme, colorIndex);
  if (!items.length) {
    return <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>{emptyText}</Typography>;
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {items.map((item) => (
        <Box key={item.key} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
          {item.leading}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 0.5 }}>
              <Typography variant="body2" fontWeight={600} noWrap sx={{ flex: 1, minWidth: 0 }}>{item.label}</Typography>
              {item.secondary && <Typography variant="caption" color="text.secondary" noWrap>{item.secondary}</Typography>}
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ flex: 1, height: 8, borderRadius: '0 4px 4px 0', bgcolor: 'action.hover', overflow: 'hidden' }}>
                <Box sx={{ width: `${(item.value / max) * 100}%`, minWidth: item.value ? 3 : 0, height: '100%', borderRadius: '0 4px 4px 0', bgcolor: color, transition: 'width 0.6s ease' }} />
              </Box>
              <Typography variant="caption" fontWeight={700} sx={{ minWidth: 36, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                {format(item.value)}
              </Typography>
            </Box>
          </Box>
        </Box>
      ))}
    </Box>
  );
};

export default RankedBars;
