// Starting points for a custom arrangement, and helpers shared by the arranger.

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

const byName = (a, b) => collator.compare(a.original_filename, b.original_filename);
// Photos without a timestamp sort first, matching how the database orders NULLs.
const time = (value) => (value ? Date.parse(value) : -Infinity);
const byField = (field) => (a, b) => time(a[field]) - time(b[field]);
const bySaved = (a, b) => a.order - b.order;
const reversed = (compare) => (a, b) => compare(b, a);

export const PRESETS = [
  { key: 'saved', label: 'Saved custom order', hint: 'The order last saved here', compare: bySaved },
  { key: 'name_asc', label: 'Name (A-Z)', compare: byName },
  { key: 'name_desc', label: 'Name (Z-A)', compare: reversed(byName) },
  { key: 'modified_asc', label: 'Modified (oldest first)', compare: byField('modified_at') },
  { key: 'modified_desc', label: 'Modified (newest first)', compare: reversed(byField('modified_at')) },
  { key: 'upload_asc', label: 'Uploaded (oldest first)', compare: byField('uploaded_at') },
  { key: 'upload_desc', label: 'Uploaded (newest first)', compare: reversed(byField('uploaded_at')) },
];

// Ties fall back to the id so a preset always produces the same order.
export const presetOrder = (images, key) => {
  const { compare } = PRESETS.find((p) => p.key === key);
  return [...images].sort((a, b) => compare(a, b) || a.id - b.id).map((img) => img.id);
};

export const sameOrder = (a, b) => a.length === b.length && a.every((id, i) => id === b[i]);

// The draft with photos deleted meanwhile dropped and photos added meanwhile
// (uploads, Drive sync) appended, the way the server places them.
export const reconcile = (draft, baseIds) => {
  if (!draft) return baseIds;
  const present = new Set(baseIds);
  const kept = draft.filter((id) => present.has(id));
  const seen = new Set(kept);
  const added = baseIds.filter((id) => !seen.has(id));
  return added.length || kept.length !== draft.length ? [...kept, ...added] : draft;
};

// Moves `ids` to the start or end, keeping their relative order.
export const moveToEdge = (order, ids, edge) => {
  const moving = new Set(ids);
  const group = order.filter((id) => moving.has(id));
  const rest = order.filter((id) => !moving.has(id));
  return edge === 'start' ? [...group, ...rest] : [...rest, ...group];
};

// Drops the dragged photo where `overId` was; any other selected photos are
// gathered around it in their current relative order.
export const moveGroup = (order, activeId, overId, selected) => {
  const from = order.indexOf(activeId);
  const to = order.indexOf(overId);
  if (from < 0 || to < 0) return order;
  const moved = [...order];
  moved.splice(to, 0, moved.splice(from, 1)[0]);
  if (!selected.has(activeId) || selected.size < 2) return moved;
  const group = order.filter((id) => selected.has(id));
  const rest = moved.filter((id) => id === activeId || !selected.has(id));
  const at = rest.indexOf(activeId);
  return [...rest.slice(0, at), ...group, ...rest.slice(at + 1)];
};

// The gallery as the server now has it after saving `ids`.
export const withSavedOrder = (gallery, ids) => {
  const position = new Map(ids.map((id, i) => [id, i + 1]));
  const place = (img) => position.get(img.id) ?? Infinity;
  const images = [...gallery.images]
    .sort((a, b) => place(a) - place(b))
    .map((img) => (position.has(img.id) ? { ...img, order: position.get(img.id) } : img));
  return { ...gallery, image_sort: 'custom', images };
};
