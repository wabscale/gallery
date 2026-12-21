import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Box, Typography, LinearProgress, Button, Collapse } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { AutoAwesome, FolderZipOutlined, ErrorOutline, ArrowForward, Schedule, DeleteSweepOutlined } from '@mui/icons-material';
import { serverTime } from '../common/format';
import { DriveMark } from '../drive/DriveFolderField';
import { useGalleryJobs } from './rebuild/galleryJobs';
import RebuildPipeline from './rebuild/RebuildPipeline';
import { Countdown, StartNow } from './rebuild/RebuildNotice';
import { RECENT_MS, WHAT_LABEL, isFinished, latestRebuild, scheduledRebuild, whatOf, workingRebuild } from './rebuild/rebuildModel';

const RECENT_FAILURE_MS = 60 * 60 * 1000;
const DISMISSED_KEY = 'dismissedRebuilds';
const LIVE = ['queued', 'running', 'retrying'];

const Strip = ({ color, icon, title, detail, progress, action }) => (
  <Box sx={{
    display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.25, borderRadius: 2,
    border: '1px solid', borderColor: (t) => alpha(t.palette[color].main, 0.3), bgcolor: (t) => alpha(t.palette[color].main, 0.06),
  }}>
    <Box sx={{ color: `${color}.main`, display: 'flex', '& svg': { fontSize: 22 } }}>{icon}</Box>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="body2" fontWeight={700} noWrap>{title}</Typography>
      {detail && <Typography variant="caption" color="text.secondary" noWrap component="div">{detail}</Typography>}
      {progress !== undefined && (
        <LinearProgress variant={progress === null ? 'indeterminate' : 'determinate'} value={progress || 0} color={color}
          sx={{ mt: 0.75, height: 4, borderRadius: 2 }} />
      )}
    </Box>
    {action}
  </Box>
);

const summarize = (jobs) => {
  const images = jobs.filter((j) => j.kind === 'image');
  const activeImages = images.filter((j) => LIVE.includes(j.status));
  const running = activeImages.find((j) => j.status === 'running');
  const doneProgress = activeImages.reduce((sum, j) => sum + (j.progress || 0), 0);
  const zip = jobs.find((j) => j.kind === 'zip' && ['scheduled', 'queued', 'running'].includes(j.status));
  const failures = images.filter((j) => j.status === 'failed' && Date.now() - serverTime(j.created_at) < RECENT_FAILURE_MS);
  const imports = jobs.filter((j) => j.kind === 'import' && LIVE.includes(j.status));
  const cleanup = jobs.find((j) => j.kind === 'cleanup' && LIVE.includes(j.status));
  return { activeImages, running, imageProgress: activeImages.length ? doneProgress / activeImages.length : 0, zip, failures, imports, cleanup };
};

const zipText = (zip) => (zip.status === 'scheduled'
  ? { title: 'Download archive will be refreshed shortly', detail: 'Waits for uploads to settle, then builds in the background' }
  : { title: 'Preparing the download archive', detail: zip.detail || 'Compressing photos' });

const REFRESH_EVERY_MS = 8000;

// While a Drive import runs, reload the photo grid every few seconds so new
// photos appear, and once more when it finishes.
const useRefreshWhileImporting = (imports, onPhotosChanged) => {
  const last = useRef(0);
  const wasImporting = useRef(false);
  const importing = imports.length > 0;
  const progress = imports.map((j) => j.progress).join(',');
  useEffect(() => {
    if (!onPhotosChanged) return;
    const due = Date.now() - last.current > REFRESH_EVERY_MS;
    if ((importing && due) || (!importing && wasImporting.current)) {
      last.current = Date.now();
      onPhotosChanged();
    }
    wasImporting.current = importing;
  }, [importing, progress, onPhotosChanged]);
};

