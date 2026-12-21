import { useState } from 'react';
import { Box, IconButton, Tooltip, Menu, MenuItem, ListItemIcon, ListItemText, Divider, CircularProgress } from '@mui/material';
import { OpenInNew, ContentCopy, DeleteOutline, Edit, MoreVert, AddLink, Link as LinkIcon } from '@mui/icons-material';
import { galleryPublicUrl } from './links';

const stop = (handler) => (e) => {
  e.stopPropagation();
  handler?.();
};

export const shareLabel = (gallery) => (gallery.share_url ? 'Copy client link' : 'Create client link and copy it');

export const ShareButton = ({ gallery, sharing, onShare, size = 'small', sx }) => (
  <Tooltip title={shareLabel(gallery)}>
    <span>
      <IconButton size={size} aria-label={shareLabel(gallery)} disabled={sharing} onClick={stop(() => onShare(gallery))} sx={sx}>
        {sharing ? <CircularProgress size={16} /> : gallery.share_url ? <LinkIcon fontSize="small" /> : <AddLink fontSize="small" />}
      </IconButton>
    </span>
  </Tooltip>
);

const InlineActions = ({ gallery, sharing, onCopy, onShare, onDelete }) => (
  <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5 }}>
    <Tooltip title="Open public page">
      <IconButton
        size="small"
        component="a"
        href={galleryPublicUrl(gallery)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
      >
        <OpenInNew fontSize="small" />
      </IconButton>
    </Tooltip>
    <ShareButton gallery={gallery} sharing={sharing} onShare={onShare} />
    <Tooltip title="Copy public link">
      <IconButton size="small" aria-label="Copy public link" onClick={stop(() => onCopy(gallery))}>
        <ContentCopy fontSize="small" />
      </IconButton>
    </Tooltip>
    <Tooltip title="Delete">
      <IconButton
        size="small"
        onClick={stop(() => onDelete(gallery))}
        sx={{ '@media (hover: hover)': { '&:hover': { color: 'error.main' } } }}
      >
        <DeleteOutline fontSize="small" />
      </IconButton>
    </Tooltip>
  </Box>
);

const MenuActions = ({ gallery, onEdit, onCopy, onDelete }) => {
  const [anchor, setAnchor] = useState(null);
  const run = (handler) => stop(() => {
    setAnchor(null);
    handler(gallery);
  });

  return (
    <>
      <IconButton
        size="small"
        aria-label="Gallery actions"
        onClick={(e) => {
          e.stopPropagation();
          setAnchor(e.currentTarget);
        }}
      >
        <MoreVert fontSize="small" />
      </IconButton>
      {/* The menu is portaled but React still bubbles its clicks (including the
          backdrop) up to the row, so stop them here to avoid opening the editor. */}
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)} onClick={(e) => e.stopPropagation()}>
        <MenuItem onClick={run(onEdit)}>
          <ListItemIcon><Edit fontSize="small" /></ListItemIcon>
          <ListItemText>Edit</ListItemText>
        </MenuItem>
        <MenuItem component="a" href={galleryPublicUrl(gallery)} target="_blank" rel="noopener noreferrer"
          onClick={() => setAnchor(null)}>
          <ListItemIcon><OpenInNew fontSize="small" /></ListItemIcon>
          <ListItemText>Open public page</ListItemText>
        </MenuItem>
        <MenuItem onClick={run(onCopy)}>
          <ListItemIcon><ContentCopy fontSize="small" /></ListItemIcon>
          <ListItemText>Copy public link</ListItemText>
        </MenuItem>
        <Divider />
        <MenuItem onClick={run(onDelete)} sx={{ color: 'error.main' }}>
          <ListItemIcon><DeleteOutline fontSize="small" color="error" /></ListItemIcon>
          <ListItemText>Delete</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
};

// Phones keep the client link button out of the menu: sending it is the
// most common thing to do from a phone.
const GalleryActions = ({ compact, ...props }) => (
  compact ? (
    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.25 }}>
      <ShareButton gallery={props.gallery} sharing={props.sharing} onShare={props.onShare} />
      <MenuActions {...props} />
    </Box>
  ) : <InlineActions {...props} />
);

export default GalleryActions;
