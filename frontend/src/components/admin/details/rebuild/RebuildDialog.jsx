import { useEffect, useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography, Alert, CircularProgress,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  Cached, PhotoSizeSelectLargeOutlined, BrandingWatermarkOutlined, AutoAwesomeMotionOutlined,
  CleaningServicesOutlined, CloudDoneOutlined,
} from '@mui/icons-material';
import { galleriesAPI } from '../../../../services/api';
import { IconTile, FieldLabel, OptionTiles } from '../fields';
import { refreshGalleryJobs, useGalleryJobs } from './galleryJobs';
import { WHAT_LABEL, covers, whatOf, workingRebuild } from './rebuildModel';

const WHAT_OPTIONS = [
  { value: 'thumbnails', label: 'Thumbnails', visual: <PhotoSizeSelectLargeOutlined /> },
  { value: 'watermarks', label: 'Watermarks', visual: <BrandingWatermarkOutlined /> },
  { value: 'all', label: 'Both', visual: <AutoAwesomeMotionOutlined /> },
];

const plural = (n, one, many) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

// The steps the server will run, in plain words.
const planSteps = (gallery, what) => {
  const photos = plural(gallery.images?.length ?? gallery.image_count ?? 0, 'photo', 'photos');
  const steps = [{
    icon: <CleaningServicesOutlined />, title: 'Clear old copies',
    text: `Removes the cached ${WHAT_LABEL[what]} so nothing stale is served. Originals are never touched.`,
  }];
  if (what !== 'watermarks') {
    steps.push({ icon: <PhotoSizeSelectLargeOutlined />, title: 'Render thumbnails',
      text: `Small, medium and large sizes for ${photos} at ${gallery.thumbnail_quality ?? 85}% quality.` });
  }
  if (gallery.watermark_enabled) {
    const full = what !== 'thumbnails' && !gallery.thumbnail_only;
    steps.push({ icon: <BrandingWatermarkOutlined />, title: what === 'thumbnails' ? 'Re-watermark thumbnails' : 'Apply watermarks',
      text: `${full ? 'Watermarked thumbnails and full-size images' : 'Watermarked thumbnails'} with the current settings.` });
  }
  return steps;
};

const StepList = ({ steps }) => (
  <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none' }}>
    {steps.map((step, i) => (
      <Box component="li" key={step.title} sx={{ display: 'flex', gap: 1.5, position: 'relative', pb: i < steps.length - 1 ? 2 : 0 }}>
        {i < steps.length - 1 && (
          <Box aria-hidden sx={{ position: 'absolute', left: 15, top: 34, bottom: 2, width: 2, borderRadius: 1, bgcolor: 'divider' }} />
        )}
        <Box sx={(t) => ({
          width: 32, height: 32, borderRadius: '50%', flexShrink: 0, display: 'grid', placeItems: 'center', color: 'primary.main',
          bgcolor: alpha(t.palette.primary.main, 0.1), border: '1px solid', borderColor: alpha(t.palette.primary.main, 0.3),
          '& svg': { fontSize: 17 },
        })}>
          {step.icon}
        </Box>
        <Box sx={{ minWidth: 0, pt: 0.25 }}>
          <Typography variant="body2" fontWeight={700}>{step.title}</Typography>
          <Typography variant="body2" color="text.secondary">{step.text}</Typography>
        </Box>
      </Box>
    ))}
  </Box>
);

// What the dialog says about a rebuild that is already waiting or running.
const ExistingRun = ({ run, what }) => {
  if (!run) return null;
  const same = covers(whatOf(run), what);
  const progress = run.status === 'running' ? ` (${Math.round(run.progress || 0)}%)` : '';
  return (
    <Alert severity="info" variant="outlined" sx={{ borderRadius: 2 }}>
      {same
        ? `A rebuild of ${WHAT_LABEL[whatOf(run)]} is already ${run.status === 'running' ? 'running' : 'queued'}${progress}. Starting it again is not needed.`
        : `A rebuild of ${WHAT_LABEL[whatOf(run)]} is in progress${progress}. This one runs right after it.`}
    </Alert>
  );
};

const BackgroundNote = () => (
  <Box sx={(t) => ({ display: 'flex', gap: 1.25, alignItems: 'flex-start', p: 1.5, borderRadius: 2, bgcolor: alpha(t.palette.success.main, 0.06),
    border: '1px solid', borderColor: alpha(t.palette.success.main, 0.2) })}>
    <CloudDoneOutlined sx={{ color: 'success.main', fontSize: 20, mt: 0.1 }} />
    <Typography variant="body2" color="text.secondary">
      Runs on the server. You can close this page or keep editing; progress shows above your photos and on the Activity page.
    </Typography>
  </Box>
);

const useQueue = (gallery, onClose) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const start = async (what) => {
    setBusy(true);
    setError('');
    try {
      await galleriesAPI.regenerate(gallery.id, what);
      await refreshGalleryJobs(gallery.id);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not start the rebuild');
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, start };
};

// Confirms a background rebuild of a gallery's cached thumbnails and/or watermarks.
const RebuildDialog = ({ open, onClose, gallery, what: initialWhat = 'thumbnails' }) => {
  const [what, setWhat] = useState(initialWhat);
  const queue = useQueue(gallery, onClose);
  const { jobs } = useGalleryJobs(gallery.id);
  const existing = workingRebuild(jobs);
  const redundant = existing && covers(whatOf(existing), what);
  const { setError } = queue;

  useEffect(() => {
    if (!open) return;
    setWhat(gallery.watermark_enabled || initialWhat !== 'watermarks' ? initialWhat : 'thumbnails');
    setError('');
  }, [open, initialWhat, gallery.watermark_enabled, setError]);

  return (
    <Dialog open={open} onClose={() => !queue.busy && onClose()} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <IconTile icon={<Cached />} />
        <Box>
          <Box>Rebuild cached copies</Box>
          <Typography variant="body2" color="text.secondary">Re-render what visitors see from your original photos</Typography>
        </Box>
      </DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {gallery.watermark_enabled && (
          <Box>
            <FieldLabel>Rebuild</FieldLabel>
            <OptionTiles ariaLabel="What to rebuild" options={WHAT_OPTIONS} value={what} onChange={setWhat} />
          </Box>
        )}
        <Box>
          <FieldLabel>What happens</FieldLabel>
          <StepList steps={planSteps(gallery, what)} />
        </Box>
        <ExistingRun run={existing} what={what} />
        <BackgroundNote />
        {queue.error && <Alert severity="error">{queue.error}</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} disabled={queue.busy}>{redundant ? 'Close' : 'Cancel'}</Button>
        {!redundant && (
          <Button variant="contained" onClick={() => queue.start(what)} disabled={queue.busy}
            startIcon={queue.busy ? <CircularProgress size={16} color="inherit" /> : <Cached />}>
            {queue.busy ? 'Starting...' : 'Start rebuild'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default RebuildDialog;
