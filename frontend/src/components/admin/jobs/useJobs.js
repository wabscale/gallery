import { useCallback, useEffect, useRef, useState } from 'react';

const LIVE_MS = 2000;
const IDLE_MS = 12000;

// Polls a job listing: every 2s while anything is queued or running, slower
// when idle, and not at all while the tab is hidden.
export const useJobs = (fetcher, params) => {
  const [data, setData] = useState({ jobs: [], summary: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const timer = useRef(null);
  const key = JSON.stringify(params);

  const load = useCallback(async () => {
    clearTimeout(timer.current);
    try {
      const response = await fetcher(JSON.parse(key));
      setData(response.data);
      setError('');
      const live = response.data.summary?.active > 0;
      timer.current = setTimeout(() => { if (!document.hidden) load(); }, live ? LIVE_MS : IDLE_MS);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load activity');
      timer.current = setTimeout(load, IDLE_MS);
    } finally {
      setLoading(false);
    }
  }, [fetcher, key]);

  useEffect(() => {
    setLoading(true);
    load();
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  return { ...data, loading, error, refresh: load };
};
