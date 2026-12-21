import { useMemo } from 'react';
import { Box } from '@mui/material';
import {
  DndContext, closestCenter, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import OrderRow from './OrderRow';

const lockVertical = ({ transform }) => ({ ...transform, x: 0 });

// Screen reader messages that name the gallery and its position instead of raw ids.
const announcements = (galleries) => {
  const name = (id) => galleries.find((g) => g.id === id)?.name || 'Gallery';
  const place = (id) => galleries.findIndex((g) => g.id === id) + 1;
  return {
    onDragStart: ({ active }) => `Picked up ${name(active.id)}, position ${place(active.id)} of ${galleries.length}.`,
    onDragOver: ({ active, over }) => (over ? `${name(active.id)} is over position ${place(over.id)}.` : `${name(active.id)} is no longer over a position.`),
    onDragEnd: ({ active, over }) => (over ? `${name(active.id)} dropped at position ${place(over.id)}.` : `${name(active.id)} dropped.`),
    onDragCancel: ({ active }) => `Moving ${name(active.id)} was cancelled.`,
  };
};

const featuredSlots = (featuredIds) => Object.fromEntries(featuredIds.map((id, i) => [id, i + 1]));

// featuredIds: the Featured section's order, for the "Featured #n" chips.
// renderExtra(gallery): optional controls shown before each row's move buttons.
const SortableGalleryList = ({ galleries, onChange, customized = false, featuredIds = [], renderExtra, label }) => {
  const sensors = useSensors(
    // Whole rows are draggable. A mouse drag starts after a few pixels, so the
    // row's buttons still click; on touch a short press starts it, so a swipe
    // still scrolls the page.
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const slots = useMemo(() => featuredSlots(featuredIds), [featuredIds]);
  const ids = useMemo(() => galleries.map((g) => g.id), [galleries]);
  const move = (from, to) => onChange(arrayMove(galleries, from, to));

  const onDragEnd = ({ active, over }) => {
    if (over && active.id !== over.id) move(ids.indexOf(active.id), ids.indexOf(over.id));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[lockVertical]} onDragEnd={onDragEnd}
      accessibility={{ announcements: announcements(galleries) }}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <Box component="ol" aria-label={label || 'Landing page gallery order'} sx={{ display: 'grid', gap: 1, m: 0, p: 0, listStyle: 'none' }}>
          {galleries.map((gallery, index) => (
            <Box component="li" key={gallery.id}>
              <OrderRow gallery={gallery} index={index} total={galleries.length} onMove={move}
                featuredSlot={slots[gallery.id]} unplaced={customized && gallery.landing_position === null}
                extra={renderExtra?.(gallery)} />
            </Box>
          ))}
        </Box>
      </SortableContext>
    </DndContext>
  );
};

export default SortableGalleryList;
