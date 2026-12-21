import { useCallback, useEffect, useMemo, useState } from 'react';
import { landingOrderAPI } from '../../../services/api';

const errorText = (err, fallback) => err.response?.data?.error || fallback;

const sameOrder = (a, b) => a.length === b.length && a.every((g, i) => g.id === b[i].id);

// Loads every gallery in landing-page order and keeps a local, unsaved draft
// of the public ones (only public galleries are listed on the landing page).
export const useLandingOrder = () => {
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const apply = useCallback((payload) => {
    setData(payload);
    setDraft(payload.galleries.filter((g) => g.is_public));
  }, []);

  useEffect(() => {
    landingOrderAPI.get()
      .then((response) => apply(response.data))
      .catch((err) => setError(errorText(err, 'Could not load your galleries')));
  }, [apply]);

  const saved = useMemo(() => (data ? data.galleries.filter((g) => g.is_public) : []), [data]);
  const hidden = useMemo(() => (data ? data.galleries.filter((g) => !g.is_public) : []), [data]);
  const dirty = !sameOrder(saved, draft);

  const run = useCallback(async (name, request, fallback) => {
    setBusy(name);
    setError('');
    try {
      apply((await request()).data);
    } catch (err) {
      setError(errorText(err, fallback));
    } finally {
      setBusy('');
    }
  }, [apply]);

  const actions = useMemo(() => ({
    save: () => run('save', () => landingOrderAPI.save(draft.map((g) => g.id)), 'Could not save the order'),
    reset: () => run('reset', landingOrderAPI.reset, 'Could not reset the order'),
    discard: () => setDraft(saved),
  }), [run, draft, saved]);

  return {
    loading: !data && !error, customized: !!data?.customized, draft, setDraft, hidden, dirty, error, setError, busy, actions,
  };
};
