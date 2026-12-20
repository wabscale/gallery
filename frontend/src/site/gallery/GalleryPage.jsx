import { useState, useMemo, useCallback } from 'react';
import { useParams } from 'react-router';
import { Container, Snackbar, Alert } from '@mui/material';
import { useSite, SiteThemeScope } from '../SiteContext';
import { usePageMeta } from '../meta/usePageMeta';
import SiteLayout from '../layout/SiteLayout';
import { useGalleryLoader } from './useGalleryLoader';
import { useZipDownload } from './useZipDownload';
import { photoAlt } from './urls';
import { useProofing } from './proofing/useProofing';
import { GallerySkeleton, GalleryError, EmptyGallery } from './GalleryStates';
import GalleryHeader from './GalleryHeader';
import LockScreen from './LockScreen';
import PhotoLayout from './layouts/PhotoLayouts';
import Lightbox from './Lightbox';
import ProofingIntro from './proofing/ProofingIntro';
import IdentityDialog from './proofing/IdentityDialog';
import SelectionBar from './proofing/SelectionBar';
import ReviewDrawer from './proofing/ReviewDrawer';

const ProofingLayer = ({ proofing, images, galleryId, reviewOpen, setReviewOpen, favoritesOnly, setFavoritesOnly }) => (
  <>
    <SelectionBar proofing={proofing} favoritesOnly={favoritesOnly} onFavoritesOnly={setFavoritesOnly} onReview={() => setReviewOpen(true)} />
    <ReviewDrawer open={reviewOpen} onClose={() => setReviewOpen(false)} proofing={proofing} images={images} galleryId={galleryId} />
    <IdentityDialog open={proofing.identityOpen} onClose={proofing.closeIdentity} onStart={proofing.start}
      suggestedEmail={proofing.suggestedEmail} current={proofing.selection} />
    <Snackbar open={Boolean(proofing.error)} autoHideDuration={5000} onClose={proofing.clearError} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
      <Alert severity="warning" variant="filled" onClose={proofing.clearError}>{proofing.error}</Alert>
    </Snackbar>
  </>
);

const GalleryView = ({ gallery, slug }) => {
  const download = useZipDownload(slug);
  const proofing = useProofing(slug, gallery.proofing.enabled);
  const [openIndex, setOpenIndex] = useState(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const images = useMemo(
    () => (favoritesOnly ? gallery.images.filter((img) => proofing.favorites[img.id]) : gallery.images),
    [gallery.images, favoritesOnly, proofing.favorites],
  );

  const tileProps = useCallback((image, index) => ({
    onOpen: () => setOpenIndex(index),
    alt: photoAlt(image, gallery.name),
    heart: proofing.enabled && proofing.ready ? {
      enabled: true,
      active: Boolean(proofing.favorites[image.id]),
      disabled: proofing.submitted,
      onToggle: () => proofing.toggle(image.id),
    } : null,
  }), [proofing, gallery.name]);

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 3, sm: 6 }, pb: proofing.selection ? 14 : { xs: 6, sm: 10 } }}>
      <GalleryHeader gallery={gallery} download={download} />
      {proofing.enabled && proofing.ready && <ProofingIntro proofing={proofing} />}
      {images.length === 0 ? <EmptyGallery favoritesOnly={favoritesOnly} /> : (
        <PhotoLayout images={images} galleryId={gallery.id} gallery={gallery} tileProps={tileProps} />
      )}
      <Lightbox gallery={gallery} images={images} index={openIndex !== null && openIndex < images.length ? openIndex : null}
        onIndex={setOpenIndex} onClose={() => setOpenIndex(null)} proofing={proofing.enabled ? proofing : null} />
      {proofing.enabled && (
        <ProofingLayer proofing={proofing} images={gallery.images} galleryId={gallery.id} reviewOpen={reviewOpen}
          setReviewOpen={setReviewOpen} favoritesOnly={favoritesOnly} setFavoritesOnly={setFavoritesOnly} />
      )}
    </Container>
  );
};

const GalleryBody = ({ slug, state, reload }) => {
  if (state.status === 'loading') return <GallerySkeleton />;
  if (state.status === 'locked') return <LockScreen slug={slug} gate={state.gate} lock={state.lock} onUnlocked={reload} />;
  if (state.status === 'error') return <GalleryError message={state.error} notFound={state.code === 404} />;
  return <GalleryView gallery={state.gallery} slug={slug} />;
};

// Public gallery page. Rendered in the gallery's own theme when it overrides
// the organization's, including on its lock screen.
const GalleryPage = () => {
  const { slug } = useParams();
  const { site } = useSite();
  const { state, reload } = useGalleryLoader(slug);
  const themeId = state.gallery?.theme || state.lock?.theme || site.theme;
  const name = state.gallery?.name || state.lock?.gallery_name;
  usePageMeta(site, {
    title: name || (state.status === 'error' ? 'Page not found' : undefined),
    description: state.gallery?.description || (name ? `Photos by ${site.name}: ${name}` : undefined),
  });

  return (
    <SiteThemeScope themeId={themeId}>
      <SiteLayout>
        <GalleryBody slug={slug} state={state} reload={reload} />
      </SiteLayout>
    </SiteThemeScope>
  );
};

export default GalleryPage;
