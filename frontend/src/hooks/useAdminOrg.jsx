import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authAPI, setAdminOrgContext, getAdminOrgContext } from '../services/api';
import { useAuth } from './useAuth';

const AdminOrgContext = createContext(null);

export const useAdminOrg = () => {
  const context = useContext(AdminOrgContext);
  if (!context) throw new Error('useAdminOrg must be used within AdminOrgProvider');
  return context;
};

// The organization the admin panel is working in. Switching bumps `epoch`,
// which the layout uses as a key so every page remounts and refetches.
export const AdminOrgProvider = ({ children }) => {
  const { checkAuth } = useAuth();
  const [org, setOrg] = useState(null);
  const [available, setAvailable] = useState([]);
  const [epoch, setEpoch] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const response = await authAPI.context();
    setOrg(response.data.current);
    setAvailable(response.data.available);
    // Forget a remembered org that no longer exists or is out of reach.
    if (String(response.data.current?.id) !== getAdminOrgContext()) {
      setAdminOrgContext(response.data.current?.id);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const switchOrg = useCallback(async (id) => {
    setAdminOrgContext(id);
    await Promise.all([load(), checkAuth()]);  // role and admin rights differ per organization
    setEpoch((e) => e + 1);
  }, [load, checkAuth]);

  return (
    <AdminOrgContext.Provider value={{ org, available, switchOrg, refresh: load, epoch, loading }}>
      {children}
    </AdminOrgContext.Provider>
  );
};
