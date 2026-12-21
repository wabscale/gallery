import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Box, Paper, Typography, Button, Chip, Collapse, ButtonBase } from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  Cached, CheckCircle, ErrorOutline, TimerOutlined, CleaningServicesOutlined, PhotoSizeSelectLargeOutlined,
  BrandingWatermarkOutlined, DoneAll, PhotoLibraryOutlined, DeleteSweepOutlined, ArrowForward, ExpandMore, CloudDoneOutlined,
} from '@mui/icons-material';
import StageTrack from '../../drive/sync/StageTrack';
import { Stat } from '../../drive/sync/PipelineStats';
import { OverallBar } from '../../drive/sync/SyncPipeline';
import { useElapsed } from '../../drive/sync/pipelineHooks';
import { formatElapsed } from '../../drive/sync/pipelineModel';
import { deriveStages, photoStat, clearedCount, headline, isFailed, isFinished, isWaiting, lastLine } from './rebuildModel';

const REDUCED = '@media (prefers-reduced-motion: reduce)';
const STAGE_ICONS = {
  clear: <CleaningServicesOutlined />, thumbnails: <PhotoSizeSelectLargeOutlined />,
  watermarks: <BrandingWatermarkOutlined />, ready: <DoneAll />,
};

const statusOf = (run) => {
  if (isFailed(run)) return { label: 'Failed', color: 'error', icon: <ErrorOutline /> };
  if (isFinished(run)) return { label: 'Finished', color: 'success', icon: <CheckCircle /> };
  if (run.status === 'retrying') return { label: 'Retrying', color: 'warning' };
  if (isWaiting(run)) return { label: 'Queued', color: 'info' };
  return { label: 'Running', color: 'primary' };
};

const subtitleOf = (run, live) => {
  const meta = run.meta || {};
  if (live && isWaiting(run)) return 'Waiting for the worker to pick it up';
  if (live) return run.detail || 'Starting';
  if (isFailed(run)) return lastLine(run.error) || run.detail;
  return [run.detail, meta.auto ? meta.reason : null].filter(Boolean).join(' \u00b7 ');
};

// The job icon; it turns slowly while the rebuild is live.
const JobIcon = ({ color, live }) => (
  <Box sx={(t) => ({
    width: 44, height: 44, borderRadius: 2, display: 'grid', placeItems: 'center', flexShrink: 0, color: `${color}.main`,
    bgcolor: alpha(t.palette[color].main, 0.08), border: '1px solid', borderColor: alpha(t.palette[color].main, 0.22),
    '& svg': { fontSize: 24, animation: live ? 'rebuildSpin 2.4s linear infinite' : 'none' },
    '@keyframes rebuildSpin': { to: { transform: 'rotate(360deg)' } },
    [REDUCED]: { '& svg': { animation: 'none' } },
  })}>
    {color === 'error' ? <ErrorOutline /> : <Cached />}
  </Box>
);

