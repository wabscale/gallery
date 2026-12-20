import { useState, useEffect, useRef } from 'react';
import { Dialog, IconButton, Box, CircularProgress, Typography, TextField, Button, Tooltip } from '@mui/material';
import { Close, ArrowBackIosNew, ArrowForwardIos, Download, EditNote } from '@mui/icons-material';
import { useIsMobile } from '../../hooks/useIsMobile';
import { thumbUrl, fullUrl, photoAlt } from './urls';
import HeartButton from './proofing/HeartButton';

const SWIPE_THRESHOLD = 50;
// Insets keep controls clear of notches and home indicators on phones.
const inset = (side, extra = 8) => `max(${extra}px, env(safe-area-inset-${side}))`;

const useSwipe = (onNext, onPrevious) => {
  const startRef = useRef(null);
  return {
    onTouchStart: (e) => {
      if (e.touches.length === 1) startRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    onTouchEnd: (e) => {
      if (!startRef.current) return;
      const dx = e.changedTouches[0].clientX - startRef.current.x;
      const dy = e.changedTouches[0].clientY - startRef.current.y;
      startRef.current = null;
      if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0) onNext?.();
      else onPrevious?.();
    },
  };
};

const imageSrc = (gallery, image) => (gallery.thumbnail_only ? thumbUrl(gallery.id, image.id, 'large') : fullUrl(gallery.id, image.id));

// Warm the browser cache for the photos either side of the current one.
const usePreload = (gallery, images, index) => {
  useEffect(() => {
    if (index === null) return;
    [index - 1, index + 1].filter((i) => i >= 0 && i < images.length).forEach((i) => {
      const img = new window.Image();
      img.src = imageSrc(gallery, images[i]);
    });
  }, [gallery, images, index]);
};

const roundButton = { color: 'white', bgcolor: 'rgba(255,255,255,0.08)', backdropFilter: 'blur(8px)', '@media (hover: hover)': { '&:hover': { bgcolor: 'rgba(255,255,255,0.18)' } } };

const NoteEditor = ({ note, onSave, onClose }) => {
  const [value, setValue] = useState(note || '');
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', width: '100%', maxWidth: 560 }}>
      <TextField autoFocus fullWidth size="small" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Note for the photographer, e.g. crop tighter"
        onKeyDown={(e) => { if (e.key === 'Enter') { onSave(value); onClose(); } e.stopPropagation(); }}
        slotProps={{ htmlInput: { maxLength: 500 } }}
        sx={{ '& .MuiOutlinedInput-root': { color: 'white', bgcolor: 'rgba(255,255,255,0.08)', '& fieldset': { borderColor: 'rgba(255,255,255,0.25)' } } }} />
      <Button variant="contained" onClick={() => { onSave(value); onClose(); }}>Save</Button>
    </Box>
  );
};

const TopBar = ({ index, total, image, gallery, onClose, proofing }) => {
  const favorite = proofing?.enabled ? proofing.favorites[image.id] : null;
  return (
    <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2, display: 'flex', alignItems: 'center', gap: 1,
      pt: inset('top'), px: inset('left', 12), pb: 3, background: 'linear-gradient(rgba(0,0,0,0.6), transparent)' }}>
      <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.85)', fontVariantNumeric: 'tabular-nums', fontWeight: 600, minWidth: 64 }}>
        {index + 1} / {total}
      </Typography>
      <Typography variant="body2" noWrap sx={{ flex: 1, color: 'rgba(255,255,255,0.6)', display: { xs: 'none', sm: 'block' } }}>
        {image.original_filename}
      </Typography>
      <Box sx={{ flex: { xs: 1, sm: 'none' } }} />
      {proofing?.enabled && (
        <HeartButton active={Boolean(favorite)} disabled={proofing.submitted} onToggle={() => proofing.toggle(image.id)} variant="overlay" />
      )}
      {gallery.allow_download && !gallery.thumbnail_only && (
        <Tooltip title="Download photo">
          <IconButton component="a" href={fullUrl(gallery.id, image.id)} download={image.original_filename} aria-label="Download photo" sx={roundButton}>
            <Download />
          </IconButton>
        </Tooltip>
      )}
      <IconButton onClick={onClose} aria-label="Close" sx={roundButton}><Close /></IconButton>
    </Box>
  );
};

