import { useState, useEffect, createContext, useContext } from 'react';
import authService from '../services/auth';

const AuthContext = createContext(null);

const RETRY_DELAYS_MS = [800, 2000, 4000];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Only an explicit 401/403 means signed out. Network errors and server
// hiccups (common when a phone restores a background tab) are retried so a
// valid session isn't mistaken for a logged-out one.
const fetchCurrentUser = async () => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await authService.getCurrentUser();
    } catch (error) {
      const status = error.response?.status;
      if (status === 401 || status === 403 || attempt >= RETRY_DELAYS_MS.length) throw error;
      await wait(RETRY_DELAYS_MS[attempt]);
    }
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      setUser(await fetchCurrentUser());
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  // Password step only; the user is signed in once two-factor completes
  // (see completeSignIn).
  const login = async (username, password) => authService.login(username, password);

  const completeSignIn = (admin) => setUser(admin);

  const logout = async () => {
    await authService.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, completeSignIn, logout, checkAuth }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
