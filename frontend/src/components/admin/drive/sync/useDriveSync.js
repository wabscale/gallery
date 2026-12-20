import { useCallback, useEffect, useRef, useState } from 'react';
import { driveSyncAPI } from '../../../../services/api';
import { isRunActive } from './syncFormat';

const LIVE_MS = 2000;
const IDLE_MS = 30000;

const errorText = (err, fallback) => err.response?.data?.error || fallback;

// Loads the organization's Drive sync state and keeps it fresh: every 2s while
// a sync runs, every 30s otherwise, and not at all while the tab is hidden.
export const useDriveSync = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const timer = useRef(null);

  const load = useCallback(async () => {
    clearTimeout(timer.current);
    try {
      const response = await driveSyncAPI.get();
      setData(response.data);
      setError('');
      const live = isRunActive(response.data.run);
      timer.current = setTimeout(() => { if (!document.hidden) load(); }, live ? LIVE_MS : IDLE_MS);
    } catch (err) {
      setError(errorText(err, 'Could not load Drive sync'));
      timer.current = setTimeout(() => { if (!document.hidden) load(); }, IDLE_MS);
    }
  }, []);

  useEffect(() => {
    load();
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  // Runs a mutation; its response is the full payload. Errors show in the page
  // Alert and are re-thrown so forms can stay open.
  const act = useCallback(async (name, request, fallback) => {
    setBusy(name);
    setError('');
    try {
      const response = await request();
      setData(response.data);
      clearTimeout(timer.current);
      timer.current = setTimeout(load, isRunActive(response.data.run) ? LIVE_MS : IDLE_MS);
      return response.data;
    } catch (err) {
      setError(errorText(err, fallback));
      throw err;
    } finally {
      setBusy('');
    }
  }, [load]);

  const actions = {
    connect: (form) => act('connect', () => driveSyncAPI.connect(form), 'Could not connect the folder'),
    update: (changes) => act('update', () => driveSyncAPI.update(changes), 'Could not save the settings'),
    disconnect: () => act('disconnect', () => driveSyncAPI.disconnect(), 'Could not disconnect the folder'),
    syncNow: () => act('sync', () => driveSyncAPI.syncNow(), 'Could not start a sync'),
    allowFolder: (id) => act(`allow-${id}`, () => driveSyncAPI.allowFolder(id), 'Could not allow that folder'),
    ignoreFolder: (id) => act(`ignore-${id}`, () => driveSyncAPI.ignoreFolder(id), 'Could not stop syncing that folder'),
  };

  return { data, error, setError, busy, actions, refresh: load };
};
