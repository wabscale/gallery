import { useEffect, useState } from 'react';
import { Box, TextField, Typography, CircularProgress, Alert, InputAdornment, Link } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { FolderOutlined, CheckCircle } from '@mui/icons-material';
import { galleriesAPI } from '../../../services/api';
import { formatBytes } from '../charts';
import { useAuth } from '../../../hooks/useAuth';

export const DriveMark = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 87.3 78" aria-hidden="true">
    <path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da" />
    <path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z" fill="#00ac47" />
    <path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335" />
    <path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d" />
    <path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc" />
    <path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00" />
  </svg>
);

// Checks a pasted folder link (debounced) and reports what was found.
export const useDrivePreview = (url) => {
  const [state, setState] = useState({ status: 'idle', preview: null, error: '', notEnabled: false });
  useEffect(() => {
    if (!url.trim()) {
      setState({ status: 'idle', preview: null, error: '', notEnabled: false });
      return undefined;
    }
    setState((s) => ({ ...s, status: 'checking', error: '' }));
    const timer = setTimeout(() => {
      galleriesAPI.drivePreview(url)
        .then((r) => setState({ status: 'ready', preview: r.data, error: '', notEnabled: false }))
        .catch((err) => setState({ status: 'error', preview: null, error: err.response?.data?.error || 'Could not open that folder',
          notEnabled: err.response?.status === 409 }));
    }, 600);
    return () => clearTimeout(timer);
  }, [url]);
  return state;
};

const FolderSummary = ({ preview }) => (
  <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', p: 1.75, borderRadius: 2, border: '1px solid',
    borderColor: (t) => alpha(t.palette.success.main, 0.35), bgcolor: (t) => alpha(t.palette.success.main, 0.06) }}>
    <CheckCircle color="success" sx={{ mt: 0.25 }} />
    <Box sx={{ minWidth: 0 }}>
      <Typography fontWeight={700} noWrap>{preview.name}</Typography>
      <Typography variant="body2" color="text.secondary">
        {preview.photo_count} {preview.photo_count === 1 ? 'photo' : 'photos'} · {formatBytes(preview.total_bytes)}
        {preview.other_count ? ` · ${preview.other_count} other files will be skipped` : ''}
      </Typography>
      {preview.samples.length > 0 && (
        <Typography variant="caption" color="text.secondary" noWrap component="div" sx={{ mt: 0.5 }}>
          {preview.samples.join(', ')}{preview.photo_count > preview.samples.length ? ', ...' : ''}
        </Typography>
      )}
    </Box>
  </Box>
);

const NotEnabled = ({ message }) => {
  const { user } = useAuth();
  return (
    <Alert severity="info">
      {message}
      {user?.is_super_admin && <> <Link href="/admin/platform/system">Open Platform &gt; System</Link></>}
    </Alert>
  );
};

// URL input plus live feedback about the folder it points to.
const DriveFolderField = ({ url, onUrl, preview }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
    <TextField fullWidth autoFocus label="Google Drive folder link" placeholder="https://drive.google.com/drive/folders/..."
      value={url} onChange={(e) => onUrl(e.target.value)}
      helperText="Share the folder as &quot;Anyone with the link&quot;, or with the platform's connected Google account"
      slotProps={{ input: {
        startAdornment: <InputAdornment position="start"><DriveMark /></InputAdornment>,
        endAdornment: preview.status === 'checking' ? <InputAdornment position="end"><CircularProgress size={18} /></InputAdornment>
          : preview.status === 'ready' ? <InputAdornment position="end"><FolderOutlined color="success" /></InputAdornment> : null,
      } }} />
    {preview.status === 'ready' && <FolderSummary preview={preview.preview} />}
    {preview.status === 'error' && (preview.notEnabled ? <NotEnabled message={preview.error} /> : <Alert severity="error">{preview.error}</Alert>)}
  </Box>
);

export default DriveFolderField;
