import { Box, Container, Skeleton, Typography, Button, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { SearchOff, ErrorOutline, ArrowBack } from '@mui/icons-material';
import { useSite } from '../SiteContext';

const SKELETON_ASPECTS = [0.8, 1.25, 1, 0.75, 1.5, 0.8, 1, 1.33, 0.8, 1.2, 0.9, 1];

// Placeholder shaped like the theme's layout while the gallery loads.
export const GallerySkeleton = () => {
  const theme = useTheme();
  const square = theme.site.layout === 'square';
  return (
    <Container maxWidth="xl" sx={{ py: { xs: 4, sm: 6 } }}>
      <Skeleton width={90} sx={{ mb: 3 }} />
      <Skeleton width={160} height={20} />
      <Skeleton width="min(520px, 80%)" height={72} />
      <Skeleton width="min(380px, 60%)" sx={{ mb: 5 }} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', md: `repeat(${square ? 5 : 4}, 1fr)` }, gap: square ? '4px' : 2 }}>
        {SKELETON_ASPECTS.map((aspect, i) => (
          <Skeleton key={i} variant="rectangular" sx={{ height: 'auto', aspectRatio: `${square ? 1 : aspect}`, borderRadius: `${Math.min(theme.site.radius, 12)}px`, bgcolor: alpha(theme.palette.text.primary, 0.06) }} />
        ))}
      </Box>
    </Container>
  );
};

export const GalleryError = ({ message, notFound }) => {
  const { link } = useSite();
  return (
    <Container maxWidth="sm" sx={{ py: { xs: 10, sm: 16 }, textAlign: 'center' }}>
      <Box sx={{ display: 'inline-flex', p: 2, mb: 3, borderRadius: '50%', color: 'primary.main', bgcolor: (t) => alpha(t.palette.primary.main, 0.1), '& svg': { fontSize: 40 } }}>
        {notFound ? <SearchOff /> : <ErrorOutline />}
      </Box>
      <Typography variant="h3" component="h1" sx={{ fontSize: { xs: '2rem', sm: '2.6rem' } }}>
        {notFound ? 'Gallery not found' : 'Something went wrong'}
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 1.5, mb: 4 }}>
        {notFound ? 'This gallery may have moved, or the link is incomplete.' : message}
      </Typography>
      <Button variant="outlined" href={link('/')} startIcon={<ArrowBack />}>Back to galleries</Button>
    </Container>
  );
};

export const EmptyGallery = ({ favoritesOnly }) => (
  <Box sx={{ py: 10, textAlign: 'center' }}>
    <Typography variant="h5" component="p">{favoritesOnly ? 'No favorites yet' : 'No photos here yet'}</Typography>
    <Typography color="text.secondary" sx={{ mt: 1 }}>
      {favoritesOnly ? 'Tap the heart on any photo to add it to your selection.' : 'Check back soon.'}
    </Typography>
  </Box>
);
