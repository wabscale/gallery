import { Box, Typography, Chip, Tooltip } from '@mui/material';
import { HistoryRounded } from '@mui/icons-material';
import { formatRelative, formatDateTime } from '../../common/format';
import { statusInfo } from '../../jobs/jobMeta';
import { PulseDot, SectionCard } from './shared';
import { plural } from './syncFormat';

const describe = ({ summary, status, error }) => {
  if (status === 'failed') return error?.split('\n').pop() || 'Failed';
  if (['queued', 'running', 'retrying'].includes(status)) return 'In progress';
  const parts = [summary.created && plural(summary.created, 'new gallery', 'new galleries'),
    summary.done && plural(summary.done, 'photo'), summary.failed && `${summary.failed} failed`].filter(Boolean);
  return parts.length ? parts.join(' \u00b7 ') : 'Already up to date';
};

const HistoryRow = ({ run }) => {
  const info = statusInfo(run.status);
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.1, '& + &': { borderTop: '1px solid', borderColor: 'divider' } }}>
      <PulseDot color={info.color === 'secondary' ? 'info' : info.color} live={!!info.live} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={600} noWrap color={run.status === 'failed' ? 'error.main' : 'text.primary'}>
          {describe(run)}
        </Typography>
        <Tooltip title={formatDateTime(run.created_at)}>
          <Typography variant="caption" color="text.secondary">{formatRelative(run.created_at)}</Typography>
        </Tooltip>
      </Box>
      {run.summary.initial && <Chip size="small" label="First import" color="primary" variant="outlined" sx={{ height: 22, fontSize: '0.7rem' }} />}
    </Box>
  );
};

const SyncHistory = ({ history }) => (
  <SectionCard icon={<HistoryRounded />} title="Recent syncs" subtitle="Quiet checks that find nothing new are not listed">
    {history.length === 0
      ? <Typography variant="body2" color="text.secondary">No syncs yet.</Typography>
      : history.map((run) => <HistoryRow key={run.id} run={run} />)}
  </SectionCard>
);

export default SyncHistory;
