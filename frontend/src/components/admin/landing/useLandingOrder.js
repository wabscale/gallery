import { useCallback, useEffect, useMemo, useState } from 'react';
import { landingOrderAPI } from '../../../services/api';

const errorText = (err, fallback) => err.response?.data?.error || fallback;

const sameOrder = (a, b) => a.length === b.length && a.every((g, i) => g.id === b[i].id);

export const MAX_FEATURED = 5;

const byFeaturedPosition = (a, b) => (a.featured_position ?? Infinity) - (b.featured_position ?? Infinity);

// What the public Featured section shows: featured public galleries in their saved slots.
const savedFeatured = (galleries) => galleries
  .filter((g) => g.is_public && g.is_featured).sort(byFeaturedPosition).slice(0, MAX_FEATURED);

// Loads every gallery in landing-page order and keeps a local, unsaved draft
// of the public ones (only public galleries are listed on the landing page).
export const useLandingOrder = () => {
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState([]);
  const [featuredDraft, setFeaturedDraft] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const apply = useCallback((payload) => {
    setData(payload);
    setDraft(payload.galleries.filter((g) => g.is_public));
    setFeaturedDraft(savedFeatured(payload.galleries));
  }, []);

  useEffect(() => {
    landingOrderAPI.get()
      .then((response) => apply(response.data))
      .catch((err) => setError(errorText(err, 'Could not load your galleries')));
  }, [apply]);

  const saved = useMemo(() => (data ? data.galleries.filter((g) => g.is_public) : []), [data]);
  const hidden = useMemo(() => (data ? data.galleries.filter((g) => !g.is_public) : []), [data]);
  const featuredSaved = useMemo(() => (data ? savedFeatured(data.galleries) : []), [data]);
  const orderDirty = !sameOrder(saved, draft);
  const featuredDirty = !sameOrder(featuredSaved, featuredDraft);

  const run = useCallback(async (name, request, fallback) => {
    setBusy(name);
    setError('');
    try {
      const response = await request();
      if (response) apply(response.data);
    } catch (err) {
      setError(errorText(err, fallback));
    } finally {
      setBusy('');
    }
  }, [apply]);

  const actions = useMemo(() => ({
    // Saves whichever list changed; the last response carries both.
    save: () => run('save', async () => {
      let response = null;
      if (featuredDirty) response = await landingOrderAPI.saveFeatured(featuredDraft.map((g) => g.id));
      if (orderDirty) response = await landingOrderAPI.save(draft.map((g) => g.id));
      return response;
    }, 'Could not save your changes'),
    reset: () => run('reset', landingOrderAPI.reset, 'Could not reset the order'),
    discard: () => { setDraft(saved); setFeaturedDraft(featuredSaved); },
    toggleFeatured: (gallery) => setFeaturedDraft((list) => (list.some((g) => g.id === gallery.id)
      ? list.filter((g) => g.id !== gallery.id)
      : list.length < MAX_FEATURED ? [...list, gallery] : list)),
  }), [run, draft, saved, featuredDraft, featuredSaved, orderDirty, featuredDirty]);

  return {
    loading: !data && !error, customized: !!data?.customized, draft, setDraft, featuredDraft, setFeaturedDraft,
    hidden, dirty: orderDirty || featuredDirty, error, setError, busy, actions,
  };
};
