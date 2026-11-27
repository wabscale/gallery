import { useState } from 'react';
import { Box, Typography, Button, CircularProgress } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { CloudUpload, DeleteOutline, Image as ImageIcon } from '@mui/icons-material';
import { orgAPI } from '../../../services/api';

// One uploadable brand asset with a preview well. The checkerboard behind
// the preview shows off transparent logos honestly.
const AssetSlot = ({ kind, label, hint, accept, url, shape = 'wide', onChange, onError }) => {
  const [busy, setBusy] = useState(false);

  const run = async (action) => {
    setBusy(true);
    try {
      const response = await action();
      onChange(kind, response.data.url);
    } catch (err) {
      onError(err.response?.data?.error || `Failed to update ${label.toLowerCase()}`);
    } finally {
      setBusy(false);
    }
  };

  const upload = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) run(() => orgAPI.uploadAsset(kind, file));
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
      <Typography variant="body2" fontWeight={600}>{label}</Typography>
      <Box sx={{
        position: 'relative', aspectRatio: shape === 'square' ? '1' : shape === 'portrait' ? '4 / 5' : '16 / 9',
        borderRadius: 2, overflow: 'hidden', border: '1px dashed', borderColor: (t) => alpha(t.palette.text.secondary, 0.35),
        display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'text.disabled',
        backgroundImage: url && shape !== 'portrait' ? 'repeating-conic-gradient(rgba(128,128,128,0.12) 0% 25%, transparent 0% 50%)' : 'none',
        backgroundSize: '16px 16px',
      }}>
        {url ? (
          <Box component="img" src={url} alt={label} sx={{
            maxWidth: shape === 'portrait' ? '100%' : '80%', maxHeight: shape === 'portrait' ? '100%' : '70%',
            width: shape === 'portrait' ? '100%' : 'auto', height: shape === 'portrait' ? '100%' : 'auto',
            objectFit: shape === 'portrait' ? 'cover' : 'contain', imageRendering: kind === 'favicon' ? 'pixelated' : 'auto',
            ...(kind === 'favicon' && { width: '40%', height: 'auto', maxWidth: 96 }),
          }} />
        ) : <ImageIcon sx={{ fontSize: 36 }} />}
        {busy && <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'rgba(0,0,0,0.35)' }}><CircularProgress size={24} /></Box>}
      </Box>
      <Typography variant="caption" color="text.secondary">{hint}</Typography>
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button size="small" variant="outlined" component="label" startIcon={<CloudUpload />} disabled={busy} sx={{ flex: 1 }}>
          {url ? 'Replace' : 'Upload'}
          <input type="file" hidden accept={accept} onChange={upload} />
        </Button>
        {url && (
          <Button size="small" color="error" onClick={() => run(() => orgAPI.deleteAsset(kind))} disabled={busy} aria-label={`Remove ${label}`}>
            <DeleteOutline fontSize="small" />
          </Button>
        )}
      </Box>
    </Box>
  );
};

export default AssetSlot;
