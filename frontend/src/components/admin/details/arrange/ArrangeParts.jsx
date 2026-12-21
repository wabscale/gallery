import { useState } from 'react';
import {
  Box, Typography, Button, IconButton, Tooltip, Menu, MenuItem, ListItemIcon, ListItemText, Divider, Paper,
  Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, ListSubheader,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  Undo, Sort, ExpandMore, SwapVert, Save, FirstPage, LastPage, Close, Check, DragIndicator, History,
} from '@mui/icons-material';
import { IconTile } from '../fields';
import { PRESETS } from './presets';

const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? 'Cmd' : 'Ctrl';

const StartFromMenu = ({ onPreset, onReverse }) => {
  const [anchor, setAnchor] = useState(null);
  const pick = (run) => () => { setAnchor(null); run(); };
  return (
    <>
      <Button variant="outlined" startIcon={<Sort />} endIcon={<ExpandMore />} onClick={(e) => setAnchor(e.currentTarget)}
        aria-haspopup="menu" sx={{ height: 40, whiteSpace: 'nowrap' }}>
        Start from
      </Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { minWidth: 260 } } }}>
        <ListSubheader sx={{ lineHeight: '36px', bgcolor: 'transparent' }}>Rearrange everything by</ListSubheader>
        {PRESETS.map((p) => (
          <MenuItem key={p.key} onClick={pick(() => onPreset(p.key))}>
            <ListItemIcon>{p.key === 'saved' ? <History fontSize="small" /> : <Sort fontSize="small" />}</ListItemIcon>
            <ListItemText primary={p.label} secondary={p.hint} />
          </MenuItem>
        ))}
        <Divider />
        <MenuItem onClick={pick(onReverse)}>
          <ListItemIcon><SwapVert fontSize="small" /></ListItemIcon>
          <ListItemText primary="Reverse current order" />
        </MenuItem>
      </Menu>
    </>
  );
};

const hint = (touch) => (touch
  ? 'Press and hold a photo, then drag it into place. Tap photos to select several and move them together.'
  : 'Drag photos into place. Click to select several (Shift-click for a range), then drag or move them together.');

export const ArrangeHeader = ({ count, touch, canUndo, onUndo, onPreset, onReverse }) => (
  <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, gap: { xs: 1.5, sm: 2 }, flexWrap: 'wrap', mb: 2 }}>
    <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flex: '1 1 320px', minWidth: 0 }}>
      <IconTile icon={<DragIndicator />} size={40} />
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h6" sx={{ lineHeight: 1.3 }}>
          Arrange photos
          <Box component="span" sx={{ ml: 1, color: 'text.secondary', fontWeight: 500, fontSize: '0.85rem' }}>{count}</Box>
        </Typography>
        <Typography variant="body2" color="text.secondary">{hint(touch)}</Typography>
      </Box>
    </Box>
    <Box sx={{ display: 'flex', gap: 1, ml: { sm: 'auto' } }}>
      <StartFromMenu onPreset={onPreset} onReverse={onReverse} />
      <Tooltip title={`Undo (${MOD}+Z)`}>
        <span>
          <IconButton onClick={onUndo} disabled={!canUndo} aria-label="Undo"
            sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, width: 40, height: 40 }}>
            <Undo fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
    </Box>
  </Box>
);

const SelectionTools = ({ count, onEdge, onClear }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flex: { xs: '1 1 100%', sm: '0 1 auto' } }}>
    <Box aria-live="polite" sx={{
      display: 'inline-flex', alignItems: 'center', gap: 0.5, pl: 1, pr: 0.25, height: 32, borderRadius: 4, mr: 0.5,
      fontWeight: 700, fontSize: '0.82rem', whiteSpace: 'nowrap', color: 'primary.main',
      bgcolor: (t) => alpha(t.palette.primary.main, 0.12), border: '1px solid', borderColor: (t) => alpha(t.palette.primary.main, 0.35),
    }}>
      <Check sx={{ fontSize: 16 }} />
      {count} selected
      <IconButton size="small" onClick={onClear} aria-label="Clear selection" sx={{ color: 'inherit', p: 0.25, ml: 0.25 }}>
        <Close sx={{ fontSize: 16 }} />
      </IconButton>
    </Box>
    <Button size="small" startIcon={<FirstPage />} onClick={() => onEdge('start')} sx={{ whiteSpace: 'nowrap' }}>To start</Button>
    <Button size="small" startIcon={<LastPage />} onClick={() => onEdge('end')} sx={{ whiteSpace: 'nowrap' }}>To end</Button>
  </Box>
);

const Status = ({ dirty, switching }) => {
  let text = 'No changes yet';
  if (dirty) text = 'Unsaved arrangement';
  else if (switching) text = 'Save to use this order';
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      <Box sx={{
        width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
        bgcolor: dirty ? 'warning.main' : 'text.disabled',
        boxShadow: (t) => (dirty ? `0 0 8px ${t.palette.warning.main}` : 'none'),
      }} />
      <Typography variant="body2" fontWeight={600} noWrap>{text}</Typography>
    </Box>
  );
};

// Sticky bar: selection tools while photos are selected, then Cancel / Save.
export const ArrangeBar = ({ dirty, switching, saving, selectedCount, onEdge, onClear, onCancel, onSave }) => {
  const canSave = dirty || switching;
  return (
    <Paper elevation={8} role="region" aria-label="Arrange actions" sx={{
      position: 'sticky', bottom: { xs: 12, sm: 24 }, zIndex: 5, mt: 2, px: { xs: 1.5, sm: 2 }, py: 1.25, borderRadius: 3,
      display: 'flex', alignItems: 'center', gap: 1, rowGap: 1, flexWrap: 'wrap',
      border: '1px solid', borderColor: (t) => alpha(t.palette.primary.main, 0.4),
      bgcolor: (t) => alpha(t.palette.background.paper, 0.88), backdropFilter: 'blur(12px)',
    }}>
      {selectedCount > 0
        ? <SelectionTools count={selectedCount} onEdge={onEdge} onClear={onClear} />
        : <Status dirty={dirty} switching={switching} />}
      <Box sx={{ display: 'flex', gap: 1, ml: 'auto' }}>
        {canSave && <Button color="inherit" onClick={onCancel} disabled={saving}>Cancel</Button>}
        {canSave ? (
          <Button variant="contained" startIcon={<Save />} onClick={onSave} loading={saving}>Save order</Button>
        ) : (
          <Button variant="contained" onClick={onCancel}>Done</Button>
        )}
      </Box>
    </Paper>
  );
};

export const DiscardDialog = ({ open, onClose, onConfirm }) => (
  <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
    <DialogTitle>Discard this arrangement?</DialogTitle>
    <DialogContent>
      <DialogContentText>Your changes to the photo order have not been saved.</DialogContentText>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose} color="inherit">Keep arranging</Button>
      <Button onClick={onConfirm} variant="contained" color="warning">Discard</Button>
    </DialogActions>
  </Dialog>
);
