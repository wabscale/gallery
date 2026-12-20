import { useCallback, useEffect, useState } from 'react';
import { errorText } from './linkFormat';

// Open (unused, unexpired) setup links. fetcher() resolves to { data: { links } }.
export const useOpenLinks = (fetcher, revoker, enabled = true) => {
  const [links, setLinks] = useState([]);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    if (!enabled) return;
    try {
      setLinks((await fetcher()).data.links);
      setError('');
    } catch (err) {
      setError(errorText(err, 'Could not load setup links'));
    }
  }, [fetcher, enabled]);
  useEffect(() => { reload(); }, [reload]);

  // Errors land in `error` for the page to show.
  const revoke = async (link) => {
    try {
      await revoker(link.id);
      setLinks((prev) => prev.filter((l) => l.id !== link.id));
    } catch (err) {
      setError(errorText(err, 'Could not revoke that link'));
    }
  };
  return { links, error, setError, reload, revoke };
};
