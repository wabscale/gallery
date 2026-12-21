import { memo } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { thumbUrl } from '../PhotoTile';

// Plain SVG glyphs (Material icon paths): hundreds of tiles render these, so
// they skip the SvgIcon component.
const PATHS = {
  check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  start: 'M18.41 16.59 13.82 12l4.59-4.59L17 6l-6 6 6 6zM6 6h2v12H6z',
  end: 'M5.59 7.41 10.18 12l-4.59 4.59L7 18l6-6-6-6zM16 6h2v12h-2z',
  star: 'M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
};

export const Glyph = ({ name }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={PATHS[name]} /></svg>
);

const tileLabel = (image, index, total, selected, isCover) => [
  image.original_filename,
  `position ${index + 1} of ${total}`,
  isCover && 'cover photo',
  image.is_hidden && 'hidden',
  selected && 'selected',
].filter(Boolean).join(', ');

// Home / End jump the photo to the start or end, X toggles its selection.
// Everything else (space, enter, arrows) goes to the drag-and-drop keyboard sensor.
const keyHandler = (image, attributes, listeners, onToggle, onEdge) => (event) => {
  const plain = !event.altKey && !event.ctrlKey && !event.metaKey;
  const dragging = attributes['aria-pressed'];
  if (plain && !dragging && event.target === event.currentTarget) {
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      onEdge(image.id, event.key === 'Home' ? 'start' : 'end', true);
      return;
    }
    if (event.key === 'x' || event.key === 'X') {
      event.preventDefault();
      onToggle(image.id, event.shiftKey);
      return;
    }
  }
  listeners?.onKeyDown?.(event);
};

// Re-renders only when this photo's position, selection or flags change,
// not on every pointer move of a drag.
const TileFace = memo(({ image, galleryId, index, total, selected, isCover, attributes, listeners, activatorRef, onToggle, onEdge }) => (
  <>
    <div className="at-grab" ref={activatorRef} {...attributes} {...listeners}
      onKeyDown={keyHandler(image, attributes, listeners, onToggle, onEdge)}
      onClick={(e) => onToggle(image.id, e.shiftKey)}
      aria-label={tileLabel(image, index, total, selected, isCover)} title={image.original_filename}>
      <img src={thumbUrl(galleryId, image.id)} alt="" loading="lazy" decoding="async" draggable={false} />
      <span className="at-num" aria-hidden="true">{index + 1}</span>
      {(isCover || image.is_hidden) && (
        <span className="at-flag" aria-hidden="true">{isCover ? <Glyph name="star" /> : 'Hidden'}</span>
      )}
    </div>
    <button type="button" className="at-check" tabIndex={-1} aria-hidden="true"
      onClick={(e) => onToggle(image.id, e.shiftKey)}>
      <Glyph name="check" />
    </button>
    <div className="at-actions">
      <button type="button" className="at-btn" tabIndex={-1} title="Move to start" aria-label={`Move ${image.original_filename} to the start`}
        disabled={index === 0} onClick={() => onEdge(image.id, 'start')}>
        <Glyph name="start" />
      </button>
      <button type="button" className="at-btn" tabIndex={-1} title="Move to end" aria-label={`Move ${image.original_filename} to the end`}
        disabled={index === total - 1} onClick={() => onEdge(image.id, 'end')}>
        <Glyph name="end" />
      </button>
    </div>
  </>
));

const SortableTile = memo(({ image, faded, ...face }) => {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: image.id });
  return (
    <li className="at-tile" ref={setNodeRef} data-id={image.id}
      data-selected={face.selected || undefined} data-hidden={image.is_hidden || undefined}
      data-placeholder={isDragging || undefined} data-faded={faded || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}>
      <TileFace image={image} attributes={attributes} listeners={listeners} activatorRef={setActivatorNodeRef} {...face} />
    </li>
  );
});

// The photo following the pointer; a stack and count when several move together.
export const OverlayTile = ({ image, galleryId, count, position }) => (
  <div className="at-overlay">
    {count > 2 && <span className="at-stack at-stack-2" />}
    {count > 1 && <span className="at-stack at-stack-1" />}
    <img src={thumbUrl(galleryId, image.id)} alt="" draggable={false} style={{ position: 'relative' }} />
    {count > 1 && <span className="at-count">{count}</span>}
    {position && <span className="at-num">{position}</span>}
  </div>
);

export default SortableTile;
