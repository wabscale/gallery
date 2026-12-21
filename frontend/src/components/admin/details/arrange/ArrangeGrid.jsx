import { useState, useMemo, useRef, useEffect, useCallback, useLayoutEffect, memo } from 'react';
import {
  DndContext, DragOverlay, closestCenter, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors,
  defaultDropAnimationSideEffects,
} from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import SortableTile, { OverlayTile } from './ArrangeTile';
import { ArrangeRoot } from './arrangeStyles';

const dropAnimation = {
  duration: 220,
  easing: 'cubic-bezier(0.2, 0, 0, 1)',
  sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0.4' } } }),
};

const screenReaderInstructions = {
  draggable: 'To pick up a photo, press space or enter. Use the arrow keys to move it, then press space or enter '
    + 'to drop it, or escape to cancel. Press Home or End to move the photo to the start or end, and X to select it.',
};

// Screen reader messages that name the photo and its position instead of raw ids.
const useAnnouncements = (stateRef) => useMemo(() => {
  const name = (id) => stateRef.current.images.get(id)?.original_filename || 'Photo';
  const place = (id) => stateRef.current.order.indexOf(id) + 1;
  const what = (id) => {
    const { selected, order } = stateRef.current;
    const n = selected.has(id) ? order.filter((i) => selected.has(i)).length : 1;
    return n > 1 ? `${name(id)} and ${n - 1} other selected ${n === 2 ? 'photo' : 'photos'}` : name(id);
  };
  const total = () => stateRef.current.order.length;
  return {
    onDragStart: ({ active }) => `Picked up ${what(active.id)}, position ${place(active.id)} of ${total()}.`,
    onDragOver: ({ active, over }) => (over ? `${name(active.id)} is over position ${place(over.id)}.` : `${name(active.id)} is no longer over a position.`),
    onDragEnd: ({ active, over }) => (over ? `${what(active.id)} dropped at position ${place(over.id)}.` : `${name(active.id)} dropped.`),
    onDragCancel: ({ active }) => `Moving ${name(active.id)} was cancelled.`,
  };
}, [stateRef]);

const useGridSensors = () => useSensors(
  // A mouse drag starts after a few pixels so a click still selects; on touch
  // a press-and-hold starts it so a swipe still scrolls the page.
  useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
  useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
);

// Scrolls a photo that just jumped into view, keeping keyboard focus on it.
const useReveal = (rootRef, reveal) => {
  useEffect(() => {
    const tile = reveal && rootRef.current?.querySelector(`[data-id="${reveal.id}"]`);
    if (!tile) return;
    tile.scrollIntoView({ block: 'center', behavior: reveal.focus ? 'auto' : 'smooth' });
    if (reveal.focus) tile.querySelector('.at-grab')?.focus({ preventScroll: true });
  }, [rootRef, reveal]);
};

const useDragState = (onDrop) => {
  const [activeId, setActiveId] = useState(null);
  const [overId, setOverId] = useState(null);
  const endedAt = useRef(0);
  const finish = () => {
    setActiveId(null);
    setOverId(null);
    endedAt.current = Date.now();
  };
  const handlers = {
    onDragStart: ({ active }) => { setActiveId(active.id); setOverId(active.id); },
    onDragOver: ({ over }) => setOverId(over ? over.id : null),
    onDragEnd: ({ active, over }) => {
      finish();
      if (over && active.id !== over.id) onDrop(active.id, over.id);
    },
    onDragCancel: finish,
  };
  return { activeId, overId, endedAt, handlers };
};

const ArrangeGrid = memo(({ galleryId, images, order, selected, selectedCount, coverId, reveal, onToggle, onEdge, onDrop }) => {
  const sensors = useGridSensors();
  const rootRef = useRef(null);
  const stateRef = useRef({ images, order, selected });
  useLayoutEffect(() => { stateRef.current = { images, order, selected }; }, [images, order, selected]);
  const announcements = useAnnouncements(stateRef);
  const { activeId, overId, endedAt, handlers } = useDragState(onDrop);
  useReveal(rootRef, reveal);

  // A pointer released over the tile it came from would otherwise also click it.
  const toggle = useCallback((id, range) => {
    if (Date.now() - endedAt.current > 250) onToggle(id, range);
  }, [onToggle, endedAt]);

  const groupDrag = activeId != null && selected.has(activeId) && selectedCount > 1;
  const overIndex = overId != null ? order.indexOf(overId) : -1;

  return (
    <ArrangeRoot ref={rootRef} data-dragging={activeId != null || undefined} data-selecting={selectedCount > 0 || undefined}>
      <DndContext sensors={sensors} collisionDetection={closestCenter} {...handlers}
        accessibility={{ announcements, screenReaderInstructions }}>
        <SortableContext items={order} strategy={rectSortingStrategy}>
          <ol className="at-grid" aria-label="Photo order">
            {order.map((id, index) => (
              <SortableTile key={id} image={images.get(id)} galleryId={galleryId} index={index} total={order.length}
                selected={selected.has(id)} isCover={coverId === id} faded={groupDrag && id !== activeId && selected.has(id)}
                onToggle={toggle} onEdge={onEdge} />
            ))}
          </ol>
        </SortableContext>
        <DragOverlay dropAnimation={dropAnimation} zIndex={1500}>
          {activeId != null && images.has(activeId) && (
            <OverlayTile image={images.get(activeId)} galleryId={galleryId} count={groupDrag ? selectedCount : 1}
              position={overIndex >= 0 ? overIndex + 1 : null} />
          )}
        </DragOverlay>
      </DndContext>
    </ArrangeRoot>
  );
});

export default ArrangeGrid;
