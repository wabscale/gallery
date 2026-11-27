import { useState, useEffect, useCallback } from 'react';
import { sharingAPI } from '../../../../services/api';

// Client selections for a gallery. Reloads whenever the tab becomes active
// so the photographer sees new picks without a full page refresh.
export const useProofing = (galleryId, active) => {
  const [selections, setSelections] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await sharingAPI.selections(galleryId);
      setSelections(response.data.selections);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load client selections');
    }
  }, [galleryId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (active) load(); }, [active, load]);

  const reopen = async (selection) => {
    const response = await sharingAPI.reopen(galleryId, selection.id);
    setSelections((prev) => prev.map((s) => (s.id === selection.id ? response.data : s)));
  };

  const remove = async (selection) => {
    await sharingAPI.remove(galleryId, selection.id);
    setSelections((prev) => prev.filter((s) => s.id !== selection.id));
  };

  const submittedCount = (selections || []).filter((s) => s.submitted_at).length;
  return { selections, error, reload: load, reopen, remove, submittedCount };
};

// image_id -> clients who picked it, for photos chosen by more than one client.
export const sharedPicks = (selections) => {
  const byImage = new Map();
  selections.forEach((s) => s.favorites.forEach((f) => {
    const entry = byImage.get(f.image_id) || { image_id: f.image_id, filename: f.original_filename, clients: [] };
    entry.clients.push(s.client_name);
    byImage.set(f.image_id, entry);
  }));
  return [...byImage.values()].filter((e) => e.clients.length > 1).sort((a, b) => b.clients.length - a.clients.length);
};

export const proofThumb = (galleryId, imageId) => `/images/thumbnails/${galleryId}/${imageId}?size=small&raw=true`;
