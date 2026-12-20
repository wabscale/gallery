import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, Box } from '@mui/material';
import { LinkOffRounded, CheckRounded } from '@mui/icons-material';

const KEPT = [
  'Every imported gallery and its photos',
  'Do-not-import marks on galleries you deleted',
  'Your gallery defaults and photographer Instagram',
];

const DisconnectDialog = ({ open, folderName, busy, onClose, onConfirm }) => (
  <Dialog open={open} onClose={() => !busy && onClose()} maxWidth="xs" fullWidth>
    <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <LinkOffRounded color="error" /> Disconnect Drive folder
    </DialogTitle>
    <DialogContent>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        "{folderName}" will no longer be checked for new folders or photos. Nothing is deleted. These stay as they are:
      </Typography>
      <Box sx={{ display: 'grid', gap: 1 }}>
        {KEPT.map((k) => (
          <Box key={k} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <CheckRounded fontSize="small" color="success" />
            <Typography variant="body2">{k}</Typography>
          </Box>
        ))}
      </Box>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose} disabled={busy}>Cancel</Button>
      <Button color="error" variant="contained" onClick={onConfirm} disabled={busy}>
        {busy ? 'Disconnecting...' : 'Disconnect'}
      </Button>
    </DialogActions>
  </Dialog>
);

export default DisconnectDialog;
