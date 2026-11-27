import { useEffect, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Alert, Typography } from '@mui/material';
import { galleriesAPI } from '../../../services/api';
import DriveFolderField, { DriveMark, useDrivePreview } from './DriveFolderField';

// Add the photos of a Drive folder to an existing gallery.
const ImportDriveDialog = ({ open, gallery, onClose, onStarted }) => {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const preview = useDrivePreview(url);
  useEffect(() => { if (open) { setUrl(''); setError(''); } }, [open]);
  const count = preview.preview?.photo_count || 0;

  const start = async () => {
    setSaving(true);
    setError('');
    try {
      await galleriesAPI.importFromDrive(gallery.id, url);
      onStarted();
    } catch (err) {
      setError(err.response?.data?.error || 'The import could not be started');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><DriveMark /> Import from Google Drive</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Photos in the folder are added to "{gallery.name}". Ones already in the gallery (same file name) are skipped, so it is safe to import a folder again after new photos are added.
        </Typography>
        <DriveFolderField url={url} onUrl={setUrl} preview={preview} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={start} disabled={saving || preview.status !== 'ready' || !count}>
          {saving ? 'Starting...' : count ? `Import ${count} photos` : 'Import'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ImportDriveDialog;
