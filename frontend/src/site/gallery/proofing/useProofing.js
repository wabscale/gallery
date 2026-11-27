import { useState, useEffect, useCallback, useRef } from 'react';
import { proofingAPI } from '../../../services/api';

const errorMessage = (err, fallback) => err.response?.data?.error || fallback;

// Loads the visitor's selection and runs optimistic mutations against it,
// rolling back if the server refuses (limit reached, already submitted, ...).
const useSelectionData = (slug, enabled) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [identityOpen, setIdentityOpen] = useState(false);
  const dataRef = useRef(null);
  dataRef.current = data;

  useEffect(() => {
    if (!enabled) return;
    proofingAPI.get(slug)
      .then((response) => setData(response.data))
      .catch((err) => setError(errorMessage(err, 'Could not load your selection')));
  }, [slug, enabled]);

  const mutate = useCallback(async (optimistic, request, fallback) => {
    const previous = dataRef.current;
    if (optimistic) setData(optimistic);
    try {
      const response = await request();
      setData(response.data);
      return true;
    } catch (err) {
      setData(previous);
      if (err.response?.data?.requires_identity) setIdentityOpen(true);
      else setError(errorMessage(err, fallback));
      return false;
    }
  }, []);

  return { data, setData, dataRef, error, setError, identityOpen, setIdentityOpen, mutate };
};

const useFavoriteActions = (slug, { dataRef, mutate, setError }) => {
  const withFavorites = (next) => ({ ...dataRef.current, selection: { ...dataRef.current.selection, favorites: next } });

  const addFavorite = useCallback((imageId) => {
    const current = dataRef.current;
    const limit = current?.limit;
    const picked = current?.selection?.favorites || {};
    if (limit && Object.keys(picked).length >= limit) {
      setError(`You can pick up to ${limit} photos. Remove one to choose another.`);
      return Promise.resolve(false);
    }
    return mutate(withFavorites({ ...picked, [imageId]: { note: null } }),
      () => proofingAPI.addFavorite(slug, imageId), 'Could not save that photo');
  }, [slug, mutate]);

  const removeFavorite = useCallback((imageId) => {
    const next = { ...(dataRef.current?.selection?.favorites || {}) };
    delete next[imageId];
    return mutate(withFavorites(next), () => proofingAPI.removeFavorite(slug, imageId), 'Could not remove that photo');
  }, [slug, mutate]);

  const saveNote = useCallback((imageId, note) => mutate(
    withFavorites({ ...dataRef.current.selection.favorites, [imageId]: { note } }),
    () => proofingAPI.addFavorite(slug, imageId, note), 'Could not save your note'), [slug, mutate]);

  const saveOverallNote = useCallback((note) => mutate(
    { ...dataRef.current, selection: { ...dataRef.current.selection, note } },
    () => proofingAPI.updateNote(slug, note), 'Could not save your note'), [slug, mutate]);

  const submit = useCallback(() => mutate(null, () => proofingAPI.submit(slug), 'Could not submit your selection'), [slug, mutate]);

  return { addFavorite, removeFavorite, saveNote, saveOverallNote, submit };
};

// Client favorites for a proofing gallery. The first heart asks who is
// choosing, then applies the heart that prompted it.
export const useProofing = (slug, enabled) => {
  const state = useSelectionData(slug, enabled);
  const { data, setData, dataRef, error, setError, identityOpen, setIdentityOpen } = state;
  const actions = useFavoriteActions(slug, state);
  const { addFavorite, removeFavorite } = actions;
  const pendingRef = useRef(null);

  const selection = data?.selection || null;
  const favorites = selection?.favorites || {};
  const submitted = Boolean(selection?.submitted_at);

  const toggle = useCallback((imageId) => {
    if (submitted) return;
    if (!dataRef.current?.selection) {
      pendingRef.current = imageId;
      setIdentityOpen(true);
      return;
    }
    if (favorites[imageId]) removeFavorite(imageId);
    else addFavorite(imageId);
  }, [submitted, favorites, addFavorite, removeFavorite, dataRef, setIdentityOpen]);

  const start = useCallback(async (name, email) => {
    const response = await proofingAPI.start(slug, name, email);
    setData(response.data);
    dataRef.current = response.data;
    setIdentityOpen(false);
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (pending && !response.data.selection.favorites[pending]) await addFavorite(pending);
  }, [slug, addFavorite, setData, dataRef, setIdentityOpen]);

  const closeIdentity = useCallback(() => {
    pendingRef.current = null;
    setIdentityOpen(false);
  }, [setIdentityOpen]);

  return {
    enabled, ready: Boolean(data), limit: data?.limit || null, suggestedEmail: data?.suggested_email || '',
    selection, favorites, count: Object.keys(favorites).length, submitted, error, clearError: () => setError(''),
    identityOpen, openIdentity: () => setIdentityOpen(true), closeIdentity,
    toggle, start, ...actions,
  };
};
