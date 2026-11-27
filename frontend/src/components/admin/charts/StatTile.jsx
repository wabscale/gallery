import { Box, Typography, Skeleton } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ArrowUpward, ArrowDownward } from '@mui/icons-material';
import { ListShell } from '../common/DataList';
import { percentChange } from './format';
import Sparkline from './Sparkline';

export const Delta = ({ current, previous, upIsGood = true, period = 'previous period' }) => {
  const change = percentChange(current, previous);
  if (change === null) {
    return <Typography variant="caption" color="text.secondary">New this period</Typography>;
  }
  const rounded = Math.round(change);
  const flat = rounded === 0;
  const good = flat ? null : (rounded > 0) === upIsGood;
  const tone = flat ? 'text.secondary' : good ? 'success.main' : 'error.main';
  const Icon = rounded > 0 ? ArrowUpward : ArrowDownward;
  return (
    <Box title={`Compared with the ${period}`} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25 }}>
      <Box component="span" sx={{
        display: 'inline-flex', alignItems: 'center', gap: 0.25, px: 0.75, py: 0.125, borderRadius: 1,
        fontSize: '0.72rem', fontWeight: 700, color: tone,
        bgcolor: (theme) => (flat ? 'action.hover' : alpha(theme.palette[good ? 'success' : 'error'].main, 0.12)),
      }}>
        {!flat && <Icon sx={{ fontSize: 12 }} />}
        {flat ? 'No change' : `${Math.abs(rounded)}%`}
      </Box>
    </Box>
  );
};

// KPI tile: label, value, optional delta against the previous period and a
// sparkline of the current period.
const StatTile = ({ icon, label, value, current, previous, trend, hint, upIsGood, loading }) => (
  <ListShell sx={{ p: { xs: 1.75, sm: 2.25 }, display: 'flex', flexDirection: 'column', gap: 0.75, minWidth: 0, height: '100%' }}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary', '& svg': { fontSize: 18 } }}>
      {icon}
      <Typography variant="body2" fontWeight={600} color="text.secondary" noWrap>{label}</Typography>
    </Box>
    {loading ? <Skeleton width="60%" height={40} /> : (
      <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 1 }}>
        <Typography sx={{ fontSize: { xs: '1.5rem', sm: '1.85rem' }, fontWeight: 700, lineHeight: 1.1, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }} noWrap>
          {value}
        </Typography>
        {trend && <Box sx={{ display: { xs: 'none', sm: 'block' } }}><Sparkline values={trend} /></Box>}
      </Box>
    )}
    <Box sx={{ minHeight: 20, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
      {!loading && previous !== undefined && <Delta current={current} previous={previous} upIsGood={upIsGood} />}
      {hint && <Typography variant="caption" color="text.secondary" noWrap>{hint}</Typography>}
    </Box>
  </ListShell>
);

export default StatTile;
