import { Box, Typography } from '@mui/material';
import { ListShell } from '../common/DataList';

// Frame for a chart: title, optional subtitle and action, then the plot.
const ChartCard = ({ title, subtitle, action, children, sx }) => (
  <ListShell sx={{ p: { xs: 2, sm: 2.5 }, height: '100%', display: 'flex', flexDirection: 'column', ...sx }}>
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 2 }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle1" fontWeight={700} lineHeight={1.3}>{title}</Typography>
        {subtitle && <Typography variant="caption" color="text.secondary" component="div">{subtitle}</Typography>}
      </Box>
      {action}
    </Box>
    <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
  </ListShell>
);

export default ChartCard;
