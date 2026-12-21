import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { jobsAPI } from '../../../../services/api';

// One shared, polling view of a gallery's background jobs. The photo banner,
// the watermark panel and the maintenance card all read it, so a gallery
// page makes one request per tick however many places show job status.

const LIVE_MS = 2000;
const IDLE_MS = 12000;
const ACTIVE = ['queued', 'scheduled', 'running', 'retrying'];
const EMPTY = { jobs: [], loaded: false };
const stores = new Map();

const storeFor = (galleryId) => {
  const key = Number(galleryId);
  if (!stores.has(key)) {
    stores.set(key, { key, snapshot: EMPTY, listeners: new Set(), timer: null, seq: 0, onVisible: null });
  }
  return stores.get(key);
};

const schedule = (store, ms) => {
  clearTimeout(store.timer);
  if (!store.listeners.size) return;
  store.timer = setTimeout(() => { if (!document.hidden) load(store); }, ms);
};

const load = async (store) => {
  clearTimeout(store.timer);
  const seq = ++store.seq;
  try {
    const { data } = await jobsAPI.list({ gallery_id: store.key, limit: 200 });
    if (seq !== store.seq) return;
    store.snapshot = { jobs: data.jobs, loaded: true };
    store.listeners.forEach((listener) => listener());
    schedule(store, data.jobs.some((j) => ACTIVE.includes(j.status)) ? LIVE_MS : IDLE_MS);
  } catch {
    if (seq === store.seq) schedule(store, IDLE_MS);
  }
};

export const refreshGalleryJobs = (galleryId) => load(storeFor(galleryId));

const subscriber = (galleryId) => (listener) => {
  const store = storeFor(galleryId);
  store.listeners.add(listener);
  if (store.listeners.size === 1) {
    store.onVisible = () => { if (!document.hidden) load(store); };
    document.addEventListener('visibilitychange', store.onVisible);
    load(store);
  }
  return () => {
    store.listeners.delete(listener);
    if (store.listeners.size) return;
    clearTimeout(store.timer);
    document.removeEventListener('visibilitychange', store.onVisible);
  };
};

export const useGalleryJobs = (galleryId) => {
  const subscribe = useMemo(() => subscriber(galleryId), [galleryId]);
  const snapshot = useSyncExternalStore(subscribe, () => storeFor(galleryId).snapshot);
  const refresh = useCallback(() => refreshGalleryJobs(galleryId), [galleryId]);
  return { ...snapshot, refresh };
};

// Settings changes can schedule a rebuild on the server: look again once each save lands.
export const useRefreshJobsAfterSave = (galleryId, saveState) => {
  const previous = useRef(saveState);
  useEffect(() => {
    if (galleryId && previous.current === 'saving' && saveState === 'saved') refreshGalleryJobs(galleryId);
    previous.current = saveState;
  }, [galleryId, saveState]);
};
