import { Box, TextField, MenuItem, Button, Typography } from '@mui/material';
import { DragIndicator } from '@mui/icons-material';
import { FieldLabel } from '../fields';

// The gallery's sort select. Picking "Custom" opens the arranger, seeded with
// the current order; the sort switches to custom when that arrangement is saved.
const SortField = ({ gallery, options, onChange, onArrange }) => {
  const value = gallery.image_sort || 'name_asc';
  const hasPhotos = (gallery.images || []).length > 0;
  const pick = (next) => {
    if (next === 'custom' && value !== 'custom' && hasPhotos && onArrange) onArrange();
    else onChange('image_sort', next);
  };
  return (
    <>
      <FieldLabel>Sort order</FieldLabel>
      <TextField select fullWidth size="small" value={value} onChange={(e) => pick(e.target.value)}
        slotProps={{ htmlInput: { 'aria-label': 'Sort order' } }}>
        {options.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
      </TextField>
      {hasPhotos && onArrange && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1, flexWrap: 'wrap' }}>
          <Button size="small" startIcon={<DragIndicator />} onClick={onArrange} sx={{ ml: -0.75 }}>
            {value === 'custom' ? 'Edit arrangement' : 'Arrange by hand'}
          </Button>
          {value !== 'custom' && (
            <Typography variant="caption" color="text.secondary">Saving switches the sort to Custom</Typography>
          )}
        </Box>
      )}
    </>
  );
};

export default SortField;
