import { useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router';
import { Box, Typography, LinearProgress, Button, Collapse } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { AutoAwesome, FolderZipOutlined, ErrorOutline, ArrowForward } from '@mui/icons-material';
import { jobsAPI } from '../../../services/api';
import { serverTime } from '../common/format';
import { useJobs } from '../jobs/useJobs';
import { DriveMark } from '../drive/DriveFolderField';

const RECENT_FAILURE_MS = 60 * 60 * 1000;
const fetchJobs = (params) => jobsAPI.list(params);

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
  const activeImages = images.filter((j) => ['queued', 'running', 'retrying'].includes(j.status));
  const running = activeImages.find((j) => j.status === 'running');
  const doneProgress = activeImages.reduce((sum, j) => sum + (j.progress || 0), 0);
  const zip = jobs.find((j) => j.kind === 'zip' && ['scheduled', 'queued', 'running'].includes(j.status));
  const failures = images.filter((j) => j.status === 'failed' && Date.now() - serverTime(j.created_at) < RECENT_FAILURE_MS);
  const imports = jobs.filter((j) => j.kind === 'import' && ['queued', 'running', 'retrying'].includes(j.status));
  return { activeImages, running, imageProgress: activeImages.length ? doneProgress / activeImages.length : 0, zip, failures, imports };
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

const ImportStrip = ({ job }) => (
  <Strip color="primary" icon={<DriveMark size={20} />} progress={job.status === 'running' ? job.progress : null}
    title={job.title.replace(/^Import /, 'Importing ')} detail={job.detail || 'Waiting for the worker'} />
);

// Live status of background work for one gallery, shown above its photos.
const ProcessingBanner = ({ galleryId, refreshKey, onPhotosChanged }) => {
  const navigate = useNavigate();
  const { jobs } = useJobs(fetchJobs, { gallery_id: galleryId, limit: 200, refresh: refreshKey });
  const { activeImages, running, imageProgress, zip, failures, imports } = useMemo(() => summarize(jobs), [jobs]);
  useRefreshWhileImporting(imports, onPhotosChanged);
  const show = imports.length > 0 || activeImages.length > 0 || zip || failures.length > 0;
  const n = activeImages.length;

  return (
    <Collapse in={!!show} unmountOnExit>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {imports.map((job) => <ImportStrip key={job.id} job={job} />)}
        {n > 0 && (
          <Strip color="primary" icon={<AutoAwesome />} progress={running ? imageProgress : null}
            title={`Processing ${n} ${n === 1 ? 'photo' : 'photos'}`}
            detail={running ? `${running.title.replace('Process ', '')}: ${running.detail || 'starting'}` : 'Waiting for the worker'} />
        )}
        {zip && <Strip color="info" icon={<FolderZipOutlined />} progress={zip.status === 'running' ? zip.progress : undefined} {...zipText(zip)} />}
        {failures.length > 0 && (
          <Strip color="error" icon={<ErrorOutline />} title={`${failures.length} ${failures.length === 1 ? 'photo' : 'photos'} could not be processed`}
            detail={failures[0].error?.split('\n').pop()}
            action={<Button size="small" color="error" endIcon={<ArrowForward />} onClick={() => navigate('/admin/activity')}>Details</Button>} />
        )}
      </Box>
    </Collapse>
  );
};

export default ProcessingBanner;
