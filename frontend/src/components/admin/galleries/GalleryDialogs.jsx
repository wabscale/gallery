import { useEffect, useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, FormControlLabel, Switch,
  Button, Alert, Box, Typography, Tabs, Tab,
} from '@mui/material';
import { WarningAmber } from '@mui/icons-material';
import { GalleryCover } from './GalleryBadges';
import DriveFolderField, { DriveMark, useDrivePreview } from '../drive/DriveFolderField';

const EMPTY_GALLERY = { name: '', is_public: true, password: '' };

const EmptyGalleryForm = ({ form, setForm, onSubmit }) => (
  <>
    <TextField fullWidth autoFocus label="Gallery Name" value={form.name} required margin="normal"
      onChange={(e) => setForm({ ...form, name: e.target.value })}
      onKeyDown={(e) => e.key === 'Enter' && form.name && onSubmit()} />
    <FormControlLabel label="Public Gallery"
      control={<Switch checked={form.is_public} onChange={(e) => setForm({ ...form, is_public: e.target.checked })} />} />
    <TextField fullWidth type="password" label="Password (optional)" value={form.password} margin="normal"
      onChange={(e) => setForm({ ...form, password: e.target.value })} helperText="Leave empty for no password protection" />
  </>
);

// Gallery name follows the folder title until the admin types their own.
const useDriveForm = (open) => {
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [nameEdited, setNameEdited] = useState(false);
  const [isPublic, setIsPublic] = useState(false);
  const preview = useDrivePreview(url);
  useEffect(() => {
    if (open) { setUrl(''); setName(''); setNameEdited(false); setIsPublic(false); }
  }, [open]);
  useEffect(() => {
    if (preview.status === 'ready' && !nameEdited) setName(preview.preview.name);
  }, [preview, nameEdited]);
  return { url, setUrl, name, setName: (v) => { setName(v); setNameEdited(true); }, isPublic, setIsPublic, preview };
};

const DriveImportForm = ({ drive }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
    <DriveFolderField url={drive.url} onUrl={drive.setUrl} preview={drive.preview} />
    {drive.preview.status === 'ready' && (
      <>
        <TextField fullWidth label="Gallery name" value={drive.name} onChange={(e) => drive.setName(e.target.value)}
          helperText="Taken from the folder title" />
        <FormControlLabel label="Public gallery (listed on the site)"
          control={<Switch checked={drive.isPublic} onChange={(e) => drive.setIsPublic(e.target.checked)} />} />
        <Typography variant="caption" color="text.secondary">
          Photos download in the background. You can watch progress on the gallery page and get an email when it is done.
        </Typography>
      </>
    )}
  </Box>
);

export const CreateGalleryDialog = ({ open, onClose, onCreate, onCreateFromDrive }) => {
  const [mode, setMode] = useState('empty');
  const [form, setForm] = useState(EMPTY_GALLERY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const drive = useDriveForm(open);
  const driveReady = drive.preview.status === 'ready' && drive.preview.preview.photo_count > 0 && drive.name.trim();

  const run = async (action) => {
    setError('');
    setSaving(true);
    try {
      await action();
      setForm(EMPTY_GALLERY);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create gallery');
    } finally {
      setSaving(false);
    }
  };
  const submit = () => run(mode === 'drive'
    ? () => onCreateFromDrive(drive.url, drive.name.trim(), drive.isPublic)
    : () => onCreate(form));

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Create New Gallery</DialogTitle>
      <DialogContent>
        <Tabs value={mode} onChange={(_, v) => { setMode(v); setError(''); }} sx={{ mb: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Tab value="empty" label="Start empty" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab value="drive" icon={<DriveMark size={16} />} iconPosition="start" label="Import from Google Drive"
            sx={{ textTransform: 'none', fontWeight: 600, minHeight: 48 }} />
        </Tabs>
        {error && <Alert severity="error" sx={{ my: 1 }}>{error}</Alert>}
        {mode === 'empty' ? <EmptyGalleryForm form={form} setForm={setForm} onSubmit={submit} /> : <DriveImportForm drive={drive} />}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={saving || (mode === 'drive' ? !driveReady : !form.name)}>
          {saving ? 'Creating...' : mode === 'drive' && driveReady
            ? `Create and import ${drive.preview.preview.photo_count} photos` : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const DeleteGalleryDialog = ({ gallery, onClose, onConfirm }) => {
  const [deleting, setDeleting] = useState(false);

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirm(gallery);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={!!gallery} onClose={() => !deleting && onClose()} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <WarningAmber color="error" /> Delete gallery
      </DialogTitle>
      <DialogContent>
        {gallery && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 1.5, mb: 2, borderRadius: 2, bgcolor: 'action.hover' }}>
            <GalleryCover gallery={gallery} sx={{ width: 56, height: 56, flexShrink: 0 }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography fontWeight={600} noWrap>{gallery.name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {gallery.image_count} {gallery.image_count === 1 ? 'photo' : 'photos'}
              </Typography>
            </Box>
          </Box>
        )}
        <Typography variant="body2" color="text.secondary">
          This permanently deletes the gallery and all of its photos. This cannot be undone.
        </Typography>
        {gallery?.drive_synced && (
          <Alert severity="info" icon={<DriveMark size={18} />} sx={{ mt: 2 }}>
            This gallery was imported from your organization's Google Drive folder. Its folder will be marked
            do-not-import, so it won't come back on the next sync. You can undo that on the Drive sync page.
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={deleting}>Cancel</Button>
        <Button color="error" variant="contained" onClick={handleConfirm} disabled={deleting}>
          {deleting ? 'Deleting...' : 'Delete'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
