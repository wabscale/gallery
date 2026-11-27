import { Box, Typography, LinearProgress, Skeleton } from '@mui/material';
import { PhotoLibrary, Image as ImageIcon, Storage } from '@mui/icons-material';
import { ListShell } from '../common/DataList';
import { IconTile } from '../details/fields';
import { formatCount, formatBytes } from '../charts';

const Tile = ({ icon, label, value, sub, children, loading }) => (
  <ListShell sx={{ p: { xs: 1.75, sm: 2.25 }, display: 'flex', alignItems: 'center', gap: 2, minWidth: 0 }}>
    <IconTile icon={icon} size={44} />
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="body2" color="text.secondary" fontWeight={600}>{label}</Typography>
      {loading ? <Skeleton width="50%" height={32} /> : (
        <Typography sx={{ fontSize: '1.4rem', fontWeight: 700, lineHeight: 1.25, fontVariantNumeric: 'tabular-nums' }} noWrap>{value}</Typography>
      )}
      {sub && <Typography variant="caption" color="text.secondary" noWrap component="div">{sub}</Typography>}
      {children}
    </Box>
  </ListShell>
);

// Fill turns warning near the quota and error past 95%; label states it too.
const QuotaMeter = ({ used, quota }) => {
  const pct = Math.min(100, (used / quota) * 100);
  const color = pct > 95 ? 'error' : pct > 80 ? 'warning' : 'primary';
  return (
    <Box sx={{ mt: 0.75 }}>
      <LinearProgress variant="determinate" value={pct} color={color} sx={{ height: 6, borderRadius: 3 }} aria-label="Storage quota used" />
      <Typography variant="caption" color="text.secondary">
        {Math.round(pct)}% of {formatBytes(quota)}{pct > 80 ? ' - nearly full' : ''}
      </Typography>
    </Box>
  );
};

const InventoryRow = ({ data, loading }) => {
  const inv = data?.inventory;
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }, gap: { xs: 1.5, sm: 2 } }}>
      <Tile icon={<PhotoLibrary />} label="Galleries" loading={loading} value={inv ? formatCount(inv.galleries) : ''}
        sub={inv ? `${inv.public_galleries} public · ${inv.galleries - inv.public_galleries} private` : ''} />
      <Tile icon={<ImageIcon />} label="Photos" loading={loading} value={inv ? formatCount(inv.photos) : ''}
        sub={data ? `${formatCount(data.totals.uploads)} uploaded in the last ${data.days} days` : ''} />
      <Tile icon={<Storage />} label="Storage" loading={loading} value={inv ? formatBytes(inv.storage_bytes) : ''}
        sub={inv && !inv.quota_bytes ? 'No quota set' : ''}>
        {inv?.quota_bytes ? <QuotaMeter used={inv.storage_bytes} quota={inv.quota_bytes} /> : null}
      </Tile>
    </Box>
  );
};

export default InventoryRow;
