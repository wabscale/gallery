import { useState } from 'react';
import {
  Container, Box, Alert, Button, Skeleton, Typography, Paper, Slide, Dialog, DialogTitle, DialogContent,
  DialogContentText, DialogActions, Link,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Link as RouterLink } from 'react-router';
import { RestartAlt, ViewQuilt, Save } from '@mui/icons-material';
import { useAdminOrg } from '../../../hooks/useAdminOrg';
import { absoluteUrl } from '../../../services/api';
import { PageHeader } from '../common/DataList';
import { SectionCard } from '../drive/sync/shared';
import { useLandingOrder } from './useLandingOrder';
import SortableGalleryList from './SortableGalleryList';
import FeaturedOrder, { FeatureToggle } from './FeaturedOrder';
import { MAX_FEATURED } from './useLandingOrder';
import { OrderPreview, HiddenGalleries } from './SidePanels';

const LoadingState = () => (
  <Box sx={{ display: 'grid', gap: 1 }}>
    {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} variant="rounded" height={92} sx={{ borderRadius: 2 }} />)}
  </Box>
);

const EmptyState = () => (
  <Box sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
    <ViewQuilt sx={{ fontSize: 44, opacity: 0.5, mb: 1 }} />
    <Typography variant="subtitle1" color="text.primary" fontWeight={700}>No public galleries yet</Typography>
    <Typography variant="body2" sx={{ mt: 0.5 }}>
      Make a gallery public from <Link component={RouterLink} to="/admin/galleries">Galleries</Link> and it will show up here.
    </Typography>
  </Box>
);

// Floating bar shown while the draft differs from the saved order.
const SaveBar = ({ open, busy, onSave, onDiscard }) => (
  <Slide direction="up" in={open} mountOnEnter unmountOnExit>
    <Paper elevation={8} role="region" aria-label="Unsaved order" sx={{
      position: 'sticky', bottom: { xs: 12, sm: 24 }, zIndex: 5, mt: 2, px: 2, py: 1.25, borderRadius: 3,
      display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap',
      border: '1px solid', borderColor: (t) => alpha(t.palette.primary.main, 0.4), backdropFilter: 'blur(10px)',
    }}>
      <Typography variant="body2" fontWeight={600} sx={{ flex: 1, minWidth: 160 }}>You have unsaved changes</Typography>
      <Button onClick={onDiscard} disabled={!!busy} color="inherit">Discard</Button>
      <Button variant="contained" startIcon={<Save />} onClick={onSave} loading={busy === 'save'} disabled={!!busy && busy !== 'save'}>
        Save
      </Button>
    </Paper>
  </Slide>
);

const ResetDialog = ({ open, onClose, onConfirm }) => (
  <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
    <DialogTitle>Reset the grid order?</DialogTitle>
    <DialogContent>
      <DialogContentText>
        Your custom grid order is cleared and the gallery grid goes back to showing the newest galleries first. The Featured section is not changed.
      </DialogContentText>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose} color="inherit">Cancel</Button>
      <Button onClick={onConfirm} variant="contained" color="warning">Reset</Button>
    </DialogActions>
  </Dialog>
);

const ListSubtitle = ({ customized }) => (
  customized
    ? 'Custom order. Galleries made public later are added to the end.'
    : 'Default order: newest first. Drag to set your own.'
);

// Org admins pick the order public galleries appear in on the landing page
// (the Galleries grid, and the Featured section for featured ones).
const LandingOrderPage = () => {
  const { org } = useAdminOrg();
  const {
    loading, customized, draft, setDraft, featuredDraft, setFeaturedDraft, hidden, dirty, error, setError, busy, actions,
  } = useLandingOrder();
  const featuredIds = featuredDraft.map((g) => g.id);
  const [confirmReset, setConfirmReset] = useState(false);
  const siteUrl = org && absoluteUrl(org.primary_domain ? `https://${org.primary_domain}` : `/o/${org.slug}`);

  const reset = () => { setConfirmReset(false); actions.reset(); };

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2.5, sm: 4 } }}>
      <PageHeader title="Landing order" subtitle="Choose what your landing page features, and the order galleries appear in"
        action={(
          <Button variant="outlined" startIcon={<RestartAlt />} onClick={() => setConfirmReset(true)}
            disabled={!customized || !!busy} loading={busy === 'reset'} sx={{ flexShrink: 0 }}>
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Reset grid order</Box>
            <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>Reset</Box>
          </Button>
        )} />
      {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError('')}>{error}</Alert>}
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 380px' }, alignItems: 'start' }}>
        <Box sx={{ minWidth: 0, display: 'grid', gap: 3 }}>
          {!loading && draft.length > 0 && (
            <FeaturedOrder galleries={featuredDraft} onChange={setFeaturedDraft} onRemove={actions.toggleFeatured} />
          )}
          <SectionCard icon={<ViewQuilt />} title={`Galleries grid${draft.length ? ` (${draft.length})` : ''}`}
            subtitle={<ListSubtitle customized={customized} />}>
            {loading && <LoadingState />}
            {!loading && draft.length === 0 && <EmptyState />}
            {draft.length > 0 && (
              <SortableGalleryList galleries={draft} onChange={setDraft} customized={customized} featuredIds={featuredIds}
                renderExtra={(gallery) => (
                  <FeatureToggle gallery={gallery} featured={featuredIds.includes(gallery.id)}
                    full={featuredIds.length >= MAX_FEATURED} onToggle={actions.toggleFeatured} />
                )} />
            )}
          </SectionCard>
          <SaveBar open={dirty} busy={busy} onSave={actions.save} onDiscard={actions.discard} />
        </Box>
        <Box sx={{ display: 'grid', gap: 3, minWidth: 0, position: { lg: 'sticky' }, top: { lg: 88 } }}>
          {draft.length > 0 && <OrderPreview galleries={draft} siteUrl={siteUrl} />}
          {!loading && <HiddenGalleries galleries={hidden} />}
        </Box>
      </Box>
      <ResetDialog open={confirmReset} onClose={() => setConfirmReset(false)} onConfirm={reset} />
    </Container>
  );
};

export default LandingOrderPage;
