import { useState } from 'react';
import { Link as RouterLink } from 'react-router';
import { Box, Typography, IconButton, Menu, MenuItem, ListItemIcon, Link, Chip, Tooltip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { MoreVert, PhotoLibraryRounded, FolderRounded, OpenInNew, SyncDisabledRounded, LockRounded, PublicRounded, ScheduleRounded } from '@mui/icons-material';
import { formatRelative, formatDateTime } from '../../common/format';
import { coverSrc, plural } from './syncFormat';

export const ROW_TEMPLATE = { xs: '56px 1fr auto', md: '64px minmax(0, 2fr) 110px 140px 96px 40px' };

const Cover = ({ gallery }) => {
  const src = coverSrc(gallery);
  return (
    <Box sx={{
      width: { xs: 56, md: 64 }, aspectRatio: '1', borderRadius: 2, overflow: 'hidden', display: 'flex', alignItems: 'center',
      justifyContent: 'center', color: 'text.disabled', bgcolor: (t) => alpha(t.palette.primary.main, 0.06),
      border: '1px solid', borderColor: (t) => alpha(t.palette.primary.main, 0.15),
    }}>
      {src ? <Box component="img" src={src} alt={gallery.name} loading="lazy" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : <PhotoLibraryRounded />}
    </Box>
  );
};

const VisibilityChip = ({ gallery }) => (gallery ? (
  <Chip size="small" variant="outlined" icon={gallery.is_public ? <PublicRounded /> : <LockRounded />}
    label={gallery.is_public ? 'Public' : 'Private'} color={gallery.is_public ? 'primary' : 'default'}
    sx={{ height: 24, fontWeight: 600, fontSize: '0.72rem', justifySelf: 'start' }} />
) : (
  <Chip size="small" icon={<ScheduleRounded />} label="Next sync" sx={{ height: 24, fontSize: '0.72rem', justifySelf: 'start' }} />
));

const RowMenu = ({ folder, canManage, busy, onIgnore }) => {
  const [anchor, setAnchor] = useState(null);
  return (
    <>
      <IconButton size="small" aria-label={`Actions for ${folder.name}`} onClick={(e) => setAnchor(e.currentTarget)}><MoreVert fontSize="small" /></IconButton>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem component="a" href={folder.folder_url} target="_blank" rel="noopener" onClick={() => setAnchor(null)}>
          <ListItemIcon><OpenInNew fontSize="small" /></ListItemIcon>Open folder in Drive
        </MenuItem>
        {canManage && (
          <MenuItem disabled={busy} onClick={() => { setAnchor(null); onIgnore(folder.id); }}>
            <ListItemIcon><SyncDisabledRounded fontSize="small" /></ListItemIcon>Stop syncing (keep gallery)
          </MenuItem>
        )}
      </Menu>
    </>
  );
};

const Title = ({ folder }) => (
  <Box sx={{ minWidth: 0 }}>
    {folder.gallery ? (
      <Link component={RouterLink} to={`/admin/galleries/${folder.gallery.id}`} underline="hover" color="text.primary"
        sx={{ fontWeight: 700, display: 'block' }} noWrap>{folder.gallery.name}</Link>
    ) : <Typography fontWeight={700} noWrap>{folder.name}</Typography>}
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary', minWidth: 0 }}>
      <FolderRounded sx={{ fontSize: 14, color: 'warning.main' }} />
      <Typography variant="caption" noWrap>{folder.name}</Typography>
      <Typography variant="caption" sx={{ display: { md: 'none' }, whiteSpace: 'nowrap' }}>
        {' '}&middot; {plural(folder.gallery?.image_count ?? folder.photo_count, 'photo')}
      </Typography>
    </Box>
    {folder.last_error && <Typography variant="caption" color="warning.main" noWrap component="div">{folder.last_error}</Typography>}
  </Box>
);

// One synced Drive subfolder and the gallery it fills.
const FolderRow = ({ folder, canManage, busy, onIgnore }) => (
  <Box sx={{
    display: 'grid', gridTemplateColumns: ROW_TEMPLATE, alignItems: 'center', columnGap: 2, px: { xs: 2, sm: 2.5 }, py: 1.5,
    transition: 'background-color .2s', '& + &': { borderTop: '1px solid', borderColor: 'divider' },
    '@media (hover: hover)': { '&:hover': { bgcolor: (t) => alpha(t.palette.primary.main, 0.03) } },
  }}>
    <Cover gallery={folder.gallery || { name: folder.name }} />
    <Title folder={folder} />
    <Typography variant="body2" sx={{ display: { xs: 'none', md: 'block' }, fontVariantNumeric: 'tabular-nums' }}>
      {(folder.gallery?.image_count ?? folder.photo_count).toLocaleString()}
    </Typography>
    <Tooltip title={folder.last_synced_at ? formatDateTime(folder.last_synced_at) : ''}>
      <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', md: 'block' } }}>
        {folder.last_synced_at ? formatRelative(folder.last_synced_at) : 'Not yet'}
      </Typography>
    </Tooltip>
    <Box sx={{ display: { xs: 'none', md: 'grid' } }}><VisibilityChip gallery={folder.gallery} /></Box>
    <RowMenu folder={folder} canManage={canManage} busy={busy} onIgnore={onIgnore} />
  </Box>
);

export default FolderRow;
