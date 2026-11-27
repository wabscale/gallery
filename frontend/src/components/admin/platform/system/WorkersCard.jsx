import { useEffect, useState } from 'react';
import { Box, Typography, Alert, Tooltip, Skeleton } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Memory } from '@mui/icons-material';
import { SectionCard } from '../../details/fields';
import { platformAPI } from '../../../../services/api';
import { formatRelative, serverTime } from '../../common/format';

const POLL_MS = 4000;
const STALE_MS = 90 * 1000;
const QUEUE_LABELS = { emails: 'Emails', images: 'Photo processing', imports: 'Drive imports', zips: 'ZIP archives', maintenance: 'Maintenance' };

const useSystem = () => {
  const [system, setSystem] = useState(null);
  useEffect(() => {
    let timer;
    const load = () => platformAPI.system()
      .then((r) => setSystem(r.data))
      .finally(() => { timer = setTimeout(load, POLL_MS); });
    load();
    return () => clearTimeout(timer);
  }, []);
  return system;
};

const Dot = ({ ok, busy }) => (
  <Box sx={{
    width: 10, height: 10, borderRadius: '50%', flexShrink: 0, bgcolor: ok ? (busy ? 'primary.main' : 'success.main') : 'error.main',
    boxShadow: (t) => `0 0 0 4px ${alpha(ok ? t.palette.success.main : t.palette.error.main, 0.15)}`,
    animation: busy ? 'workerBusy 1s ease-in-out infinite' : 'none',
    '@keyframes workerBusy': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.35 } },
  }} />
);

const WorkerRow = ({ worker }) => {
  const alive = worker.last_heartbeat && Date.now() - serverTime(worker.last_heartbeat) < STALE_MS;
  const busy = worker.state === 'busy';
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.25, '&:not(:last-of-type)': { borderBottom: '1px solid', borderColor: 'divider' } }}>
      <Dot ok={alive} busy={busy && alive} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={600} noWrap>{worker.name}</Typography>
        <Typography variant="caption" color="text.secondary" noWrap component="div">
          {busy && worker.current_job ? `Working on ${worker.current_job}` : alive ? 'Idle, waiting for jobs' : 'Not responding'}
        </Typography>
      </Box>
      <Tooltip title={`Last heartbeat ${worker.last_heartbeat ? formatRelative(worker.last_heartbeat) : 'never'}`}>
        <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
          {worker.successful_jobs} done · {worker.failed_jobs} failed
        </Typography>
      </Tooltip>
    </Box>
  );
};

const QueueBar = ({ queue }) => {
  const total = queue.queued + queue.running + queue.scheduled;
  return (
    <Box sx={{ py: 1 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
        <Typography variant="body2" fontWeight={600}>{QUEUE_LABELS[queue.name] || queue.name}</Typography>
        <Typography variant="caption" color="text.secondary">
          {queue.running} running · {queue.queued} waiting · {queue.scheduled} scheduled{queue.failed ? ` · ${queue.failed} failed` : ''}
        </Typography>
      </Box>
      <Box sx={{ display: 'flex', gap: '2px', height: 6, borderRadius: 3, overflow: 'hidden', bgcolor: 'action.hover' }}>
        {total > 0 && [['running', 'primary'], ['queued', 'info'], ['scheduled', 'secondary']].map(([key, color]) => (
          queue[key] > 0 && <Box key={key} sx={{ flexGrow: queue[key], bgcolor: `${color}.main`, transition: 'flex-grow 0.5s' }} />
        ))}
      </Box>
    </Box>
  );
};

// Live view of rq workers and queue depth.
const WorkersCard = () => {
  const system = useSystem();
  const workers = system?.workers || [];
  const subtitle = system?.mode === 'eager' ? 'Jobs run inline (no worker in this mode)'
    : `${workers.length} ${workers.length === 1 ? 'worker' : 'workers'} online`;
  return (
    <SectionCard icon={<Memory />} title="Workers & queues" subtitle={system ? subtitle : 'Checking...'}>
      {!system && <Skeleton variant="rounded" height={120} />}
      {system && !system.redis && <Alert severity="error">Redis is unreachable: {system.redis_error}</Alert>}
      {system?.redis && system.mode === 'worker' && workers.length === 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>No worker is running. Uploads still work, but thumbnails are rendered on first view and emails and ZIPs wait. Start the <code>worker</code> service.</Alert>
      )}
      {workers.map((w) => <WorkerRow key={w.name} worker={w} />)}
      {system?.queues?.length > 0 && <Box sx={{ mt: workers.length ? 2 : 0 }}>{system.queues.map((q) => <QueueBar key={q.name} queue={q} />)}</Box>}
    </SectionCard>
  );
};

export default WorkersCard;
