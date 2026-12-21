import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { CreateNewFolderOutlined, PhotoLibraryOutlined, ErrorOutline, VisibilityOffOutlined } from '@mui/icons-material';
import { useCountUp } from './pipelineHooks';

export const Stat = ({ icon, label, value, of, color = 'primary', muted }) => {
  const shown = useCountUp(value);
  const total = useCountUp(of ?? 0);
  return (
    <Box sx={(t) => ({
      display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, borderRadius: 2, minWidth: 0,
      border: '1px solid', borderColor: muted ? t.palette.divider : alpha(t.palette[color].main, 0.25),
      bgcolor: muted ? 'transparent' : alpha(t.palette[color].main, 0.05),
    })}>
      <Box sx={(t) => ({
        width: 34, height: 34, borderRadius: 1.5, display: 'grid', placeItems: 'center', flexShrink: 0,
        color: muted ? 'text.disabled' : `${color}.main`, bgcolor: muted ? 'action.hover' : alpha(t.palette[color].main, 0.12),
        '& svg': { fontSize: 19 },
      })}>
        {icon}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: '1.25rem', fontWeight: 700, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' }}
          color={muted ? 'text.secondary' : 'text.primary'} noWrap>
          {shown.toLocaleString()}
          {of !== undefined && <Typography component="span" color="text.secondary" sx={{ fontSize: '0.85rem', fontWeight: 600 }}> / {total.toLocaleString()}</Typography>}
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap component="div">{label}</Typography>
      </Box>
    </Box>
  );
};

// New galleries, photos imported, failures and skipped folders for one sync run.
const PipelineStats = ({ meta }) => {
  const skipped = (meta.ignored || 0) + (meta.empty || 0);
  return (
    <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } }}>
      <Stat icon={<CreateNewFolderOutlined />} label="New galleries" value={meta.created || 0} />
      <Stat icon={<PhotoLibraryOutlined />} label="Photos imported" value={meta.done || 0} of={meta.total || 0} color="success" />
      <Stat icon={<ErrorOutline />} label="Failed" value={meta.failed || 0} color="error" muted={!meta.failed} />
      <Stat icon={<VisibilityOffOutlined />} label="Folders skipped" value={skipped} color="warning" muted={!skipped} />
    </Box>
  );
};

export default PipelineStats;
