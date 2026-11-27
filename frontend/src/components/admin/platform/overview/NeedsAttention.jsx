import { useNavigate } from 'react-router';
import { Box, Typography, ButtonBase } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { PauseCircle, Storage, TrendingFlat, CheckCircle, ChevronRight } from '@mui/icons-material';
import { ChartCard, formatBytes } from '../../charts';
import { OrgMark } from '../../AdminLayout';

const QUOTA_WARN = 0.8;

const collectIssues = (orgs, days) => {
  const issues = [];
  orgs.forEach((o) => {
    if (!o.is_active) issues.push({ org: o, key: `s${o.id}`, icon: <PauseCircle />, tone: 'error', text: 'Suspended. Public site and logins are disabled.' });
    if (o.quota_bytes && o.storage_bytes / o.quota_bytes >= QUOTA_WARN) {
      const pct = Math.round((o.storage_bytes / o.quota_bytes) * 100);
      issues.push({ org: o, key: `q${o.id}`, icon: <Storage />, tone: 'warning', text: `${pct}% of quota used (${formatBytes(o.storage_bytes)} of ${formatBytes(o.quota_bytes)})` });
    }
    if (o.is_active && o.totals.page_views === 0) {
      issues.push({ org: o, key: `t${o.id}`, icon: <TrendingFlat />, tone: 'info', text: `No visitors in the last ${days} days` });
    }
  });
  const rank = { error: 0, warning: 1, info: 2 };
  return issues.sort((a, b) => rank[a.tone] - rank[b.tone]);
};

const IssueRow = ({ issue, onOpen }) => (
  <ButtonBase onClick={onOpen} sx={{
    display: 'flex', alignItems: 'center', gap: 1.5, width: '100%', p: 1.25, borderRadius: 1.5, textAlign: 'left',
    '@media (hover: hover)': { '&:hover': { bgcolor: 'action.hover' } },
  }}>
    <OrgMark org={issue.org} size={32} />
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="body2" fontWeight={600} noWrap>{issue.org.name}</Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: `${issue.tone}.main`, '& svg': { fontSize: 15 } }}>
        {issue.icon}
        <Typography variant="caption" color="text.secondary" noWrap>{issue.text}</Typography>
      </Box>
    </Box>
    <ChevronRight fontSize="small" sx={{ color: 'text.disabled' }} />
  </ButtonBase>
);

const NeedsAttention = ({ orgs, days }) => {
  const navigate = useNavigate();
  const issues = collectIssues(orgs, days);
  return (
    <ChartCard title="Needs attention" subtitle={issues.length ? `${issues.length} item${issues.length === 1 ? '' : 's'} to review` : 'Everything looks healthy'}>
      {issues.length === 0 ? (
        <Box sx={{ py: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, color: 'success.main' }}>
          <Box sx={{ p: 1.5, borderRadius: '50%', bgcolor: (t) => alpha(t.palette.success.main, 0.1), display: 'flex' }}><CheckCircle /></Box>
          <Typography variant="body2" color="text.secondary">No suspended, full or idle organizations.</Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', mx: -1.25, maxHeight: 340, overflowY: 'auto' }}>
          {issues.map((issue) => (
            <IssueRow key={issue.key} issue={issue} onOpen={() => navigate(`/admin/platform/organizations/${issue.org.id}`)} />
          ))}
        </Box>
      )}
    </ChartCard>
  );
};

export default NeedsAttention;