const Header = ({ run, live, color, onDismiss }) => {
  const status = statusOf(run);
  const elapsed = useElapsed(run, live);
  return (
    <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, gap: 1.75, flexWrap: 'wrap' }}>
      <JobIcon color={color} live={live && !isWaiting(run)} />
      <Box sx={{ flex: 1, minWidth: 180 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="h6" component="h2" sx={{ lineHeight: 1.25, fontSize: { xs: '1.05rem', sm: '1.2rem' } }}>{headline(run)}</Typography>
          <Chip size="small" color={status.color} variant={live ? 'outlined' : 'filled'} icon={status.icon} label={status.label}
            sx={{ height: 22, fontWeight: 700, fontSize: '0.7rem', '& .MuiChip-icon': { fontSize: 15 } }} />
        </Box>
        <Typography variant="body2" color={isFailed(run) ? 'error.main' : 'text.secondary'} noWrap>{subtitleOf(run, live)}</Typography>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, ml: { xs: 0, sm: 'auto' } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary' }}>
          <TimerOutlined sx={{ fontSize: 17 }} />
          <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatElapsed(elapsed)}</Typography>
        </Box>
        <Typography sx={{ fontSize: '1.5rem', fontWeight: 750, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em' }}>
          {Math.round(run.progress || 0)}<Typography component="span" color="text.secondary" sx={{ fontSize: '0.9rem', fontWeight: 600 }}>%</Typography>
        </Typography>
        {!live && onDismiss && <Button variant="outlined" size="small" onClick={onDismiss}>Done</Button>}
      </Box>
    </Box>
  );
};

const Stats = ({ run }) => {
  const photos = photoStat(run);
  const failed = run.meta?.failed || 0;
  const cleared = clearedCount(run);
  return (
    <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' } }}>
      <Box sx={{ gridColumn: { xs: '1 / -1', md: 'auto' } }}>
        <Stat icon={<PhotoLibraryOutlined />} label={photos.label} value={photos.value} of={photos.of || undefined} color="success" />
      </Box>
      <Stat icon={<DeleteSweepOutlined />} label="Old copies cleared" value={cleared} color="info" muted={!cleared} />
      <Stat icon={<ErrorOutline />} label="Failed" value={failed} color="error" muted={!failed} />
    </Box>
  );
};

const FailureList = ({ meta }) => {
  const [open, setOpen] = useState(false);
  const failures = meta.failures || [];
  const more = (meta.failed || 0) - new Set(failures.map((f) => f.image_id)).size;
  if (!failures.length) return null;
  return (
    <Box sx={(t) => ({ borderRadius: 2, border: '1px solid', borderColor: alpha(t.palette.error.main, 0.25), bgcolor: alpha(t.palette.error.main, 0.04) })}>
      <ButtonBase onClick={() => setOpen(!open)} aria-expanded={open}
        sx={{ width: '100%', justifyContent: 'space-between', px: 1.75, py: 1.25, borderRadius: 2, textAlign: 'left' }}>
        <Typography variant="body2" fontWeight={600} color="error.main">
          {meta.failed} {meta.failed === 1 ? 'photo' : 'photos'} could not be rebuilt
        </Typography>
        <ExpandMore fontSize="small" sx={{ color: 'error.main', transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'none' }} />
      </ButtonBase>
      <Collapse in={open} unmountOnExit>
        <Box component="ul" sx={{ m: 0, px: 1.75, pb: 1.5, pt: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 0.75 }}>
          {failures.map((f) => (
            <Box component="li" key={`${f.image_id}-${f.stage}`} sx={{ display: 'flex', gap: 1, minWidth: 0, fontSize: '0.8rem' }}>
              <Typography variant="body2" fontWeight={600} noWrap sx={{ flexShrink: 0, maxWidth: '45%' }}>{f.name}</Typography>
              <Typography variant="body2" color="text.secondary" noWrap>{f.error}</Typography>
            </Box>
          ))}
          {more > 0 && <Typography variant="caption" color="text.secondary" component="li">and {more} more</Typography>}
        </Box>
      </Collapse>
    </Box>
  );
};

const footerText = (run, live) => {
  if (live) return 'Runs on the server. You can leave this page or keep working.';
  if (isFailed(run)) return 'Copies that were not rebuilt are made when a visitor first opens the photo.';
  return 'Visitors now get the rebuilt copies.';
};

const Footer = ({ run, live }) => {
  const navigate = useNavigate();
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', pt: 1.75, borderTop: '1px solid', borderColor: 'divider' }}>
      <CloudDoneOutlined sx={{ fontSize: 18, color: 'text.secondary' }} />
      <Typography variant="caption" color="text.secondary" sx={{ flex: 1, minWidth: 200 }}>
        {footerText(run, live)}
      </Typography>
      <Button size="small" endIcon={<ArrowForward />} onClick={() => navigate('/admin/activity')}>View in Activity</Button>
    </Box>
  );
};

// Live, step-by-step view of a gallery rebuild: stages, counts and failures.
const RebuildPipeline = ({ run, onDismiss }) => {
  const live = !isFinished(run);
  const color = isFailed(run) ? 'error' : live ? 'primary' : 'success';
  const stages = deriveStages(run).map((stage) => ({ ...stage, icon: STAGE_ICONS[stage.key] }));
  return (
    <Paper aria-live="polite" aria-label="Rebuild progress" sx={(t) => ({
      p: { xs: 2, sm: 2.5 }, borderRadius: 3, display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 2.5 },
      border: '1px solid', borderColor: alpha(t.palette[color].main, 0.28),
      backgroundImage: `radial-gradient(120% 80% at 0% 0%, ${alpha(t.palette[color].main, 0.07)}, transparent 60%)`,
    })}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
        <Header run={run} live={live} color={color} onDismiss={onDismiss} />
        <OverallBar value={run.progress || 0} live={live && !isWaiting(run)} color={color} />
      </Box>
      <StageTrack stages={stages} label="Rebuild stages" />
      <Stats run={run} />
      <FailureList meta={run.meta || {}} />
      <Footer run={run} live={live} />
    </Paper>
  );
};

export default RebuildPipeline;
