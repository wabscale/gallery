import { Box, Paper, Typography, Button, Chip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { TimerOutlined, CheckCircle, ErrorOutline } from '@mui/icons-material';
import { DriveMark } from '../DriveFolderField';
import StageTrack from './StageTrack';
import PipelineStats from './PipelineStats';
import FolderLanes from './FolderLanes';
import { useElapsed } from './pipelineHooks';
import { deriveStages, formatElapsed, isFailed, isFinished, lastLine } from './pipelineModel';

const REDUCED = '@media (prefers-reduced-motion: reduce)';

const statusOf = (run) => {
  if (isFailed(run)) return { label: 'Failed', color: 'error', icon: <ErrorOutline /> };
  if (isFinished(run)) return { label: 'Finished', color: 'success', icon: <CheckCircle /> };
  if (run.status === 'retrying') return { label: 'Retrying', color: 'warning' };
  if (run.status === 'queued' || run.meta?.stage === 'queued') return { label: 'Queued', color: 'info' };
  return { label: 'Running', color: 'primary' };
};

// Overall progress; a light sheen sweeps across while the run is live.
export const OverallBar = ({ value, live, color }) => (
  <Box role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} aria-label="Overall progress"
    sx={{ position: 'relative', height: 6, borderRadius: 3, overflow: 'hidden', bgcolor: 'action.hover' }}>
    <Box sx={(t) => ({
      position: 'absolute', inset: 0, right: 'auto', width: `${value}%`, borderRadius: 3,
      background: `linear-gradient(90deg, ${alpha(t.palette[color].main, 0.7)}, ${t.palette[color].main})`,
      boxShadow: `0 0 12px ${alpha(t.palette[color].main, 0.5)}`, transition: 'width 0.6s cubic-bezier(.2,.8,.2,1)',
      overflow: 'hidden',
      '&::after': live ? {
        content: '""', position: 'absolute', inset: 0,
        background: `linear-gradient(90deg, transparent, ${alpha('#fff', 0.45)}, transparent)`,
        transform: 'translateX(-100%)', animation: 'pipelineSheen 1.8s ease-in-out infinite',
      } : {},
      '@keyframes pipelineSheen': { to: { transform: 'translateX(100%)' } },
      [REDUCED]: { transition: 'none', '&::after': { animation: 'none', display: 'none' } },
    })} />
  </Box>
);

const Header = ({ run, live, onDismiss }) => {
  const meta = run.meta || {};
  const status = statusOf(run);
  const elapsed = useElapsed(run, live);
  return (
    <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, gap: 1.75, flexWrap: 'wrap' }}>
      <Box sx={(t) => ({ width: 44, height: 44, borderRadius: 2, display: 'grid', placeItems: 'center', flexShrink: 0,
        bgcolor: alpha(t.palette.primary.main, 0.08), border: '1px solid', borderColor: alpha(t.palette.primary.main, 0.2) })}>
        <DriveMark size={24} />
      </Box>
      <Box sx={{ flex: 1, minWidth: 180 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="h6" component="h2" sx={{ lineHeight: 1.25 }}>{meta.initial ? 'First import' : 'Syncing new photos'}</Typography>
          <Chip size="small" color={status.color} variant={live ? 'outlined' : 'filled'} icon={status.icon} label={status.label}
            sx={{ height: 22, fontWeight: 700, fontSize: '0.7rem', '& .MuiChip-icon': { fontSize: 15 } }} />
        </Box>
        <Typography variant="body2" color="text.secondary" noWrap>
          {meta.root ? `From "${meta.root}"` : 'From Google Drive'}{run.detail && live ? ` \u00b7 ${run.detail}` : ''}
        </Typography>
      </Box>
      <HeaderMeta elapsed={elapsed} progress={run.progress} finished={!live} onDismiss={onDismiss} />
    </Box>
  );
};

const HeaderMeta = ({ elapsed, progress, finished, onDismiss }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, ml: { xs: 0, sm: 'auto' } }}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary' }}>
      <TimerOutlined sx={{ fontSize: 17 }} />
      <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatElapsed(elapsed)}</Typography>
    </Box>
    <Typography sx={{ fontSize: '1.5rem', fontWeight: 750, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em' }}>
      {Math.round(progress || 0)}<Typography component="span" color="text.secondary" sx={{ fontSize: '0.9rem', fontWeight: 600 }}>%</Typography>
    </Typography>
    {finished && onDismiss && <Button variant="outlined" size="small" onClick={onDismiss}>Done</Button>}
  </Box>
);

// Live, step-by-step view of a Drive sync run: stages, totals and every folder.
const SyncPipeline = ({ run, onDismiss }) => {
  if (!run) return null;
  const meta = run.meta || {};
  const live = !isFinished(run);
  const failed = isFailed(run);
  const color = failed ? 'error' : live ? 'primary' : 'success';
  return (
    <Paper aria-live="polite" sx={(t) => ({
      p: { xs: 2, sm: 3 }, borderRadius: 3, display: 'flex', flexDirection: 'column', gap: { xs: 2.25, sm: 3 },
      border: '1px solid', borderColor: alpha(t.palette[color].main, 0.28),
      backgroundImage: `radial-gradient(120% 80% at 0% 0%, ${alpha(t.palette[color].main, 0.07)}, transparent 60%)`,
    })}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
        <Header run={run} live={live} onDismiss={onDismiss} />
        <OverallBar value={run.progress || 0} live={live} color={color} />
        {failed && run.error && <Typography variant="body2" color="error.main">{lastLine(run.error)}</Typography>}
      </Box>
      <StageTrack stages={deriveStages(run)} />
      <PipelineStats meta={meta} />
      <FolderLanes folders={meta.folders || []} looseFiles={meta.loose_files || 0} />
    </Paper>
  );
};

export default SyncPipeline;
