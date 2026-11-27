import { useState, useEffect, useCallback, useRef } from 'react';
import { orgAPI } from '../../../services/api';
import { useAdminOrg } from '../../../hooks/useAdminOrg';

const SAVE_DELAY = 800;
// Changes to these show in the sidebar, so the admin org context reloads.
const SIDEBAR_FIELDS = ['name'];

// Loads the current organization and autosaves edits. Top-level fields go
// straight into the payload; each settings section is sent whole under
// `settings`, which the backend merges onto the stored configuration.
// Debounced batching of org changes into a single PUT.
const useOrgAutosave = (setError, refreshSidebar) => {
  const [saveState, setSaveState] = useState('saved');
  const pending = useRef({});
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const flush = useCallback(async () => {
    const changes = pending.current;
    pending.current = {};
    setSaveState('saving');
    try {
      await orgAPI.update(changes);
      setSaveState(Object.keys(pending.current).length ? 'pending' : 'saved');
      if (SIDEBAR_FIELDS.some((f) => f in changes)) refreshSidebar();
    } catch (err) {
      setSaveState('error');
      setError(err.response?.data?.error || 'Failed to save');
    }
  }, [refreshSidebar, setError]);

  const queue = useCallback((changes) => {
    pending.current = { ...pending.current, ...changes, settings: { ...pending.current.settings, ...changes.settings } };
    if (!Object.keys(pending.current.settings).length) delete pending.current.settings;
    setSaveState('pending');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY);
  }, [flush]);

  return { saveState, queue, pending };
};

export const useSiteEditor = () => {
  const { refresh: refreshSidebar } = useAdminOrg();
  const [org, setOrg] = useState(null);
  const [error, setError] = useState('');
  const { saveState, queue, pending } = useOrgAutosave(setError, refreshSidebar);
  const orgRef = useRef(null);
  orgRef.current = org;

  useEffect(() => {
    orgAPI.get().then((response) => setOrg(response.data)).catch(() => setError('Failed to load site settings'));
  }, []);

  const setField = useCallback((field, value) => {
    setOrg((prev) => ({ ...prev, [field]: value }));
    queue({ [field]: value });
  }, [queue]);

  // Replace one settings key (e.g. 'banner') with a new value.
  const setSetting = useCallback((key, value) => {
    setOrg((prev) => ({ ...prev, settings: { ...prev.settings, [key]: value } }));
    queue({ settings: { [key]: value } });
  }, [queue]);

  // Patch fields inside an object-valued settings key.
  // Builds on any not-yet-saved value so rapid edits don't drop each other.
  const patchSetting = useCallback((key, patch) => {
    const base = pending.current.settings?.[key] || orgRef.current.settings[key];
    const next = { ...base, ...patch };
    setOrg((prev) => ({ ...prev, settings: { ...prev.settings, [key]: next } }));
    queue({ settings: { [key]: next } });
  }, [queue, pending]);

  // Asset uploads save immediately; merge the returned URL into local state.
  const setAsset = useCallback((kind, url) => {
    setOrg((prev) => ({ ...prev, [`${kind}_url`]: url }));
    if (kind === 'logo') refreshSidebar();
  }, [refreshSidebar]);

  return { org, error, setError, saveState, setField, setSetting, patchSetting, setAsset };
};
