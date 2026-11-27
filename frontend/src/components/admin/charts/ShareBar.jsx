import { useState } from 'react';
import { Box, Tooltip, Typography, useTheme } from '@mui/material';
import { seriesColor, OTHER_COLOR } from './palette';
import Legend from './Legend';

const MAX_SEGMENTS = 6;

// One whole split into parts (e.g. storage by organization). Past six
// segments the remainder folds into "Other". 2px surface gaps separate parts.
const ShareBar = ({ items, format, height = 14 }) => {
  const theme = useTheme();
  const [active, setActive] = useState(null);
  const sorted = [...items].filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  const head = sorted.slice(0, MAX_SEGMENTS).map((item, i) => ({ ...item, color: item.color || seriesColor(theme, i) }));
  const rest = sorted.slice(MAX_SEGMENTS).reduce((sum, i) => sum + i.value, 0);
  const segments = rest ? [...head, { key: 'other', label: 'Other', value: rest, color: OTHER_COLOR[theme.palette.mode] }] : head;
  const total = segments.reduce((sum, s) => sum + s.value, 0);

  if (!total) return <Typography variant="body2" color="text.secondary">Nothing stored yet</Typography>;

  return (
    <Box>
      <Box sx={{ display: 'flex', gap: '2px', height, borderRadius: 1, overflow: 'hidden' }}>
        {segments.map((s) => (
          <Tooltip key={s.key} title={`${s.label}: ${format(s.value)} (${Math.round((s.value / total) * 100)}%)`} placement="top" arrow>
            <Box onPointerEnter={() => setActive(s.key)} onPointerLeave={() => setActive(null)}
              sx={{ flexGrow: s.value, flexBasis: 0, minWidth: 3, bgcolor: s.color, opacity: active && active !== s.key ? 0.5 : 1, transition: 'opacity 0.15s' }} />
          </Tooltip>
        ))}
      </Box>
      <Legend items={segments.map((s) => ({ label: `${s.label} · ${format(s.value)}`, color: s.color }))} sx={{ mt: 1.5 }} />
    </Box>
  );
};

export default ShareBar;
