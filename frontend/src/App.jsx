import { useState, useEffect, createContext, useContext, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router';
import ScrollManager from './components/ScrollManager';
import { ThemeProvider, CssBaseline, Box, CircularProgress } from '@mui/material';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { AdminOrgProvider } from './hooks/useAdminOrg';
import { darkTheme, lightTheme } from './theme';
import PublicSite from './site/PublicSite';

// The admin panel is a separate chunk so visitors never download it.
const Login = lazy(() => import('./components/admin/Login'));
const SetupAccount = lazy(() => import('./components/admin/setup/SetupAccount'));
const AdminLayout = lazy(() => import('./components/admin/AdminLayout'));
const OrgDashboard = lazy(() => import('./components/admin/dashboard/OrgDashboard'));
const GalleryManager = lazy(() => import('./components/admin/GalleryManager'));
const GalleryDetails = lazy(() => import('./components/admin/GalleryDetails'));
const DriveSyncPage = lazy(() => import('./components/admin/drive/sync/DriveSyncPage'));
const SiteEditor = lazy(() => import('./components/admin/site/SiteEditor'));
const LandingOrderPage = lazy(() => import('./components/admin/landing/LandingOrderPage'));
const Inquiries = lazy(() => import('./components/admin/inquiries/Inquiries'));
const Team = lazy(() => import('./components/admin/team/Team'));
const PlatformOverview = lazy(() => import('./components/admin/platform/PlatformOverview'));
const OrganizationList = lazy(() => import('./components/admin/platform/OrganizationList'));
const OrganizationDetail = lazy(() => import('./components/admin/platform/OrganizationDetail'));
const PlatformUsers = lazy(() => import('./components/admin/platform/PlatformUsers'));
const AuditLogPage = lazy(() => import('./components/admin/platform/AuditLogPage'));
const SystemPage = lazy(() => import('./components/admin/platform/SystemPage'));
const ActivityPage = lazy(() => import('./components/admin/jobs/ActivityPage'));
const AccountPage = lazy(() => import('./components/admin/account/AccountPage'));

const ThemeContext = createContext(null);

export const useThemeMode = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useThemeMode must be used within ThemeContext');
  }
  return context;
};

// Light/dark preference for the admin panel. Public pages are themed by
// their organization instead (see site/SiteContext).
const AdminThemeProvider = ({ children }) => {
  const [mode, setMode] = useState(() => localStorage.getItem('themeMode') || 'dark');

  useEffect(() => {
    localStorage.setItem('themeMode', mode);
  }, [mode]);

  const toggleMode = () => setMode((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <ThemeContext.Provider value={{ mode, toggleMode }}>
      <ThemeProvider theme={mode === 'dark' ? darkTheme : lightTheme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemeContext.Provider>
  );
};

const PageLoader = () => (
  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
    <CircularProgress size={28} />
  </Box>
);

const AdminRoot = () => (
  <AdminThemeProvider>
    <AuthProvider>
      <Suspense fallback={<PageLoader />}>
        <Outlet />
      </Suspense>
    </AuthProvider>
  </AdminThemeProvider>
);

const ProtectedArea = () => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/admin/login" replace />;
  return (
    <AdminOrgProvider>
      <AdminLayout>
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </AdminLayout>
    </AdminOrgProvider>
  );
};

const RequireSuperAdmin = () => {
  const { user } = useAuth();
  return user?.is_super_admin ? <Outlet /> : <Navigate to="/admin" replace />;
};

const RequireOrgAdmin = () => {
  const { user } = useAuth();
  return user?.is_org_admin ? <Outlet /> : <Navigate to="/admin" replace />;
};

function App() {
  return (
    <BrowserRouter>
      <ScrollManager />
      <Routes>
        <Route path="/admin" element={<AdminRoot />}>
          <Route path="login" element={<Login />} />
          <Route path="setup" element={<SetupAccount />} />
          <Route element={<ProtectedArea />}>
            <Route index element={<OrgDashboard />} />
            <Route path="galleries" element={<GalleryManager />} />
            <Route path="galleries/:id" element={<GalleryDetails />} />
            <Route path="drive-sync" element={<DriveSyncPage />} />
            <Route path="inquiries" element={<Inquiries />} />
            <Route path="team" element={<Team />} />
            <Route path="activity" element={<ActivityPage />} />
            <Route path="account" element={<AccountPage />} />
            <Route element={<RequireOrgAdmin />}>
              <Route path="site" element={<SiteEditor />} />
              <Route path="landing-order" element={<LandingOrderPage />} />
            </Route>
            <Route path="settings" element={<Navigate to="/admin/site" replace />} />
            <Route path="users" element={<Navigate to="/admin/team" replace />} />
            <Route path="platform" element={<RequireSuperAdmin />}>
              <Route index element={<PlatformOverview />} />
              <Route path="organizations" element={<OrganizationList />} />
              <Route path="organizations/:id" element={<OrganizationDetail />} />
              <Route path="users" element={<PlatformUsers />} />
              <Route path="audit" element={<AuditLogPage />} />
              <Route path="system" element={<SystemPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Route>
        <Route path="/o/:orgSlug/*" element={<PublicSite />} />
        <Route path="/*" element={<PublicSite />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