const NavButton = ({ side, onClick }) => (
  <IconButton onClick={onClick} aria-label={side === 'left' ? 'Previous photo' : 'Next photo'}
    sx={{ ...roundButton, position: 'absolute', top: '50%', transform: 'translateY(-50%)', zIndex: 2, [side]: inset(side, 16), width: 48, height: 48 }}>
    {side === 'left' ? <ArrowBackIosNew fontSize="small" /> : <ArrowForwardIos fontSize="small" />}
  </IconButton>
);

const NoteBar = ({ image, proofing }) => {
  const [editing, setEditing] = useState(false);
  const favorite = proofing?.enabled ? proofing.favorites[image.id] : null;
  useEffect(() => setEditing(false), [image.id]);
  if (!favorite) return null;
  return (
    <Box sx={{ position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 2, display: 'flex', justifyContent: 'center',
      pb: inset('bottom', 16), px: 2, pt: 4, background: 'linear-gradient(transparent, rgba(0,0,0,0.65))' }}>
      {editing ? (
        <NoteEditor note={favorite.note} onSave={(v) => proofing.saveNote(image.id, v.trim() || null)} onClose={() => setEditing(false)} />
      ) : (
        <Button startIcon={<EditNote />} onClick={() => setEditing(true)} disabled={proofing.submitted}
          sx={{ color: 'white', bgcolor: 'rgba(255,255,255,0.1)', borderRadius: 99, px: 2, maxWidth: '100%', '&.Mui-disabled': { color: 'rgba(255,255,255,0.6)' } }}>
          <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {favorite.note ? `Note: ${favorite.note}` : 'Add a note for the photographer'}
          </Box>
        </Button>
      )}
    </Box>
  );
};

const Lightbox = ({ gallery, images, index, onIndex, onClose, proofing }) => {
  const isMobile = useIsMobile();
  const [loaded, setLoaded] = useState(false);
  const image = index !== null ? images[index] : null;
  const onPrevious = index > 0 ? () => onIndex(index - 1) : null;
  const onNext = index !== null && index < images.length - 1 ? () => onIndex(index + 1) : null;
  const swipe = useSwipe(onNext, onPrevious);
  usePreload(gallery, images, index);
  useEffect(() => setLoaded(false), [image?.id]);

  const onKeyDown = (e) => {
    if (e.key === 'ArrowLeft') onPrevious?.();
    if (e.key === 'ArrowRight') onNext?.();
  };

  return (
    <Dialog open={Boolean(image)} onClose={onClose} fullScreen onKeyDown={onKeyDown}
      slotProps={{ paper: { sx: { bgcolor: '#050505', backgroundImage: 'none', borderRadius: 0 } } }}>
      {image && (
        <Box {...swipe} sx={{ position: 'relative', height: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          <TopBar index={index} total={images.length} image={image} gallery={gallery} onClose={onClose} proofing={proofing} />
          {!isMobile && onPrevious && <NavButton side="left" onClick={onPrevious} />}
          {!isMobile && onNext && <NavButton side="right" onClick={onNext} />}
          {!loaded && <CircularProgress size={28} sx={{ color: 'rgba(255,255,255,0.6)', position: 'absolute' }} />}
          <Box component="img" key={image.id} src={imageSrc(gallery, image)} alt={photoAlt(image, gallery.name)} onLoad={() => setLoaded(true)} draggable={false}
            sx={{ maxWidth: { xs: '100%', sm: 'calc(100% - 160px)' }, maxHeight: { xs: '100%', sm: 'calc(100% - 140px)' }, objectFit: 'contain', userSelect: 'none',
              opacity: loaded ? 1 : 0, transform: loaded ? 'scale(1)' : 'scale(0.985)', transition: 'opacity 0.35s ease, transform 0.35s ease' }} />
          <NoteBar image={image} proofing={proofing} />
        </Box>
      )}
    </Dialog>
  );
};

export default Lightbox;
