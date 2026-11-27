import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Box, Typography, TableSortLabel, useTheme } from '@mui/material';
import { ListShell, ListRow, Cell } from '../../common/DataList';
import { formatRelative, serverTime } from '../../common/format';
import { Delta, Sparkline, formatCount } from '../../charts';
import { OrgMark } from '../../AdminLayout';
import { QuotaMeter, OrgStatusChip } from '../shared';
import { orgColor } from './orgColors';

const TEMPLATE = {
  xs: '36px minmax(0, 1fr) auto',
  lg: '36px minmax(0, 1.5fr) 96px 112px 72px 80px 68px 68px minmax(110px, 1fr) 100px 92px',
};

const COLUMNS = [
  { key: 'name', label: 'Organization', get: (o) => o.name.toLowerCase(), span: 2 },
  { key: 'status', label: 'Status' },
  { key: 'views', label: 'Views', get: (o) => o.totals.page_views },
  { key: 'visitors', label: 'Visitors', get: (o) => o.totals.visitors },
  { key: 'downloads', label: 'Downloads', get: (o) => o.totals.downloads },
  { key: 'uploads', label: 'Uploads', get: (o) => o.uploads },
  { key: 'galleries', label: 'Galleries', get: (o) => o.galleries },
  { key: 'storage', label: 'Storage', get: (o) => o.storage_bytes },
  { key: 'trend', label: 'Trend' },
  { key: 'last', label: 'Last visit', get: (o) => (o.last_activity ? serverTime(o.last_activity) : 0) },
];

const SortHeader = ({ sort, onSort }) => (
  <Box sx={{
    display: { xs: 'none', lg: 'grid' }, gridTemplateColumns: TEMPLATE.lg, alignItems: 'center', columnGap: 2,
    px: 2.5, py: 1.25, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'action.hover',
  }}>
    {COLUMNS.map((col) => (
      <Box key={col.key} sx={{ gridColumn: col.span ? `span ${col.span}` : undefined, minWidth: 0 }}>
        {col.get ? (
          <TableSortLabel active={sort.key === col.key} direction={sort.key === col.key ? sort.dir : 'desc'}
            onClick={() => onSort(col.key)}
            sx={{ typography: 'overline', lineHeight: 1.5, letterSpacing: '0.08em', color: 'text.secondary' }}>
            {col.label}
          </TableSortLabel>
        ) : (
          <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.5, letterSpacing: '0.08em' }}>{col.label}</Typography>
        )}
      </Box>
    ))}
  </Box>
);

const Num = ({ value }) => (
  <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatCount(value)}</Typography>
);

const OrgRow = ({ org, color, onOpen }) => (
  <ListRow template={TEMPLATE} onClick={onOpen} dimmed={!org.is_active}>
    <Box sx={{ position: 'relative' }}>
      <OrgMark org={org} size={36} />
      {/* Identity key that ties the row to its line and storage segment */}
      <Box sx={{ position: 'absolute', right: -3, bottom: -3, width: 10, height: 10, borderRadius: '50%', bgcolor: color, border: '2px solid', borderColor: 'background.paper' }} />
    </Box>
    <Cell>
      <Typography variant="subtitle2" fontWeight={700} noWrap>{org.name}</Typography>
      <Typography variant="caption" color="text.secondary" noWrap component="div" sx={{ display: { lg: 'none' } }}>
        {formatCount(org.totals.page_views)} views · {formatCount(org.totals.visitors)} visitors
      </Typography>
    </Cell>
    <Cell hideBelow="lg"><OrgStatusChip org={org} /></Cell>
    <Cell hideBelow="lg">
      <Num value={org.totals.page_views} />
      <Delta current={org.totals.page_views} previous={org.previous.page_views} />
    </Cell>
    <Cell hideBelow="lg"><Num value={org.totals.visitors} /></Cell>
    <Cell hideBelow="lg"><Num value={org.totals.downloads} /></Cell>
    <Cell hideBelow="lg"><Num value={org.uploads} /></Cell>
    <Cell hideBelow="lg"><Num value={org.galleries} /></Cell>
    <Cell hideBelow="lg"><QuotaMeter used={org.storage_bytes} quota={org.quota_bytes} compact /></Cell>
    <Cell hideBelow="lg"><Sparkline values={org.daily_views} width={96} /></Cell>
    <Cell align="right">
      <Typography variant="caption" color="text.secondary" noWrap>
        {org.last_activity ? formatRelative(org.last_activity) : 'No visits'}
      </Typography>
    </Cell>
  </ListRow>
);

const useSorted = (orgs, sort) => useMemo(() => {
  const col = COLUMNS.find((c) => c.key === sort.key);
  const sign = sort.dir === 'asc' ? 1 : -1;
  return [...orgs].sort((a, b) => {
    const va = col.get(a);
    const vb = col.get(b);
    return (va > vb ? 1 : va < vb ? -1 : 0) * sign;
  });
}, [orgs, sort]);

// The table view of the platform overview: every number behind the charts.
const OrgComparisonTable = ({ orgs }) => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [sort, setSort] = useState({ key: 'views', dir: 'desc' });
  const sorted = useSorted(orgs, sort);
  const onSort = (key) => setSort((prev) => ({ key, dir: prev.key === key && prev.dir === 'desc' ? 'asc' : key === 'name' && prev.key !== key ? 'asc' : 'desc' }));

  return (
    <ListShell>
      <Box sx={{ px: { xs: 2, sm: 2.5 }, py: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Typography variant="subtitle1" fontWeight={700}>Organization comparison</Typography>
        <Typography variant="caption" color="text.secondary">Traffic for the selected period, change against the period before</Typography>
      </Box>
      <SortHeader sort={sort} onSort={onSort} />
      {sorted.map((org) => (
        <OrgRow key={org.id} org={org} color={orgColor(theme, orgs, org.id)} onOpen={() => navigate(`/admin/platform/organizations/${org.id}`)} />
      ))}
    </ListShell>
  );
};

export default OrgComparisonTable;
