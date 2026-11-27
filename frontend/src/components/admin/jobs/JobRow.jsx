import { useState } from 'react';
import { Box, Typography, LinearProgress, Collapse, Button, Chip, Tooltip, IconButton } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ExpandMore, Replay } from '@mui/icons-material';
import { formatRelative, formatDateTime } from '../common/format';
import { KINDS, statusInfo, formatDuration } from './jobMeta';

export const StatusPill = ({ status }) => {
  const info = statusInfo(status);
  return (
    <Box component="span" sx={{
      display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1, py: 0.25, borderRadius: 5, whiteSpace: 'nowrap',
      fontSize: '0.72rem', fontWeight: 700, color: `${info.color}.main`,
      bgcolor: (t) => alpha(t.palette[info.color].main, 0.12), border: '1px solid', borderColor: (t) => alpha(t.palette[info.color].main, 0.3),
    }}>
      <Box component="span" sx={{
        width: 6, height: 6, borderRadius: '50%', bgcolor: 'currentColor',
        animation: info.live ? 'jobPulse 1.2s ease-in-out infinite' : 'none',
        '@keyframes jobPulse': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.25 } },
      }} />
      {info.label}
    </Box>
  );
};

const KindTile = ({ kind, status }) => {
  const color = statusInfo(status).color;
  return (
    <Box sx={{
      width: 36, height: 36, borderRadius: 1.5, flexShrink: 0, display: 'grid', placeItems: 'center', color: `${color}.main`,
      bgcolor: (t) => alpha(t.palette[color].main, 0.1), border: '1px solid', borderColor: (t) => alpha(t.palette[color].main, 0.25),
      '& svg': { fontSize: 18 },
    }}>
      {(KINDS[kind] || KINDS.maintenance).icon}
    </Box>
  );
};

const Meta = ({ job }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, auto)' }, columnGap: 3, rowGap: 1, justifyContent: 'start', mb: 1.5 }}>
    {[['Queued', formatDateTime(job.created_at)], ['Started', job.started_at ? formatDateTime(job.started_at) : 'Not yet'],
      ['Attempts', job.attempts], ['Duration', formatDuration(job.duration_ms) || '-']].map(([label, value]) => (
      <Box key={label}>
        <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
        <Typography variant="body2" fontWeight={600}>{value}</Typography>
      </Box>
    ))}
  </Box>
);

const Details = ({ job, onRetry, retrying }) => (
  <Box sx={{ px: { xs: 1.5, sm: 2.5 }, pb: 2, pl: { sm: 9 } }}>
    <Meta job={job} />
    {job.error && (
      <Box component="pre" sx={{
        m: 0, mb: 1.5, p: 1.5, borderRadius: 1.5, overflowX: 'auto', fontSize: '0.75rem', lineHeight: 1.5, whiteSpace: 'pre-wrap',
        color: 'error.main', bgcolor: (t) => alpha(t.palette.error.main, 0.06), border: '1px solid', borderColor: (t) => alpha(t.palette.error.main, 0.25),
      }}>
        {job.error}
      </Box>
    )}
    {job.status === 'failed' && onRetry && (
      <Button size="small" variant="outlined" startIcon={<Replay />} disabled={retrying} onClick={() => onRetry(job)}>
        {retrying ? 'Retrying...' : 'Retry now'}
      </Button>
    )}
  </Box>
);

const subtitle = (job) => {
  if (job.status === 'failed' || job.status === 'retrying') return job.error?.split('\n').pop() || job.detail;
  return job.detail || job.to || (KINDS[job.kind] || {}).label;
};

// One background job: live progress while running, errors and retry on demand.
const JobRow = ({ job, showOrg, onRetry }) => {
  const [open, setOpen] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const running = job.status === 'running';
  const retry = async (j) => {
    setRetrying(true);
    try { await onRetry(j); } finally { setRetrying(false); }
  };

  return (
    <Box sx={{ '&:not(:last-of-type)': { borderBottom: '1px solid', borderColor: 'divider' } }}>
      <Box onClick={() => setOpen(!open)} sx={{
        display: 'flex', alignItems: 'center', gap: 1.5, px: { xs: 1.5, sm: 2.5 }, py: 1.5, cursor: 'pointer',
        '@media (hover: hover)': { '&:hover': { bgcolor: 'action.hover' } },
      }}>
        <KindTile kind={job.kind} status={job.status} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
            <Typography variant="body2" fontWeight={600} noWrap>{job.title}</Typography>
            {showOrg && job.organization_name && <Chip label={job.organization_name} size="small" sx={{ height: 20, fontSize: '0.68rem', display: { xs: 'none', md: 'inline-flex' } }} />}
          </Box>
          <Typography variant="caption" color={job.status === 'failed' ? 'error.main' : 'text.secondary'} noWrap component="div">{subtitle(job)}</Typography>
          {running && (
            <LinearProgress variant={job.progress ? 'determinate' : 'indeterminate'} value={job.progress}
              sx={{ mt: 0.75, height: 4, borderRadius: 2, '& .MuiLinearProgress-bar': { transition: 'transform 0.6s ease' } }} />
          )}
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0.5, flexShrink: 0 }}>
          <StatusPill status={job.status} />
          <Tooltip title={formatDateTime(job.created_at)}>
            <Typography variant="caption" color="text.secondary" noWrap>
              {formatRelative(job.finished_at || job.started_at || job.created_at)}
            </Typography>
          </Tooltip>
        </Box>
        <IconButton size="small" aria-label={open ? 'Hide details' : 'Show details'}
          sx={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', display: { xs: 'none', sm: 'inline-flex' } }}>
          <ExpandMore fontSize="small" />
        </IconButton>
      </Box>
      <Collapse in={open} unmountOnExit><Details job={job} onRetry={onRetry && retry} retrying={retrying} /></Collapse>
    </Box>
  );
};

export default JobRow;
