import { Box, Grid, Typography, Skeleton, Button } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Link as RouterLink } from 'react-router';
import { PhotoLibrary, Language, MarkEmailUnread, ArrowForward, Insights } from '@mui/icons-material';
import { ChartCard, TimeSeriesChart, ColumnChart, RankedBars, Heatmap, formatBytes, formatCount } from '../charts';
import KpiRow from './KpiRow';
import InventoryRow from './InventoryRow';

const Thumb = ({ gallery }) => (
  <Box sx={{ width: 40, height: 40, flexShrink: 0, borderRadius: 1, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center',
    bgcolor: (t) => alpha(t.palette.primary.main, 0.08), color: 'text.disabled' }}>
    {gallery.cover_image_id ? (
      <Box component="img" alt="" loading="lazy" src={`/images/thumbnails/${gallery.id}/${gallery.cover_image_id}?size=small&raw=true`}
        sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
    ) : <PhotoLibrary fontSize="small" />}
  </Box>
);

const SourceIcon = () => (
  <Box sx={{ width: 32, height: 32, flexShrink: 0, borderRadius: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'action.hover', color: 'text.secondary' }}>
    <Language fontSize="small" />
  </Box>
);

const UnreadCallout = ({ count, href }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', p: 1.75, pl: 2, borderRadius: 2, border: '1px solid',
    borderColor: (t) => alpha(t.palette.secondary.main, 0.4), bgcolor: (t) => alpha(t.palette.secondary.main, 0.08) }}>
    <MarkEmailUnread color="secondary" />
    <Typography variant="body2" sx={{ flex: '1 1 200px' }}>
      <strong>{count} unread {count === 1 ? 'inquiry' : 'inquiries'}</strong> from your contact form
    </Typography>
    {href && <Button size="small" variant="outlined" color="secondary" component={RouterLink} to={href} endIcon={<ArrowForward />}>Open inbox</Button>}
  </Box>
);

const NoTrafficNote = () => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, color: 'text.secondary' }}>
    <Insights fontSize="small" />
    <Typography variant="body2">No visitors yet in this period. Share your site or a gallery link to start seeing traffic.</Typography>
  </Box>
);

const TrafficCards = ({ data }) => {
  const labels = data.series.map((d) => d.date);
  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, lg: 8 }}>
        <ChartCard title="Traffic" subtitle={`Page views and unique daily visitors, last ${data.days} days`}>
          {data.totals.page_views === 0 && <NoTrafficNote />}
          <TimeSeriesChart labels={labels} height={240} series={[
            { key: 'page_views', label: 'Page views', values: data.series.map((d) => d.page_views) },
            { key: 'visitors', label: 'Visitors', values: data.series.map((d) => d.visitors) },
          ]} />
        </ChartCard>
      </Grid>
      <Grid size={{ xs: 12, lg: 4 }}>
        <ChartCard title="Uploads" subtitle={`${formatCount(data.totals.uploads)} photos added`}>
          <ColumnChart labels={labels} values={data.series.map((d) => d.uploads)} label="Uploads" height={260} colorIndex={2} />
        </ChartCard>
      </Grid>
    </Grid>
  );
};

const RankingCards = ({ data, galleryHref }) => (
  <Grid container spacing={2}>
    <Grid size={{ xs: 12, md: 6 }}>
      <ChartCard title="Top galleries" subtitle="By gallery opens">
        <RankedBars emptyText="No gallery has been opened yet" items={data.top_galleries.map((g) => ({
          key: g.id,
          value: g.views,
          label: galleryHref ? <Box component={RouterLink} to={galleryHref(g)} sx={{ color: 'inherit', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}>{g.name}</Box> : g.name,
          secondary: `${formatCount(g.visitors)} visitors · ${formatCount(g.downloads)} downloads`,
          leading: <Thumb gallery={g} />,
        }))} />
      </ChartCard>
    </Grid>
    <Grid size={{ xs: 12, md: 6 }}>
      <ChartCard title="Where visitors come from" subtitle="Referring sites">
        <RankedBars colorIndex={1} emptyText="No referrals recorded yet" items={data.referrers.map((r) => ({
          key: r.source || 'direct', value: r.count, label: r.source || 'Direct or unknown', leading: <SourceIcon />,
        }))} />
      </ChartCard>
    </Grid>
  </Grid>
);

const PatternCards = ({ data, galleryHref }) => (
  <Grid container spacing={2}>
    <Grid size={{ xs: 12, lg: 7 }}>
      <ChartCard title="When people visit" subtitle="Page views by weekday and hour, your local time">
        <Heatmap grid={data.heatmap} unit="views" />
      </ChartCard>
    </Grid>
    <Grid size={{ xs: 12, lg: 5 }}>
      <ChartCard title="Storage by gallery" subtitle={`${formatBytes(data.inventory.storage_bytes)} total`}>
        <RankedBars colorIndex={6} format={formatBytes} emptyText="No photos uploaded yet" items={data.storage_by_gallery.map((g) => ({
          key: g.id, value: g.size, secondary: `${formatCount(g.count)} photos`,
          label: galleryHref ? <Box component={RouterLink} to={galleryHref(g)} sx={{ color: 'inherit', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}>{g.name}</Box> : g.name,
        }))} />
      </ChartCard>
    </Grid>
  </Grid>
);

const LoadingCharts = () => (
  <Grid container spacing={2}>
    <Grid size={{ xs: 12, lg: 8 }}><Skeleton variant="rounded" height={320} /></Grid>
    <Grid size={{ xs: 12, lg: 4 }}><Skeleton variant="rounded" height={320} /></Grid>
    <Grid size={{ xs: 12, md: 6 }}><Skeleton variant="rounded" height={280} /></Grid>
    <Grid size={{ xs: 12, md: 6 }}><Skeleton variant="rounded" height={280} /></Grid>
  </Grid>
);

// Every analytics section for one organization, rendered from the
// /analytics payload. It never fetches and holds no organization context,
// so the platform pages can embed it for any organization. Links are opt-in.
const OrgAnalyticsView = ({ data, loading, galleryHref, inquiriesHref }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 2.5 } }}>
    {data?.unread_inquiries > 0 && <UnreadCallout count={data.unread_inquiries} href={inquiriesHref} />}
    <KpiRow data={data} loading={loading || !data} />
    <InventoryRow data={data} loading={loading || !data} />
    {data && !loading ? (
      <>
        <TrafficCards data={data} />
        <RankingCards data={data} galleryHref={galleryHref} />
        <PatternCards data={data} galleryHref={galleryHref} />
      </>
    ) : <LoadingCharts />}
  </Box>
);

export default OrgAnalyticsView;
