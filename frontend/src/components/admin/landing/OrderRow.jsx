import { Box, Typography, IconButton, Tooltip, Chip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  DragIndicator, KeyboardArrowUp, KeyboardArrowDown, VerticalAlignTop, Star, Lock, PhotoOutlined,
} from '@mui/icons-material';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GalleryCover } from '../galleries/GalleryBadges';

const RowChip = ({ icon, label, color = 'default', tooltip }) => (
  <Tooltip title={tooltip || ''}>
    <Chip size="small" icon={icon} label={label} color={color} variant="outlined"
      sx={{ height: 22, fontSize: '0.7rem', fontWeight: 600, '& .MuiChip-icon': { fontSize: 14, ml: 0.75 } }} />
  </Tooltip>
);

const PositionBadge = ({ position }) => (
  <Box aria-hidden sx={{
    width: 30, height: 30, flexShrink: 0, borderRadius: 1.5, display: 'grid', placeItems: 'center',
    fontWeight: 700, fontSize: '0.8rem', fontVariantNumeric: 'tabular-nums', color: 'primary.main',
    bgcolor: (t) => alpha(t.palette.primary.main, 0.1), border: '1px solid', borderColor: (t) => alpha(t.palette.primary.main, 0.25),
  }}>
    {position}
  </Box>
);

const MoveButtons = ({ gallery, index, total, onMove }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
    <Tooltip title="Move to top">
      <span>
        <IconButton size="small" disabled={index === 0} onClick={() => onMove(index, 0)}
          aria-label={`Move ${gallery.name} to the top`} sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>
          <VerticalAlignTop fontSize="small" />
        </IconButton>
      </span>
    </Tooltip>
    <IconButton size="small" disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Move ${gallery.name} up`}>
      <KeyboardArrowUp fontSize="small" />
    </IconButton>
    <IconButton size="small" disabled={index === total - 1} onClick={() => onMove(index, index + 1)} aria-label={`Move ${gallery.name} down`}>
      <KeyboardArrowDown fontSize="small" />
    </IconButton>
  </Box>
);

const RowDetails = ({ gallery, featuredSlot, unplaced }) => (
  <Box sx={{ flex: 1, minWidth: 0 }}>
    <Typography variant="subtitle2" fontWeight={700} noWrap>{gallery.name}</Typography>
    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75, mt: 0.5 }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mr: 0.5 }}>
        <PhotoOutlined sx={{ fontSize: 14 }} /> {gallery.image_count} {gallery.image_count === 1 ? 'photo' : 'photos'}
        {gallery.category && <> &middot; {gallery.category}</>}
      </Typography>
      {featuredSlot && <RowChip icon={<Star />} label={`Featured #${featuredSlot}`} color="secondary"
        tooltip="Also shown in the Featured section, in this same order" />}
      {gallery.is_featured && !featuredSlot && <RowChip icon={<Star />} label="Featured (overflow)"
        tooltip="The Featured section shows the first 5 featured galleries; move this one up to include it" />}
      {gallery.has_password && <RowChip icon={<Lock />} label="Password" tooltip="Listed, but visitors need the password to open it" />}
      {unplaced && <RowChip label="New" color="primary" tooltip="Added since you last saved: it sits after your ordered galleries until you save" />}
    </Box>
  </Box>
);

// A draggable landing-page gallery. Drag anywhere on the row (touch: press
// briefly first), use the keyboard (focus the handle, press space, use the
// arrow keys; dnd-kit only starts keyboard drags from the handle), or use the
// buttons on the right.
const OrderRow = ({ gallery, index, total, onMove, featuredSlot, unplaced }) => {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: gallery.id });
  return (
    <Box ref={setNodeRef} {...listeners} style={{ transform: CSS.Translate.toString(transform), transition }}
      sx={{
        cursor: isDragging ? 'grabbing' : 'grab', userSelect: 'none', WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none', '& img': { pointerEvents: 'none', WebkitUserDrag: 'none' },
        '& button': { cursor: 'pointer' },
        display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 }, p: { xs: 1, sm: 1.25 }, pr: { xs: 0.5, sm: 1 },
        borderRadius: 2, border: '1px solid', bgcolor: 'background.paper', position: 'relative',
        borderColor: (t) => (isDragging ? t.palette.primary.main : alpha(t.palette.primary.main, 0.15)),
        boxShadow: (t) => (isDragging ? `0 12px 32px ${alpha(t.palette.common.black, 0.3)}` : 'none'),
        zIndex: isDragging ? 2 : 'auto', opacity: isDragging ? 0.96 : 1,
        transitionProperty: 'border-color, box-shadow',
      }}>
      <Box ref={setActivatorNodeRef} {...attributes} aria-label={`Drag to reorder ${gallery.name}`}
        sx={{
          display: 'flex', alignItems: 'center', alignSelf: 'stretch', px: 0.25, borderRadius: 1, color: 'text.secondary',
          '@media (hover: hover)': { '&:hover': { color: 'primary.main' } },
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
        }}>
        <DragIndicator />
      </Box>
      <PositionBadge position={index + 1} />
      <GalleryCover gallery={gallery} sx={{ width: { xs: 48, sm: 64 }, height: { xs: 60, sm: 80 }, flexShrink: 0 }} />
      <RowDetails gallery={gallery} featuredSlot={featuredSlot} unplaced={unplaced} />
      <MoveButtons gallery={gallery} index={index} total={total} onMove={onMove} />
    </Box>
  );
};

export default OrderRow;