// The rebuild to show as a pipeline card: the working one, else a recent finished one not yet dismissed.
const useRebuildCard = (jobs) => {
  const [dismissed, setDismissed] = useState(() => JSON.parse(localStorage.getItem(DISMISSED_KEY) || '[]'));
  const working = workingRebuild(jobs);
  const last = latestRebuild(jobs);
  const recent = last && isFinished(last) && Date.now() - serverTime(last.finished_at || last.created_at) < RECENT_MS
    && !dismissed.includes(last.id) ? last : null;
  const dismiss = (id) => {
    const next = [id, ...dismissed].slice(0, 20);
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
    setDismissed(next);
  };
  return { run: working || recent, dismiss };
};

const ImportStrip = ({ job }) => (
  <Strip color="primary" icon={<DriveMark size={20} />} progress={job.status === 'running' ? job.progress : null}
    title={job.title.replace(/^Import /, 'Importing ')} detail={job.detail || 'Waiting for the worker'} />
);

const ScheduledRebuildStrip = ({ galleryId, run }) => (
  <Strip color="info" icon={<Schedule />}
    title={<>{WHAT_LABEL[whatOf(run)].replace(/^./, (c) => c.toUpperCase())} will be rebuilt <Countdown run={run} /></>}
    detail={`${run.meta?.reason || 'Settings changed'}. Waits for edits to settle, then runs in the background.`}
    action={<StartNow galleryId={galleryId} run={run} label="Start now" />} />
);

const ImageStrips = ({ activeImages, running, imageProgress, failures }) => {
  const navigate = useNavigate();
  const n = activeImages.length;
  return (
    <>
      {n > 0 && (
        <Strip color="primary" icon={<AutoAwesome />} progress={running ? imageProgress : null}
          title={`Processing ${n} ${n === 1 ? 'photo' : 'photos'}`}
          detail={running ? `${running.title.replace('Process ', '')}: ${running.detail || 'starting'}` : 'Waiting for the worker'} />
      )}
      {failures.length > 0 && (
        <Strip color="error" icon={<ErrorOutline />} title={`${failures.length} ${failures.length === 1 ? 'photo' : 'photos'} could not be processed`}
          detail={failures[0].error?.split('\n').pop()}
          action={<Button size="small" color="error" endIcon={<ArrowForward />} onClick={() => navigate('/admin/activity')}>Details</Button>} />
      )}
    </>
  );
};

// Live status of background work for one gallery, shown above its photos.
const ProcessingBanner = ({ galleryId, refreshKey, onPhotosChanged }) => {
  const { jobs, refresh } = useGalleryJobs(galleryId);
  const summary = useMemo(() => summarize(jobs), [jobs]);
  const { zip, imports, cleanup } = summary;
  const rebuild = useRebuildCard(jobs);
  const scheduled = scheduledRebuild(jobs);
  useRefreshWhileImporting(imports, onPhotosChanged);
  useEffect(() => { if (refreshKey) refresh(); }, [refreshKey, refresh]);
  const show = imports.length > 0 || summary.activeImages.length > 0 || zip || summary.failures.length > 0
    || rebuild.run || scheduled || cleanup;

  return (
    <Collapse in={!!show} unmountOnExit>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {rebuild.run && <RebuildPipeline run={rebuild.run} onDismiss={() => rebuild.dismiss(rebuild.run.id)} />}
        {scheduled && <ScheduledRebuildStrip galleryId={galleryId} run={scheduled} />}
        {imports.map((job) => <ImportStrip key={job.id} job={job} />)}
        <ImageStrips {...summary} />
        {zip && <Strip color="info" icon={<FolderZipOutlined />} progress={zip.status === 'running' ? zip.progress : undefined} {...zipText(zip)} />}
        {cleanup && (
          <Strip color="info" icon={<DeleteSweepOutlined />} title="Removing deleted files from storage"
            detail={cleanup.detail || 'Waiting for the worker'} progress={cleanup.status === 'running' ? cleanup.progress : null} />
        )}
      </Box>
    </Collapse>
  );
};

export default ProcessingBanner;
