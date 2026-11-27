import { useState } from 'react';
import { Box, Typography, useTheme } from '@mui/material';
import { sequentialColor } from './palette';
import { formatCount } from './format';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hourLabel = (h) => (h === 0 ? '12a' : h < 12 ? `${h}a` : h === 12 ? '12p' : `${h - 12}p`);

// Weekday x hour grid (Monday first) shaded on one sequential hue.
const Heatmap = ({ grid, unit = 'views' }) => {
  const theme = useTheme();
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...grid.flat());
  const total = grid.flat().reduce((a, b) => a + b, 0);

  return (
    <Box>
      <Box sx={{ overflowX: 'auto', pb: 0.5 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: '32px repeat(24, minmax(14px, 1fr))', gap: '2px', minWidth: 420 }}>
          {grid.map((row, d) => [
            <Typography key={`d${d}`} variant="caption" color="text.secondary" sx={{ alignSelf: 'center', fontSize: '0.68rem' }}>{DAYS[d]}</Typography>,
            ...row.map((v, h) => (
              <Box
                key={`${d}-${h}`}
                onPointerEnter={() => setHover({ d, h, v })}
                onPointerLeave={() => setHover(null)}
                sx={{
                  aspectRatio: '1', borderRadius: '3px', bgcolor: sequentialColor(theme, v / max),
                  outline: hover?.d === d && hover?.h === h ? `2px solid ${theme.palette.text.primary}` : 'none',
                  outlineOffset: -1,
                }}
              />
            )),
          ])}
          <span />
          {Array.from({ length: 24 }, (_, h) => (
            <Typography key={h} variant="caption" color="text.secondary" sx={{ fontSize: '0.62rem', textAlign: 'center' }}>
              {h % 3 === 0 ? hourLabel(h) : ''}
            </Typography>
          ))}
        </Box>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mt: 1, minHeight: 20 }}>
        <Typography variant="caption" color="text.secondary">
          {hover ? `${DAYS[hover.d]} ${hourLabel(hover.h)}: ${formatCount(hover.v)} ${unit}` : `${formatCount(total)} ${unit} in this period`}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Typography variant="caption" color="text.secondary">Less</Typography>
          {[0.01, 0.25, 0.5, 0.75, 1].map((t) => <Box key={t} sx={{ width: 10, height: 10, borderRadius: '2px', bgcolor: sequentialColor(theme, t) }} />)}
          <Typography variant="caption" color="text.secondary">More</Typography>
        </Box>
      </Box>
    </Box>
  );
};

export default Heatmap;
