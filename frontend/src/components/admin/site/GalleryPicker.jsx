import { Box, Typography, IconButton, Tooltip, ButtonBase } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ArrowUpward, ArrowDownward, Close, Add } from '@mui/icons-material';

const cover = (g) => `/images/thumbnails/${g.id}/${g.cover_image_id}?size=small&raw=true`;

const move = (list, index, delta) => {
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(index + delta, 0, item);
  return next;
};

const SelectedRow = ({ gallery, index, count, onMove, onRemove }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 0.75, pr: 0.5, borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}>
    <Typography variant="caption" color="text.secondary" sx={{ width: 18, textAlign: 'center', fontWeight: 700 }}>{index + 1}</Typography>
    <Box component="img" src={cover(gallery)} alt="" sx={{ width: 44, height: 32, objectFit: 'cover', borderRadius: 0.75 }} />
    <Typography variant="body2" fontWeight={600} noWrap sx={{ flex: 1 }}>{gallery.name}</Typography>
    <IconButton size="small" disabled={index === 0} onClick={() => onMove(index, -1)} aria-label="Move up"><ArrowUpward fontSize="small" /></IconButton>
    <IconButton size="small" disabled={index === count - 1} onClick={() => onMove(index, 1)} aria-label="Move down"><ArrowDownward fontSize="small" /></IconButton>
    <IconButton size="small" onClick={() => onRemove(gallery.id)} aria-label={`Remove ${gallery.name}`}><Close fontSize="small" /></IconButton>
  </Box>
);

const AvailableTile = ({ gallery, onAdd }) => (
  <Tooltip title={`Add ${gallery.name}`}>
    <ButtonBase onClick={() => onAdd(gallery.id)} sx={{ position: 'relative', aspectRatio: '4 / 3', borderRadius: 1, overflow: 'hidden', display: 'block', width: '100%' }}>
      <Box component="img" src={cover(gallery)} alt={gallery.name} sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', p: 0.75, color: '#fff',
        background: 'linear-gradient(transparent 40%, rgba(0,0,0,0.7))', fontSize: '0.7rem', fontWeight: 600, textAlign: 'left' }}>
        <Box sx={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{gallery.name}</Box>
        <Add sx={{ fontSize: 16, bgcolor: (t) => alpha(t.palette.primary.main, 0.9), borderRadius: '50%' }} />
      </Box>
    </ButtonBase>
  </Tooltip>
);

// Hand-picked, ordered banner slides. Only public galleries with a cover
// can appear on the landing page, so only those are offered.
const GalleryPicker = ({ galleries, value, onChange }) => {
  const eligible = galleries.filter((g) => g.is_public && g.cover_image_id);
  const byId = new Map(eligible.map((g) => [g.id, g]));
  const selected = value.map((id) => byId.get(id)).filter(Boolean);
  const available = eligible.filter((g) => !value.includes(g.id));

  if (!eligible.length) {
    return <Typography variant="body2" color="text.secondary">Set a cover photo on a public gallery to use it in the banner.</Typography>;
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {selected.length ? selected.map((g, i) => (
        <SelectedRow key={g.id} gallery={g} index={i} count={selected.length}
          onMove={(index, delta) => onChange(move(selected.map((s) => s.id), index, delta))}
          onRemove={(id) => onChange(value.filter((v) => v !== id))} />
      )) : <Typography variant="body2" color="text.secondary">No slides chosen yet. Add galleries below.</Typography>}
      {available.length > 0 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 1 }}>
          {available.map((g) => <AvailableTile key={g.id} gallery={g} onAdd={(id) => onChange([...value, id])} />)}
        </Box>
      )}
    </Box>
  );
};

export default GalleryPicker;
