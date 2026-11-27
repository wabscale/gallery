import { useState, useEffect, useCallback, useRef } from 'react';
import { galleriesAPI } from '../../services/api';

// Drop the client share key from the address bar once it has been used, so
// a copied URL never leaks the private link.
const stripShareKey = () => {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('key')) return;
  url.searchParams.delete('key');
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
};

const lockedState = (data) => {
  if (data.requires_password) return { status: 'locked', gate: 'password', lock: data };
  if (data.requires_email) return { status: 'locked', gate: 'email', lock: data };
  return null;
};

// state.status: loading | ready | locked | error
export const useGalleryLoader = (slug) => {
  const [state, setState] = useState({ status: 'loading' });
  const trackedRef = useRef(false);
  const keyRef = useRef(new URLSearchParams(window.location.search).get('key'));

  const load = useCallback(async () => {
    const key = keyRef.current;
    try {
      // A visit counts once: keep asking to track until a load succeeds.
      const response = await galleriesAPI.getBySlug(slug, { key, track: !trackedRef.current });
      trackedRef.current = true;
      // The session is unlocked now, so the key is no longer needed.
      keyRef.current = null;
      setState({ status: 'ready', gallery: response.data });
    } catch (err) {
      const data = err.response?.data || {};
      setState(lockedState(data) || { status: 'error', error: data.error || 'This gallery could not be loaded', code: err.response?.status });
    } finally {
      if (key) stripShareKey();
    }
  }, [slug]);

  useEffect(() => {
    setState({ status: 'loading' });
    load();
  }, [load]);

  return { state, reload: load };
};
