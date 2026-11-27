import { useState } from 'react';
import { Box, Typography, Button, Chip, IconButton, Tooltip, Menu, MenuItem, ListItemText } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ContentCopy, LockOpen, DeleteOutline, MailOutline, CheckCircle, HourglassTop, ExpandMore, ExpandLess } from '@mui/icons-material';
import { ListShell, InitialsAvatar } from '../../common/DataList';
import { formatRelative, formatDateTime } from '../../common/format';
import { proofThumb } from './useProofing';

const PREVIEW_COUNT = 12;

const StatusChip = ({ submitted }) => (
  <Chip
    size="small"
    icon={submitted ? <CheckCircle /> : <HourglassTop />}
    label={submitted ? 'Submitted' : 'In progress'}
    color={submitted ? 'success' : 'default'}
    variant={submitted ? 'filled' : 'outlined'}
    sx={{ fontWeight: 600, '& .MuiChip-icon': { fontSize: 16 } }}
  />
);

const FavoriteThumb = ({ galleryId, favorite }) => (
  <Tooltip title={favorite.note ? `${favorite.original_filename}: ${favorite.note}` : favorite.original_filename}>
    <Box sx={{ position: 'relative', aspectRatio: '1', borderRadius: 1, overflow: 'hidden', bgcolor: 'action.hover' }}>
      <Box component="img" src={proofThumb(galleryId, favorite.image_id)} alt={favorite.original_filename} loading="lazy"
        sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      {favorite.note && (
        <Box sx={{ position: 'absolute', right: 4, bottom: 4, width: 10, height: 10, borderRadius: '50%', bgcolor: 'secondary.main', border: '2px solid', borderColor: 'background.paper' }} />
      )}
    </Box>
  </Tooltip>
);

const CopyMenu = ({ favorites, onToast }) => {
  const [anchor, setAnchor] = useState(null);
  const names = favorites.map((f) => f.original_filename);
  const copy = async (text, label) => {
    setAnchor(null);
    await navigator.clipboard.writeText(text);
    onToast(label);
  };
  // Lightroom's library filter accepts a comma separated list of file names.
  const bare = names.map((n) => n.replace(/\.[^.]+$/, ''));
  return (
    <>
      <Button size="small" startIcon={<ContentCopy />} onClick={(e) => setAnchor(e.currentTarget)} disabled={!names.length}>
        Copy filenames
      </Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => copy(names.join('\n'), 'Filenames copied, one per line')}>
          <ListItemText primary="One per line" secondary="For spreadsheets and notes" />
        </MenuItem>
        <MenuItem onClick={() => copy(bare.join(', '), 'Copied for Lightroom')}>
          <ListItemText primary="Comma separated" secondary="Paste into Lightroom's text filter" />
        </MenuItem>
      </Menu>
    </>
  );
};

const NotesList = ({ favorites }) => {
  const withNotes = favorites.filter((f) => f.note);
  if (!withNotes.length) return null;
  return (
    <Box sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      {withNotes.map((f) => (
        <Box key={f.image_id} sx={{ display: 'flex', gap: 1, fontSize: '0.8rem' }}>
          <Typography variant="caption" fontWeight={700} sx={{ fontFamily: 'monospace', flexShrink: 0 }}>{f.original_filename}</Typography>
          <Typography variant="caption" color="text.secondary">{f.note}</Typography>
        </Box>
      ))}
    </Box>
  );
};

const CardHeader = ({ selection }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
    <InitialsAvatar name={selection.client_name} size={40} />
    <Box sx={{ flex: 1, minWidth: 160 }}>
      <Typography fontWeight={700} noWrap>{selection.client_name}</Typography>
      <Typography variant="body2" color="text.secondary" noWrap>{selection.client_email}</Typography>
    </Box>
    <Box sx={{ textAlign: 'right' }}>
      <StatusChip submitted={!!selection.submitted_at} />
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5 }}
        title={formatDateTime(selection.submitted_at || selection.updated_at)}>
        {selection.submitted_at ? `Sent ${formatRelative(selection.submitted_at)}` : `Edited ${formatRelative(selection.updated_at)}`}
      </Typography>
    </Box>
  </Box>
);

const SelectionCard = ({ galleryId, selection, onReopen, onDelete, onToast }) => {
  const [expanded, setExpanded] = useState(false);
  const favorites = selection.favorites;
  const shown = expanded ? favorites : favorites.slice(0, PREVIEW_COUNT);
  return (
    <ListShell sx={{ p: { xs: 2, sm: 2.5 }, borderColor: (t) => (selection.submitted_at ? alpha(t.palette.success.main, 0.4) : undefined) }}>
      <CardHeader selection={selection} />
      {selection.note && (
        <Box sx={{ mt: 2, p: 1.5, borderRadius: 1.5, bgcolor: 'action.hover', borderLeft: '3px solid', borderColor: 'primary.main' }}>
          <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>{selection.note}</Typography>
        </Box>
      )}
      <Typography variant="overline" color="text.secondary" component="div" sx={{ mt: 2, mb: 1 }}>
        {favorites.length} {favorites.length === 1 ? 'favorite' : 'favorites'}
      </Typography>
      {favorites.length ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))', gap: 0.75 }}>
          {shown.map((f) => <FavoriteThumb key={f.image_id} galleryId={galleryId} favorite={f} />)}
        </Box>
      ) : <Typography variant="body2" color="text.secondary">No photos picked yet.</Typography>}
      {favorites.length > PREVIEW_COUNT && (
        <Button size="small" onClick={() => setExpanded((v) => !v)} endIcon={expanded ? <ExpandLess /> : <ExpandMore />} sx={{ mt: 1 }}>
          {expanded ? 'Show fewer' : `Show all ${favorites.length}`}
        </Button>
      )}
      <NotesList favorites={favorites} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap', mt: 2, pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
        <CopyMenu favorites={favorites} onToast={onToast} />
        <Button size="small" startIcon={<MailOutline />} href={`mailto:${selection.client_email}`}>Email client</Button>
        {selection.submitted_at && <Button size="small" startIcon={<LockOpen />} onClick={() => onReopen(selection)}>Reopen</Button>}
        <Box sx={{ flex: 1 }} />
        <Tooltip title="Delete selection">
          <IconButton size="small" onClick={() => onDelete(selection)} sx={{ '@media (hover: hover)': { '&:hover': { color: 'error.main' } } }}>
            <DeleteOutline fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </ListShell>
  );
};

export default SelectionCard;
