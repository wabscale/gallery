import { useState } from 'react';
import { Link as RouterLink } from 'react-router';
import { Box, Typography, Chip, Button, CircularProgress, Tooltip, IconButton } from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  CheckCircle, CheckCircleOutline, ErrorOutline, WarningAmber, ScheduleOutlined, FolderOffOutlined,
  RemoveCircleOutline, ArrowForward, OpenInNew, ExpandMore, InfoOutlined,
} from '@mui/icons-material';
import { laneCounts, laneFraction, sortFolders } from './pipelineModel';

const VISIBLE = 8;
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const STATE = {
  importing: { color: 'primary' },
  scanning: { color: 'primary' },
  queued: { color: 'info', icon: <ScheduleOutlined /> },
  done: { color: 'success', icon: <CheckCircle /> },
  partial: { color: 'warning', icon: <WarningAmber /> },
  failed: { color: 'error', icon: <ErrorOutline /> },
  removed: { color: 'secondary', icon: <RemoveCircleOutline /> },
  up_to_date: { color: 'success', icon: <CheckCircleOutline />, muted: true },
  empty: { color: 'secondary', icon: <FolderOffOutlined />, muted: true },
};
const spec = (state) => STATE[state] || STATE.queued;

const LaneIcon = ({ folder }) => {
  const { color, icon, muted } = spec(folder.state);
  if (folder.state === 'importing' || folder.state === 'scanning') {
    const determinate = folder.state === 'importing' && folder.total;
    return <CircularProgress size={20} thickness={5} variant={determinate ? 'determinate' : 'indeterminate'}
      value={determinate ? Math.max(6, laneFraction(folder) * 100) : undefined} />;
  }
  return <Box sx={{ display: 'flex', color: muted ? 'text.disabled' : `${color}.main`, '& svg': { fontSize: 20 } }}>{icon}</Box>;
};

const LaneBar = ({ folder }) => {
  const { color, muted } = spec(folder.state);
  return (
    <Box sx={{ height: 4, borderRadius: 2, bgcolor: 'action.hover', overflow: 'hidden', mt: 0.75 }}>
      <Box sx={(t) => ({
        height: '100%', borderRadius: 2, width: `${laneFraction(folder) * 100}%`,
        bgcolor: muted ? t.palette.text.disabled : t.palette[color].main,
        boxShadow: folder.state === 'importing' ? `0 0 8px ${alpha(t.palette.primary.main, 0.6)}` : 'none',
        transition: 'width 0.5s ease', [REDUCED]: { transition: 'none' },
      })} />
    </Box>
  );
};

const GalleryLink = ({ folder }) => (folder.gallery_id ? (
  <Tooltip title="Open gallery">
    <IconButton size="small" component={RouterLink} to={`/admin/galleries/${folder.gallery_id}?tab=photos`}
      aria-label={`Open gallery ${folder.name}`} sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main' } }}>
      <OpenInNew fontSize="small" />
    </IconButton>
  </Tooltip>
) : null);

const LaneTitle = ({ folder }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
    <Typography variant="body2" fontWeight={600} noWrap sx={{ minWidth: 0 }}>{folder.name}</Typography>
    {folder.gallery_id && <ArrowForward sx={{ fontSize: 14, color: 'text.disabled', display: { xs: 'none', sm: 'block' } }} />}
    {folder.gallery_id && (
      <Typography variant="body2" color="text.secondary" noWrap sx={{ display: { xs: 'none', sm: 'block' }, minWidth: 0 }}>
        Gallery
      </Typography>
    )}
    {folder.new && folder.gallery_id && (
      <Chip label="New" size="small" color="primary" variant="outlined" sx={{ height: 18, fontSize: '0.65rem', fontWeight: 700, flexShrink: 0 }} />
    )}
  </Box>
);

const Lane = ({ folder }) => (
  <Box sx={(t) => ({
    display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr) auto auto', alignItems: 'center', columnGap: 1.5,
    px: 1.5, py: 1.1, borderRadius: 1.5, transition: 'background-color 0.2s',
    bgcolor: folder.state === 'importing' ? alpha(t.palette.primary.main, 0.06) : 'transparent',
    animation: 'laneIn 0.45s cubic-bezier(.2,.8,.2,1) both',
    '@keyframes laneIn': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
    [REDUCED]: { animation: 'none' },
  })}>
    <LaneIcon folder={folder} />
    <Box sx={{ minWidth: 0 }}>
      <LaneTitle folder={folder} />
      {folder.total > 0 && <LaneBar folder={folder} />}
      {folder.error && ['failed', 'partial', 'removed'].includes(folder.state) && (
        <Typography variant="caption" color={folder.state === 'removed' ? 'text.secondary' : 'error.main'} noWrap component="div" sx={{ mt: 0.5 }}>
          {folder.error}
        </Typography>
      )}
    </Box>
    <Typography variant="caption" color="text.secondary" noWrap sx={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>
      {laneCounts(folder)}
    </Typography>
    <Box sx={{ width: 34, display: 'flex', justifyContent: 'center' }}><GalleryLink folder={folder} /></Box>
  </Box>
);

const LooseFilesNote = ({ count }) => (
  <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', px: 1.5, pt: 1.5, mt: 1, borderTop: '1px dashed', borderColor: 'divider' }}>
    <InfoOutlined sx={{ fontSize: 18, color: 'text.secondary', mt: '1px' }} />
    <Typography variant="caption" color="text.secondary">
      {count.toLocaleString()} {count === 1 ? 'photo sits' : 'photos sit'} directly in the watched folder and {count === 1 ? 'is' : 'are'} not
      imported. Put {count === 1 ? 'it' : 'them'} in a subfolder to create a gallery.
    </Typography>
  </Box>
);

// One row per Drive subfolder: what is happening to it and where its photos go.
const FolderLanes = ({ folders, looseFiles }) => {
  const [expanded, setExpanded] = useState(false);
  const sorted = sortFolders(folders);
  const shown = expanded ? sorted : sorted.slice(0, VISIBLE);
  if (!sorted.length && !looseFiles) return null;
  return (
    <Box>
      <Box role="list" aria-label="Folders" sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
        {shown.map((folder) => <Box role="listitem" key={folder.id}><Lane folder={folder} /></Box>)}
      </Box>
      {sorted.length > VISIBLE && (
        <Button size="small" onClick={() => setExpanded((v) => !v)} endIcon={<ExpandMore sx={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />}
          sx={{ mt: 0.75, ml: 1, color: 'text.secondary' }}>
          {expanded ? 'Show fewer' : `Show all ${sorted.length} folders`}
        </Button>
      )}
      {looseFiles > 0 && <LooseFilesNote count={looseFiles} />}
    </Box>
  );
};

export default FolderLanes;
