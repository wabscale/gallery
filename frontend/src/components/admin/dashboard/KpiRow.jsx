import { Box } from '@mui/material';
import { Groups, Visibility, PhotoLibrary, CloudDownload, AlternateEmail, Inbox } from '@mui/icons-material';
import { StatTile, formatCount } from '../charts';

const KPIS = [
  { key: 'visitors', label: 'Visitors', icon: <Groups />, series: 'visitors', hint: 'Unique per day' },
  { key: 'page_views', label: 'Page views', icon: <Visibility />, series: 'page_views' },
  { key: 'gallery_views', label: 'Gallery opens', icon: <PhotoLibrary />, series: 'gallery_views' },
  { key: 'downloads', label: 'Downloads', icon: <CloudDownload />, series: 'downloads' },
  { key: 'emails', label: 'Emails captured', icon: <AlternateEmail /> },
  { key: 'inquiries', label: 'Inquiries', icon: <Inbox /> },
];

// Headline numbers for the period, each compared with the period before.
const KpiRow = ({ data, loading }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))', xl: 'repeat(6, minmax(0, 1fr))' }, gap: { xs: 1.5, sm: 2 } }}>
    {KPIS.map((kpi) => (
      <StatTile
        key={kpi.key}
        icon={kpi.icon}
        label={kpi.label}
        loading={loading}
        value={data ? formatCount(data.totals[kpi.key]) : ''}
        current={data?.totals[kpi.key]}
        previous={data?.previous[kpi.key]}
        trend={data && kpi.series ? data.series.map((d) => d[kpi.series]) : undefined}
        hint={kpi.hint}
      />
    ))}
  </Box>
);

export default KpiRow;
