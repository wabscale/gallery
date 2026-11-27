import { useTheme } from '@mui/material';
import { ChartCard, TimeSeriesChart } from '../../charts';
import { orgColor, orgSlot, otherColor } from './orgColors';

const TOP = 5;

// One line per leading organization; everything else (including orgs past
// the seventh color slot) folds into a single "Other" line.
const buildSeries = (theme, orgs) => {
  const ranked = [...orgs].sort((a, b) => b.totals.page_views - a.totals.page_views);
  const shown = ranked.filter((o) => o.totals.page_views > 0 && orgSlot(orgs, o.id) !== null).slice(0, TOP);
  const shownIds = new Set(shown.map((o) => o.id));
  const rest = orgs.filter((o) => !shownIds.has(o.id));
  const series = shown
    .sort((a, b) => orgSlot(orgs, a.id) - orgSlot(orgs, b.id))
    .map((o) => ({ key: String(o.id), label: o.name, values: o.daily_views, color: orgColor(theme, orgs, o.id) }));
  const otherValues = rest.reduce((acc, o) => acc.map((v, i) => v + (o.daily_views[i] || 0)), orgs[0]?.daily_views.map(() => 0) || []);
  if (rest.length && otherValues.some(Boolean)) {
    series.push({ key: 'other', label: `Other (${rest.length})`, values: otherValues, color: otherColor(theme) });
  }
  return series;
};

const OrgTrafficChart = ({ data }) => {
  const theme = useTheme();
  const labels = data.series.map((d) => d.date);
  const series = buildSeries(theme, data.organizations);
  const empty = series.length === 0;
  return (
    <ChartCard title="Traffic by organization" subtitle={`Page views per day, top ${TOP} organizations`}>
      {empty ? (
        <TimeSeriesChart labels={labels} series={[{ key: 'all', label: 'Page views', values: data.series.map((d) => d.page_views) }]} />
      ) : (
        <TimeSeriesChart labels={labels} series={series} area={false} />
      )}
    </ChartCard>
  );
};

export default OrgTrafficChart;
