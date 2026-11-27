import { useEffect, useState } from 'react';
import { Container, Box, Alert, Skeleton, Grid, useTheme } from '@mui/material';
import { Groups, Visibility, CloudDownload, CloudUpload, Domain, PhotoLibrary, Image as ImageIcon, Storage } from '@mui/icons-material';
import { platformAPI } from '../../../services/api';
import { PageHeader } from '../common/DataList';
import { StatTile, RangeToggle, ChartCard, ShareBar, Heatmap, formatCount, formatBytes } from '../charts';
import OrgTrafficChart from './overview/OrgTrafficChart';
import OrgComparisonTable from './overview/OrgComparisonTable';
import NeedsAttention from './overview/NeedsAttention';
import { orgColor } from './overview/orgColors';
import { errorText } from './shared';

const RANGE_KEY = 'platformRange';

const usePlatformAnalytics = (days) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    setError('');
    platformAPI.analytics(days)
      .then((r) => !cancelled && setData(r.data))
      .catch((err) => !cancelled && setError(errorText(err, 'Failed to load analytics')));
    return () => { cancelled = true; };
  }, [days]);
  return { data, error, loading: !data || data.days !== days };
};

const KpiRow = ({ data, loading }) => {
  const t = data?.totals || {};
  const p = data?.previous || {};
  const trend = (key) => data?.series.map((d) => d[key]);
  const tiles = [
    { icon: <Groups />, label: 'Visitors', value: formatCount(t.visitors || 0), current: t.visitors, previous: p.visitors, trend: trend('visitors') },
    { icon: <Visibility />, label: 'Page views', value: formatCount(t.page_views || 0), current: t.page_views, previous: p.page_views, trend: trend('page_views') },
    { icon: <CloudDownload />, label: 'Downloads', value: formatCount(t.downloads || 0), current: t.downloads, previous: p.downloads, trend: trend('downloads') },
    { icon: <CloudUpload />, label: 'Photos uploaded', value: formatCount(t.uploads || 0), current: t.uploads, previous: p.uploads, trend: trend('uploads') },
  ];
  return <TileGrid tiles={tiles} loading={loading} />;
};

const InventoryRow = ({ data, loading }) => {
  const inv = data?.inventory || {};
  const tiles = [
    { icon: <Domain />, label: 'Organizations', value: `${inv.active_organizations ?? 0} / ${inv.organizations ?? 0}`, hint: 'active / total' },
    { icon: <PhotoLibrary />, label: 'Galleries', value: formatCount(inv.galleries || 0), hint: `${formatCount(inv.admins || 0)} admin accounts` },
    { icon: <ImageIcon />, label: 'Photos', value: formatCount(inv.photos || 0) },
    { icon: <Storage />, label: 'Storage', value: formatBytes(inv.storage_bytes || 0) },
  ];
  return <TileGrid tiles={tiles} loading={loading} />;
};

const TileGrid = ({ tiles, loading }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' }, gap: { xs: 1.25, sm: 2 } }}>
    {tiles.map(({ label, ...tile }) => <StatTile key={label} label={label} loading={loading} {...tile} />)}
  </Box>
);

const StorageShare = ({ orgs }) => {
  const theme = useTheme();
  const items = orgs.map((o) => ({ key: String(o.id), label: o.name, value: o.storage_bytes, color: orgColor(theme, orgs, o.id) }));
  return (
    <ChartCard title="Storage by organization" subtitle="Share of all stored originals">
      <ShareBar items={items} format={formatBytes} />
    </ChartCard>
  );
};

const LoadingCharts = () => (
  <Grid container spacing={2}>
    <Grid size={{ xs: 12, lg: 8 }}><Skeleton variant="rounded" height={320} /></Grid>
    <Grid size={{ xs: 12, lg: 4 }}><Skeleton variant="rounded" height={320} /></Grid>
    <Grid size={12}><Skeleton variant="rounded" height={260} /></Grid>
  </Grid>
);

const PlatformOverview = () => {
  const [days, setDays] = useState(() => Number(localStorage.getItem(RANGE_KEY)) || 30);
  const { data, error, loading } = usePlatformAnalytics(days);
  useEffect(() => localStorage.setItem(RANGE_KEY, String(days)), [days]);

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2.5, sm: 4 } }}>
      <PageHeader title="Platform overview" subtitle={`All organizations, last ${days} days`} action={<RangeToggle value={days} onChange={setDays} />} />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 2 } }}>
        <KpiRow data={data} loading={loading} />
        <InventoryRow data={data} loading={loading} />
        {!data ? <LoadingCharts /> : (
          <Grid container spacing={2} sx={{ opacity: loading ? 0.6 : 1, transition: 'opacity 0.2s' }}>
            <Grid size={{ xs: 12, lg: 8 }}><OrgTrafficChart data={data} /></Grid>
            <Grid size={{ xs: 12, lg: 4 }}><NeedsAttention orgs={data.organizations} days={data.days} /></Grid>
            <Grid size={12}><OrgComparisonTable orgs={data.organizations} /></Grid>
            <Grid size={{ xs: 12, lg: 5 }}><StorageShare orgs={data.organizations} /></Grid>
            <Grid size={{ xs: 12, lg: 7 }}>
              <ChartCard title="When visitors arrive" subtitle="Page views by weekday and hour, your local time">
                <Heatmap grid={data.heatmap} />
              </ChartCard>
            </Grid>
          </Grid>
        )}
      </Box>
    </Container>
  );
};

export default PlatformOverview;
