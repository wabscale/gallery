import { useSearchParams } from 'react-router';
import { Container, Alert, Box, Button, Tabs, Tab, Skeleton } from '@mui/material';
import { Badge as BadgeIcon, Palette, ViewQuilt, AutoStories, OpenInNew, Gavel } from '@mui/icons-material';
import { PageHeader } from '../common/DataList';
import { SaveStatus } from '../details/DetailsHeader';
import { absoluteUrl } from '../../../services/api';
import { useIsMobile } from '../../../hooks/useIsMobile';
import { useSiteEditor } from './useSiteEditor';
import BrandTab from './BrandTab';
import ThemeTab from './ThemeTab';
import LandingTab from './LandingTab';
import PortfolioTab from './PortfolioTab';
import LegalTab from './LegalTab';

const TABS = [
  { value: 'brand', label: 'Brand', icon: <BadgeIcon />, Panel: BrandTab },
  { value: 'theme', label: 'Theme', icon: <Palette />, Panel: ThemeTab },
  { value: 'landing', label: 'Landing page', icon: <ViewQuilt />, Panel: LandingTab },
  { value: 'portfolio', label: 'Portfolio', icon: <AutoStories />, Panel: PortfolioTab },
  { value: 'legal', label: 'Legal', icon: <Gavel />, Panel: LegalTab },
];

const tabSx = {
  mb: { xs: 2, sm: 3 },
  minHeight: 44,
  borderBottom: '1px solid',
  borderColor: 'divider',
  '& .MuiTab-root': { minHeight: 44, textTransform: 'none', fontWeight: 600, fontSize: '0.9rem', px: { xs: 1.5, sm: 2.5 } },
  '& .MuiTab-iconWrapper': { display: { xs: 'none', sm: 'inline-flex' }, fontSize: 20 },
  '& .MuiTabs-indicator': { height: 3, borderRadius: '3px 3px 0 0' },
};

const LoadingState = () => (
  <>
    <Skeleton variant="rounded" height={44} sx={{ mb: 3, maxWidth: 640 }} />
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '7fr 5fr' }, gap: 2.5 }}>
      <Skeleton variant="rounded" height={360} />
      <Skeleton variant="rounded" height={260} />
    </Box>
  </>
);

// Everything about the organization's public site: identity, look,
// landing page composition, portfolio content and legal pages. Edits autosave.
const SiteEditor = () => {
  const editor = useSiteEditor();
  const { org, error, setError, saveState } = editor;
  const isMobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.value === params.get('tab')) || TABS[0];

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2.5, sm: 4 } }}>
      <PageHeader
        title="Site & branding"
        subtitle="How your public site looks and what it says. Changes save automatically."
        action={org && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexShrink: 0 }}>
            <SaveStatus state={saveState} />
            <Button variant="contained" startIcon={<OpenInNew />} href={absoluteUrl(org.site_url)} target="_blank" rel="noopener noreferrer"
              sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>
              Open site
            </Button>
          </Box>
        )}
      />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {!org ? <LoadingState /> : (
        <>
          <Tabs value={tab.value} onChange={(_, v) => setParams({ tab: v }, { replace: true })}
            variant={isMobile ? 'scrollable' : 'standard'} scrollButtons={false} sx={tabSx}>
            {TABS.map((t) => <Tab key={t.value} value={t.value} icon={t.icon} iconPosition="start" label={t.label} />)}
          </Tabs>
          <tab.Panel org={org} editor={editor} />
        </>
      )}
    </Container>
  );
};

export default SiteEditor;
