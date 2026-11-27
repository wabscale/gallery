import { useState } from 'react';
import { Box, Typography, ToggleButton, ToggleButtonGroup, Chip, Alert, Skeleton } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Bolt, CheckCircleOutline, ErrorOutline, NotificationsPaused, TaskAlt } from '@mui/icons-material';
import { ListShell, EmptyState } from '../common/DataList';
import { useJobs } from './useJobs';
import { KINDS } from './jobMeta';
import JobRow from './JobRow';

const Tile = ({ icon, label, value, color, live, onClick, active }) => (
  <Box component="button" onClick={onClick} sx={{
    display: 'flex', alignItems: 'center', gap: 1.5, p: 2, textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer',
    borderRadius: 2, border: '1px solid', bgcolor: 'background.paper',
    borderColor: (t) => (active ? t.palette[color].main : alpha(t.palette[color].main, 0.2)),
    boxShadow: (t) => (active ? `0 0 0 3px ${alpha(t.palette[color].main, 0.15)}` : 'none'),
    transition: 'border-color 0.2s, box-shadow 0.2s',
  }}>
    <Box sx={{ position: 'relative', width: 38, height: 38, borderRadius: 1.5, display: 'grid', placeItems: 'center', color: `${color}.main`,
      bgcolor: (t) => alpha(t.palette[color].main, 0.12), '& svg': { fontSize: 20 } }}>
      {icon}
      {live && <Box sx={{ position: 'absolute', top: -3, right: -3, width: 10, height: 10, borderRadius: '50%', bgcolor: `${color}.main`,
        animation: 'tilePing 1.4s ease-out infinite',
        '@keyframes tilePing': { '0%': { boxShadow: (t) => `0 0 0 0 ${alpha(t.palette[color].main, 0.6)}` }, '100%': { boxShadow: '0 0 0 10px transparent' } } }} />}
    </Box>
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: '1.4rem', fontWeight: 700, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{value ?? '-'}</Typography>
      <Typography variant="caption" color="text.secondary" noWrap component="div">{label}</Typography>
    </Box>
  </Box>
);

const Summary = ({ summary, status, onStatus }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: { xs: 1, sm: 1.5 }, mb: 2 }}>
    <Tile icon={<Bolt />} label="Running or queued" value={summary?.active} color="primary" live={summary?.active > 0}
      active={status === 'active'} onClick={() => onStatus(status === 'active' ? '' : 'active')} />
    <Tile icon={<CheckCircleOutline />} label="Completed in 24h" value={summary?.succeeded_24h} color="success"
      active={status === 'succeeded'} onClick={() => onStatus(status === 'succeeded' ? '' : 'succeeded')} />
    <Tile icon={<ErrorOutline />} label="Failed in 24h" value={summary?.failed_24h} color="error"
      active={status === 'failed'} onClick={() => onStatus(status === 'failed' ? '' : 'failed')} />
    <Tile icon={<NotificationsPaused />} label="Emails skipped in 24h" value={summary?.skipped_24h} color="warning"
      active={status === 'skipped'} onClick={() => onStatus(status === 'skipped' ? '' : 'skipped')} />
  </Box>
);

const Filters = ({ status, onStatus, kind, onKind }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, mb: 1.5 }}>
    <ToggleButtonGroup size="small" exclusive value={['', 'active', 'issues'].includes(status) ? status : null}
      onChange={(_, v) => v !== null && onStatus(v)} sx={{ '& .MuiToggleButton-root': { px: 1.75, textTransform: 'none', fontWeight: 600 } }}>
      <ToggleButton value="">All</ToggleButton>
      <ToggleButton value="active">Live</ToggleButton>
      <ToggleButton value="issues">Issues</ToggleButton>
    </ToggleButtonGroup>
    <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
      {Object.entries(KINDS).map(([key, info]) => (
        <Chip key={key} icon={info.icon} label={info.label} size="small" clickable
          color={kind === key ? 'primary' : 'default'} variant={kind === key ? 'filled' : 'outlined'}
          onClick={() => onKind(kind === key ? '' : key)} sx={{ '& .MuiChip-icon': { fontSize: 16 } }} />
      ))}
    </Box>
  </Box>
);

// Live list of background jobs with summary tiles and filters.
const ActivityFeed = ({ fetcher, onRetry, showOrg, baseParams }) => {
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const params = { ...baseParams, status: status || undefined, kind: kind || undefined, limit: 100 };
  const { jobs, summary, loading, error, refresh } = useJobs(fetcher, params);
  const retry = async (job) => {
    await onRetry(job.id);
    refresh();
  };

  return (
    <Box>
      <Summary summary={summary} status={status} onStatus={setStatus} />
      <Filters status={status} onStatus={setStatus} kind={kind} onKind={setKind} />
      {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
      <ListShell>
        {loading && Array.from({ length: 4 }, (_, i) => <Skeleton key={i} variant="rectangular" height={64} sx={{ m: 1, borderRadius: 1 }} />)}
        {!loading && jobs.length === 0 && (
          <EmptyState icon={<TaskAlt />} title={status || kind ? 'Nothing matches' : 'No background activity yet'}
            subtitle={status || kind ? 'Try a different filter.' : 'Photo processing, ZIP archives and emails will show up here as they run.'} />
        )}
        {jobs.map((job) => <JobRow key={job.id} job={job} showOrg={showOrg} onRetry={onRetry && retry} />)}
      </ListShell>
    </Box>
  );
};

export default ActivityFeed;
