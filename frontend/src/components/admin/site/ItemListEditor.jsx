import { useRef } from 'react';
import { Box, Button, IconButton, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Add, ArrowUpward, ArrowDownward, DeleteOutline } from '@mui/icons-material';
import { DebouncedTextField } from '../details/fields';

const move = (items, from, to) => {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

const ItemControls = ({ index, count, onMove, onRemove, noun }) => (
  <Box sx={{ display: 'flex', flexDirection: { xs: 'row', sm: 'column' }, gap: 0.25 }}>
    <Tooltip title="Move up"><span><IconButton size="small" disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Move ${noun} up`}><ArrowUpward fontSize="small" /></IconButton></span></Tooltip>
    <Tooltip title="Move down"><span><IconButton size="small" disabled={index === count - 1} onClick={() => onMove(index, index + 1)} aria-label={`Move ${noun} down`}><ArrowDownward fontSize="small" /></IconButton></span></Tooltip>
    <Tooltip title="Remove"><IconButton size="small" onClick={() => onRemove(index)} aria-label={`Remove ${noun}`}
      sx={{ '@media (hover: hover)': { '&:hover': { color: 'error.main' } } }}><DeleteOutline fontSize="small" /></IconButton></Tooltip>
  </Box>
);

const ItemRow = ({ item, index, count, fields, noun, onField, onMove, onRemove }) => (
  <Box sx={{
    display: 'flex', flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1.5, p: 2, borderRadius: 2,
    border: '1px solid', borderColor: 'divider', bgcolor: (t) => alpha(t.palette.primary.main, 0.02),
  }}>
    <Box sx={{ flex: 1, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5 }}>
      {fields.map((f) => (
        <DebouncedTextField key={f.key} size="small" label={f.label} placeholder={f.placeholder} value={item[f.key] || ''}
          multiline={f.multiline} minRows={f.multiline ? 2 : undefined} maxRows={f.multiline ? 8 : undefined}
          onChange={(v) => onField(index, f.key, v)} sx={{ gridColumn: f.wide ? '1 / -1' : 'auto' }} />
      ))}
    </Box>
    <ItemControls index={index} count={count} onMove={onMove} onRemove={onRemove} noun={noun} />
  </Box>
);

// Ordered list of small records (services, testimonials). Every change
// hands the whole list to onChange because the API replaces lists wholesale.
const ItemListEditor = ({ items, onChange, fields, noun, max, emptyText }) => {
  // Debounced fields call back after later renders; always edit the newest list.
  const latest = useRef(items);
  latest.current = items;
  const setField = (index, key, value) => {
    const next = latest.current.map((item, i) => (i === index ? { ...item, [key]: value } : item));
    latest.current = next;
    onChange(next);
  };
  const add = () => onChange([...items, Object.fromEntries(fields.map((f) => [f.key, '']))]);
  const remove = (index) => onChange(items.filter((_, i) => i !== index));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {items.length === 0 && <Typography variant="body2" color="text.secondary">{emptyText}</Typography>}
      {items.map((item, i) => (
        // Index keys: items have no ids and reorder replaces the whole list.
        <ItemRow key={i} item={item} index={i} count={items.length} fields={fields} noun={noun}
          onField={setField} onMove={(from, to) => onChange(move(items, from, to))} onRemove={remove} />
      ))}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Button startIcon={<Add />} variant="outlined" onClick={add} disabled={items.length >= max}>Add {noun}</Button>
        <Typography variant="caption" color="text.secondary">{items.length} of {max}</Typography>
      </Box>
    </Box>
  );
};

export default ItemListEditor;
