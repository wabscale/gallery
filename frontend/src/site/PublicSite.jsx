import { Routes, Route } from 'react-router';
import { Box, CircularProgress } from '@mui/material';
import { SiteProvider, useSite } from './SiteContext';
import SiteLayout from './layout/SiteLayout';
import SiteStatusPage from './layout/SiteStatusPage';
import Landing from './landing/Landing';
import GalleryPage from './gallery/GalleryPage';
import LegalPage from './legal/LegalPage';
import ThankYouPage from './thanks/ThankYouPage';

const SiteRoutes = () => {
  const { status } = useSite();
  if (status === 'loading') {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <CircularProgress size={28} />
      </Box>
    );
  }
  if (status !== 'ready') return <SiteStatusPage status={status} />;
  return (
    <Routes>
      <Route index element={<SiteLayout overHero><Landing /></SiteLayout>} />
      <Route path="gallery/:slug" element={<GalleryPage />} />
      <Route path="privacy" element={<LegalPage docId="privacy" />} />
      <Route path="terms" element={<LegalPage docId="terms" />} />
      <Route path="thank-you" element={<ThankYouPage />} />
      <Route path="*" element={<SiteLayout><SiteStatusPage status="not-found" embedded /></SiteLayout>} />
    </Routes>
  );
};

// Public site for whichever organization the URL resolves to. Mounted both
// at "/" (organization by domain) and "/o/:orgSlug" (explicit organization).
const PublicSite = () => (
  <SiteProvider>
    <SiteRoutes />
  </SiteProvider>
);

export default PublicSite;
