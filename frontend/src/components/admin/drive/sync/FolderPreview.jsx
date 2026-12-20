import { useEffect, useState } from 'react';
import { Box, Chip, Typography, Alert, TextField, InputAdornment, CircularProgress } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { CheckCircle, FolderRounded, BlockRounded } from '@mui/icons-material';
import { driveSyncAPI } from '../../../../services/api';
import { DriveMark } from '../DriveFolderField';
import { plural } from './syncFormat';

const IDLE = { status: 'idle', preview: null, error: '' };

// Checks a pasted root folder link (debounced) and lists the subfolders it would import.
export const useFolderPreview = (url) => {
  const [state, setState] = useState(IDLE);
  useEffect(() => {
    if (!url.trim()) {
      setState(IDLE);
      return undefined;
    }
    setState((s) => ({ ...s, status: 'checking', error: '' }));
    const timer = setTimeout(() => {
      driveSyncAPI.preview(url)
        .then((r) => setState({ status: 'ready', preview: r.data, error: '' }))
        .catch((err) => setState({ status: 'error', preview: null, error: err.response?.data?.error || 'Could not open that folder' }));
    }, 600);
    return () => clearTimeout(timer);
  }, [url]);
  return state;
};

const FolderChips = ({ preview }) => {
  const hidden = preview.folder_count - preview.folders.length;
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1.5 }}>
      {preview.folders.map((f) => (
        <Chip key={f.name} size="small" variant="outlined"
          icon={f.ignored ? <BlockRounded /> : <FolderRounded />}
          label={f.ignored ? `${f.name} (do not import)` : f.name}
          sx={{
            maxWidth: 260, fontWeight: 500, opacity: f.ignored ? 0.6 : 1,
            textDecoration: f.ignored ? 'line-through' : 'none',
            '& .MuiChip-icon': { color: f.ignored ? 'text.disabled' : 'warning.main' },
          }} />
      ))}
      {hidden > 0 && <Chip size="small" label={`+${hidden} more`} />}
    </Box>
  );
};

const PreviewSummary = ({ preview }) => (
  <Box sx={{
    p: 2, borderRadius: 2, border: '1px solid', borderColor: (t) => alpha(t.palette.success.main, 0.35),
    bgcolor: (t) => alpha(t.palette.success.main, 0.05),
  }}>
    <Box sx={{ display: 'flex', gap: 1.25, alignItems: 'center' }}>
      <CheckCircle color="success" />
      <Box sx={{ minWidth: 0 }}>
        <Typography fontWeight={700} noWrap>{preview.name}</Typography>
        <Typography variant="body2" color="text.secondary">
          {preview.folder_count
            ? `${plural(preview.folder_count, 'subfolder')} found. Each one with photos becomes a private gallery.`
            : 'No subfolders yet. Galleries appear as soon as you add folders of photos.'}
        </Typography>
      </Box>
    </Box>
    {preview.folders.length > 0 && <FolderChips preview={preview} />}
  </Box>
);

// Root folder link input plus what was found there.
const FolderPreview = ({ url, onUrl, state }) => (
  <Box sx={{ display: 'grid', gap: 1.5 }}>
    <TextField fullWidth label="Google Drive folder link" placeholder="https://drive.google.com/drive/folders/..."
      value={url} onChange={(e) => onUrl(e.target.value)}
      helperText='Share it as "Anyone with the link", or with the platform&apos;s connected Google account'
      slotProps={{ input: {
        startAdornment: <InputAdornment position="start"><DriveMark /></InputAdornment>,
        endAdornment: state.status === 'checking' ? <InputAdornment position="end"><CircularProgress size={18} /></InputAdornment> : null,
      } }} />
    {state.status === 'ready' && <PreviewSummary preview={state.preview} />}
    {state.status === 'ready' && state.preview.loose_photo_count > 0 && (
      <Alert severity="warning">
        {plural(state.preview.loose_photo_count, 'photo')} sit directly in this folder, outside any subfolder. Only photos inside subfolders are imported.
      </Alert>
    )}
    {state.status === 'error' && <Alert severity="error">{state.error}</Alert>}
  </Box>
);

export default FolderPreview;
