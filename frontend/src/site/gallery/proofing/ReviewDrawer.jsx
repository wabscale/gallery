import { useState, useEffect } from 'react';
import {
  Drawer, Box, Typography, IconButton, TextField, Button, Divider, Dialog, DialogTitle, DialogContent,
  DialogActions, Alert, useMediaQuery,
} from '@mui/material';
import { Close, DeleteOutline, Send } from '@mui/icons-material';
import { photoAlt, thumbUrl } from '../urls';
import { formatDateTime } from '../../../components/admin/common/format';

// A note field that saves when focus leaves it, and only if it changed.
const BlurSaveField = ({ value, onSave, ...props }) => {
  const [local, setLocal] = useState(value || '');
  useEffect(() => setLocal(value || ''), [value]);
  return (
    <TextField {...props} value={local} onChange={(e) => setLocal(e.target.value)}
      onBlur={() => { if (local.trim() !== (value || '')) onSave(local.trim() || null); }} />
  );
};

const PickRow = ({ image, galleryId, favorite, proofing }) => (
  <Box sx={{ display: 'flex', gap: 1.5, py: 1.5, '&:not(:last-of-type)': { borderBottom: '1px solid', borderColor: 'divider' } }}>
    <Box component="img" src={thumbUrl(galleryId, image.id, 'small')} alt={photoAlt(image)} loading="lazy"
      sx={{ width: 76, height: 76, objectFit: 'cover', flexShrink: 0, borderRadius: (t) => `${Math.min(t.site.radius, 10)}px` }} />
    <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography variant="body2" fontWeight={600} noWrap sx={{ flex: 1 }}>{image.original_filename}</Typography>
        {!proofing.submitted && (
          <IconButton size="small" aria-label={`Remove ${image.original_filename}`} onClick={() => proofing.removeFavorite(image.id)}>
            <DeleteOutline fontSize="small" />
          </IconButton>
        )}
      </Box>
      {proofing.submitted ? (
        favorite.note && <Typography variant="caption" color="text.secondary">{favorite.note}</Typography>
      ) : (
        <BlurSaveField size="small" placeholder="Add a note (optional)" value={favorite.note}
          onSave={(note) => proofing.saveNote(image.id, note)} slotProps={{ htmlInput: { maxLength: 500 } }} />
      )}
    </Box>
  </Box>
);

const ConfirmSubmit = ({ open, count, onCancel, onConfirm, busy }) => (
  <Dialog open={open} onClose={busy ? undefined : onCancel} maxWidth="xs" fullWidth>
    <DialogTitle>Send your selection?</DialogTitle>
    <DialogContent>
      <Typography variant="body2" color="text.secondary">
        You are sending {count} {count === 1 ? 'photo' : 'photos'} to your photographer. After submitting, your picks are locked unless your photographer reopens them.
      </Typography>
    </DialogContent>
    <DialogActions sx={{ px: 3, pb: 2.5 }}>
      <Button onClick={onCancel} disabled={busy}>Keep editing</Button>
      <Button variant="contained" onClick={onConfirm} disabled={busy} startIcon={<Send />}>{busy ? 'Sending...' : 'Submit selection'}</Button>
    </DialogActions>
  </Dialog>
);

const DrawerFooter = ({ proofing, onSubmit }) => (
  <Box sx={{ p: 2.5, borderTop: '1px solid', borderColor: 'divider', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
    {proofing.submitted ? (
      <Alert severity="success" variant="outlined">Sent {formatDateTime(proofing.selection.submitted_at)}</Alert>
    ) : (
      <>
        <BlurSaveField multiline minRows={2} maxRows={6} label="Note to your photographer" placeholder="Anything they should know about your picks"
          value={proofing.selection?.note} onSave={proofing.saveOverallNote} slotProps={{ htmlInput: { maxLength: 5000 } }} />
        <Button variant="contained" size="large" startIcon={<Send />} onClick={onSubmit} disabled={!proofing.count}>
          Submit {proofing.count} {proofing.count === 1 ? 'photo' : 'photos'}
        </Button>
      </>
    )}
  </Box>
);

// Side sheet listing the client's picks with notes, and the submit step.
const ReviewDrawer = ({ open, onClose, proofing, images, galleryId }) => {
  const mobile = useMediaQuery((t) => t.breakpoints.down('sm'), { noSsr: true });
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const picks = images.filter((img) => proofing.favorites[img.id]);

  const submit = async () => {
    setBusy(true);
    const ok = await proofing.submit();
    setBusy(false);
    setConfirming(false);
    if (ok) onClose();
  };

  return (
    <Drawer anchor={mobile ? 'bottom' : 'right'} open={open} onClose={onClose}
      slotProps={{ paper: { sx: { width: { sm: 440 }, maxHeight: { xs: '88dvh', sm: '100%' }, display: 'flex', flexDirection: 'column', borderRadius: mobile ? '16px 16px 0 0' : 0 } } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 2.5, pb: 1.5 }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h6" component="h2">Your selection</Typography>
          <Typography variant="caption" color="text.secondary">
            {proofing.count}{proofing.limit ? ` of ${proofing.limit}` : ''} photos · {proofing.selection?.client_name}
          </Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="Close"><Close /></IconButton>
      </Box>
      <Divider />
      <Box sx={{ flex: 1, overflowY: 'auto', px: 2.5 }}>
        {picks.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>No favorites yet. Tap a heart to add one.</Typography>}
        {picks.map((image) => <PickRow key={image.id} image={image} galleryId={galleryId} favorite={proofing.favorites[image.id]} proofing={proofing} />)}
      </Box>
      <DrawerFooter proofing={proofing} onSubmit={() => setConfirming(true)} />
      <ConfirmSubmit open={confirming} count={proofing.count} busy={busy} onCancel={() => setConfirming(false)} onConfirm={submit} />
    </Drawer>
  );
};

export default ReviewDrawer;
