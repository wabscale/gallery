import { useState, useMemo, useRef, useCallback, useLayoutEffect } from 'react';
import { reconcile, sameOrder, moveGroup, moveToEdge, presetOrder } from './presets';

const HISTORY_LIMIT = 50;

const selectedIds = (order, selected) => order.filter((id) => selected.has(id));

// Keeps a ref pointing at the latest value so stable callbacks can read it.
const useLatest = (value) => {
  const ref = useRef(value);
  useLayoutEffect(() => { ref.current = value; }, [value]);
  return ref;
};

// Click toggles a photo; shift-click selects the range from the last one clicked.
const useSelection = (orderRef) => {
  const [selected, setSelected] = useState(() => new Set());
  const anchorRef = useRef(null);

  const toggle = useCallback((id, range) => {
    const anchor = anchorRef.current;
    anchorRef.current = id;
    setSelected((prev) => {
      const next = new Set(prev);
      const order = orderRef.current;
      if (range && anchor != null && anchor !== id && order.includes(anchor)) {
        const [a, b] = [order.indexOf(anchor), order.indexOf(id)].sort((x, y) => x - y);
        order.slice(a, b + 1).forEach((i) => next.add(i));
      } else if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, [orderRef]);

  const clear = useCallback(() => {
    anchorRef.current = null;
    setSelected((prev) => (prev.size ? new Set() : prev));
  }, []);

  return { selected, toggle, clear };
};

// Undo history of earlier drafts; `commit` records the current one first.
const useHistory = (orderRef, setDraft) => {
  const [history, setHistory] = useState([]);
  const historyRef = useLatest(history);

  const commit = useCallback((next) => {
    const current = orderRef.current;
    if (sameOrder(next, current)) return false;
    setHistory((h) => [...h.slice(1 - HISTORY_LIMIT), current]);
    setDraft(next);
    return true;
  }, [orderRef, setDraft]);

  const undo = useCallback(() => {
    const h = historyRef.current;
    if (!h.length) return;
    setDraft(h[h.length - 1]);
    setHistory(h.slice(0, -1));
  }, [historyRef, setDraft]);

  return { canUndo: history.length > 0, commit, undo };
};

// The draft arrangement of a gallery's photos while arranging them by hand.
// `images` is the gallery's current list; photos added or removed meanwhile
// are folded into the draft without counting as an edit.
export const useArrangement = (images) => {
  const baseIds = useMemo(() => images.map((img) => img.id), [images]);
  const [draft, setDraft] = useState(null);
  const order = useMemo(() => reconcile(draft, baseIds), [draft, baseIds]);
  const orderRef = useLatest(order);
  const imagesRef = useLatest(images);
  const { selected, toggle, clear } = useSelection(orderRef);
  const selectedRef = useLatest(selected);
  const { canUndo, commit, undo } = useHistory(orderRef, setDraft);
  // The photo to scroll to (and focus, for keyboard moves) after a jump.
  const [reveal, setReveal] = useState(null);

  const moveAndReveal = useCallback((ids, edge, focusId) => {
    if (commit(moveToEdge(orderRef.current, ids, edge))) setReveal({ id: focusId || ids[0], focus: !!focusId });
  }, [commit, orderRef]);

  const actions = useMemo(() => ({
    drop: (activeId, overId) => commit(moveGroup(orderRef.current, activeId, overId, selectedRef.current)),
    // A selected photo takes the rest of the selection with it.
    tileToEdge: (id, edge, focus = false) => {
      const ids = selectedIds(orderRef.current, selectedRef.current);
      moveAndReveal(ids.length > 1 && ids.includes(id) ? ids : [id], edge, focus && id);
    },
    selectionToEdge: (edge) => {
      const ids = selectedIds(orderRef.current, selectedRef.current);
      if (ids.length) moveAndReveal(ids, edge, null);
    },
    preset: (key) => commit(presetOrder(imagesRef.current, key)),
    reverse: () => commit([...orderRef.current].reverse()),
    undo,
  }), [commit, undo, moveAndReveal, orderRef, selectedRef, imagesRef]);

  const selectedCount = useMemo(() => selectedIds(order, selected).length, [order, selected]);
  const dirty = draft !== null && !sameOrder(order, baseIds);

  return { order, dirty, canUndo, selected, selectedCount, toggle, clearSelection: clear, actions, reveal };
};
