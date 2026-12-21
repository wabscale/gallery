import { useState, useMemo, useEffect } from 'react';
import { Alert, Button } from '@mui/material';
import { PhotoLibrary, ArrowBack } from '@mui/icons-material';
import { imagesAPI } from '../../../../services/api';
import { useIsTouch } from '../../../../hooks/useIsMobile';
import { ListShell, EmptyState } from '../../common/DataList';
import { useArrangement } from './useArrangement';
import { PRESETS } from './presets';
import ArrangeGrid from './ArrangeGrid';
import { ArrangeHeader, ArrangeBar, DiscardDialog } from './ArrangeParts';

const typing = (target) => target.closest?.('input, textarea, select, [contenteditable="true"]');

// Undo, save and clear-selection shortcuts while the arranger is on screen.
const useShortcuts = (active, { undo, save, clearSelection }) => {
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => {
      if (typing(e.target) || document.querySelector('[role="dialog"]')) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if (mod && key === 's') { e.preventDefault(); save(); }
      // While a photo is lifted, Escape cancels that drag instead.
      else if (e.key === 'Escape' && !document.querySelector('.at-tile[data-placeholder]')) clearSelection();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, undo, save, clearSelection]);
};

const useLeaveWarning = (dirty) => {
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
};

const useSave = (galleryId, order, canSave, { onSaved, onError }) => {
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      const { data } = await imagesAPI.saveOrder(galleryId, order);
      onSaved(data.image_ids);
    } catch (err) {
      onError(err.response?.data?.error || 'Failed to save the photo order');
      setSaving(false);
    }
  };
  return { saving, save };
};

const SortNotice = ({ sort }) => {
  if (sort === 'custom') return null;
  const label = PRESETS.find((p) => p.key === sort)?.label || 'another order';
  return (
    <Alert severity="info" variant="outlined" sx={{ mb: 2, py: 0.25 }}>
      This gallery is sorted by {label}. Saving switches it to your custom order.
    </Alert>
  );
};

// Drag-and-drop arranger for a gallery's photos. It starts from the order the
// gallery shows now; saving stores the order and sets the sort to 'custom'.
const ArrangeView = ({ gallery, active, onSaved, onExit, onError }) => {
  const images = useMemo(() => gallery.images || [], [gallery.images]);
  const byId = useMemo(() => new Map(images.map((img) => [img.id, img])), [images]);
  const touch = useIsTouch();
  const arrangement = useArrangement(images);
  const { order, dirty, actions } = arrangement;
  const switching = gallery.image_sort !== 'custom';
  const { saving, save } = useSave(gallery.id, order, dirty || switching, { onSaved, onError });
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useShortcuts(active, { undo: actions.undo, save, clearSelection: arrangement.clearSelection });
  useLeaveWarning(dirty);

  const cancel = () => (dirty ? setConfirmDiscard(true) : onExit());

  if (images.length === 0) {
    return (
      <ListShell>
        <EmptyState icon={<PhotoLibrary />} title="No photos to arrange" subtitle="Upload photos first, then come back to put them in order."
          action={<Button variant="outlined" startIcon={<ArrowBack />} onClick={onExit}>Back to photos</Button>} />
      </ListShell>
    );
  }

  return (
    <>
      <ArrangeHeader count={order.length} touch={touch} canUndo={arrangement.canUndo} onUndo={actions.undo}
        onPreset={actions.preset} onReverse={actions.reverse} />
      <SortNotice sort={gallery.image_sort} />
      <ArrangeGrid galleryId={gallery.id} images={byId} order={order} selected={arrangement.selected}
        selectedCount={arrangement.selectedCount} coverId={gallery.cover_image_id} reveal={arrangement.reveal}
        onToggle={arrangement.toggle} onEdge={actions.tileToEdge} onDrop={actions.drop} />
      <ArrangeBar dirty={dirty} switching={switching} saving={saving} selectedCount={arrangement.selectedCount}
        onEdge={actions.selectionToEdge} onClear={arrangement.clearSelection} onCancel={cancel} onSave={save} />
      <DiscardDialog open={confirmDiscard} onClose={() => setConfirmDiscard(false)}
        onConfirm={() => { setConfirmDiscard(false); onExit(); }} />
    </>
  );
};

export default ArrangeView;
