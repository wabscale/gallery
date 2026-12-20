import { Box, Typography, Button, Tooltip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { BlockRounded, FolderRounded, ReplayRounded } from '@mui/icons-material';
import { formatRelative, formatDateTime } from '../../common/format';
import { SectionCard } from './shared';

const IgnoredRow = ({ folder, canManage, busy, onAllow }) => (
  <Box sx={{
    display: 'flex', alignItems: 'center', gap: 1.5, py: 1.25, '& + &': { borderTop: '1px solid', borderColor: 'divider' },
  }}>
    <Box sx={{ display: 'flex', p: 0.75, borderRadius: 1.5, color: 'text.disabled', bgcolor: (t) => alpha(t.palette.text.primary, 0.05) }}>
      <FolderRounded fontSize="small" />
    </Box>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="body2" fontWeight={600} noWrap>{folder.name}</Typography>
      <Tooltip title={folder.ignored_at ? formatDateTime(folder.ignored_at) : ''}>
        <Typography variant="caption" color="text.secondary">
          {folder.ignored_at ? `Not imported since ${formatRelative(folder.ignored_at)}` : 'Not imported'}
        </Typography>
      </Tooltip>
    </Box>
    {canManage && (
      <Button size="small" startIcon={<ReplayRounded />} disabled={busy} onClick={() => onAllow(folder.id)} sx={{ flexShrink: 0 }}>
        {busy ? 'Importing...' : 'Import again'}
      </Button>
    )}
  </Box>
);

// Folders whose galleries were deleted (or unsynced): never imported again unless allowed.
const IgnoredFolders = ({ folders, canManage, busy, onAllow }) => {
  const ignored = folders.filter((f) => f.status === 'ignored');
  return (
    <SectionCard icon={<BlockRounded />} title="Do not import"
      subtitle={ignored.length ? 'Deleted galleries stay deleted. Import one again to recreate it.' : 'Folders of deleted galleries are listed here'}>
      {ignored.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          When you delete a synced gallery, its Drive folder is remembered here and skipped from then on.
        </Typography>
      ) : ignored.map((f) => (
        <IgnoredRow key={f.id} folder={f} canManage={canManage} busy={busy === `allow-${f.id}`} onAllow={onAllow} />
      ))}
    </SectionCard>
  );
};

export default IgnoredFolders;
