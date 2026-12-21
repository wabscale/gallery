import { useState } from 'react';
import { Box, Typography, Button, LinearProgress } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { CheckCircleOutline, ErrorOutline, Schedule, Cached, PlayArrow } from '@mui/icons-material';
import { galleriesAPI } from '../../../../services/api';
import { formatRelative, serverTime } from '../../common/format';
import { useNow } from '../../drive/sync/pipelineHooks';
import { refreshGalleryJobs, useGalleryJobs } from './galleryJobs';
import { WHAT_LABEL, isFailed, isWaiting, latestRebuild, scheduledRebuild, whatOf, workingRebuild } from './rebuildModel';

const REDUCED = '@media (prefers-reduced-motion: reduce)';

const Dot = ({ color, live }) => (
  <Box component="span" sx={{
    width: 8, height: 8, borderRadius: '50%', flexShrink: 0, bgcolor: `${color}.main`,
    boxShadow: (t) => `0 0 0 3px ${alpha(t.palette[color].main, 0.18)}`,
    animation: live ? 'noticePulse 1.4s ease-in-out infinite' : 'none',
    '@keyframes noticePulse': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.35 } },
    [REDUCED]: { animation: 'none' },
  }} />
);

const Line = ({ color, live, icon, children, action, progress }) => (
  <Box sx={(t) => ({
    display: 'flex', flexDirection: 'column', gap: 1, px: 1.5, py: 1.25, borderRadius: 2,
    border: '1px solid', borderColor: alpha(t.palette[color].main, live ? 0.3 : 0.18), bgcolor: alpha(t.palette[color].main, live ? 0.06 : 0.03),
    transition: 'background-color 0.3s, border-color 0.3s',
  })}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minHeight: 30 }}>
      {icon ? <Box sx={{ display: 'flex', color: `${color}.main`, '& svg': { fontSize: 18 } }}>{icon}</Box> : <Dot color={color} live={live} />}
      <Typography variant="body2" color="text.secondary" sx={{ flex: 1, minWidth: 0 }}>{children}</Typography>
      {action}
    </Box>
    {progress !== undefined && (
      <LinearProgress variant={progress === null ? 'indeterminate' : 'determinate'} value={progress || 0}
        sx={{ height: 4, borderRadius: 2, '& .MuiLinearProgress-bar': { transition: 'transform 0.6s ease' } }} />
    )}
  </Box>
);

export const Countdown = ({ run }) => {
  const now = useNow(true);
  const seconds = run.meta?.run_at ? Math.max(0, Math.ceil((serverTime(run.meta.run_at) - now) / 1000)) : null;
  return seconds ? `in ${seconds}s` : 'in a moment';
};

// "Apply now": queue the rebuild immediately instead of waiting out the debounce.
export const StartNow = ({ galleryId, run, label = 'Apply now' }) => {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const start = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await galleriesAPI.regenerate(galleryId, whatOf(run));
      await refreshGalleryJobs(galleryId);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button size="small" color={failed ? 'error' : 'primary'} startIcon={<PlayArrow />} onClick={start} disabled={busy} sx={{ flexShrink: 0 }}>
      {failed ? 'Try again' : label}
    </Button>
  );
};

const Scheduled = ({ galleryId, run }) => (
  <Line color="info" live action={<StartNow galleryId={galleryId} run={run} />}>
    <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>{run.meta?.reason || 'Settings changed'}.</Box>{' '}
    Existing {WHAT_LABEL[whatOf(run)]} are rebuilt <Countdown run={run} />.
  </Line>
);

const Working = ({ run }) => (
  <Line color="primary" live progress={isWaiting(run) ? null : run.progress}>
    {isWaiting(run)
      ? `Rebuilding ${WHAT_LABEL[whatOf(run)]}: waiting for the worker`
      : `Rebuilding ${WHAT_LABEL[whatOf(run)]}: ${run.detail || 'starting'}`}
  </Line>
);

const Idle = ({ last, onRebuild, idleText }) => {
  const action = onRebuild && <Button size="small" startIcon={<Cached />} onClick={onRebuild} sx={{ flexShrink: 0 }}>Rebuild now</Button>;
  if (last && isFailed(last)) {
    return <Line color="error" icon={<ErrorOutline />} action={action}>Last rebuild failed {formatRelative(last.finished_at || last.created_at)}. See Activity for details.</Line>;
  }
  if (last?.status === 'succeeded') {
    return (
      <Line color="success" icon={<CheckCircleOutline />} action={action}>
        Up to date. {WHAT_LABEL[whatOf(last)].replace(/^./, (c) => c.toUpperCase())} rebuilt {formatRelative(last.finished_at)}.
      </Line>
    );
  }
  return <Line color="info" icon={<Schedule />} action={action}>{idleText}</Line>;
};

// One calm status line about cached copies: scheduled, rebuilding, or up to date.
const RebuildNotice = ({ galleryId, onRebuild, idleText = 'Changes here are applied to existing photos automatically.' }) => {
  const { jobs, loaded } = useGalleryJobs(galleryId);
  if (!loaded) return null;
  const working = workingRebuild(jobs);
  const scheduled = scheduledRebuild(jobs);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }} aria-live="polite">
      {working && <Working run={working} />}
      {scheduled && <Scheduled galleryId={galleryId} run={scheduled} />}
      {!working && !scheduled && <Idle last={latestRebuild(jobs)} onRebuild={onRebuild} idleText={idleText} />}
    </Box>
  );
};

export default RebuildNotice;
