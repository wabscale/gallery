import { Link as RouterLink } from 'react-router';
import { Box, Typography, ButtonBase, Button } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { GridView, VisibilityOff, OpenInNew, ChevronRight } from '@mui/icons-material';
import { SectionCard } from '../drive/sync/shared';
import { GalleryCover } from '../galleries/GalleryBadges';

const PREVIEW_COUNT = 9;

// A miniature of the landing page grid, so the effect of a move is visible at a glance.
export const OrderPreview = ({ galleries, siteUrl }) => (
  <SectionCard icon={<GridView />} title="Preview" subtitle="How visitors will see the first galleries"
    action={siteUrl && (
      <Button size="small" endIcon={<OpenInNew sx={{ fontSize: 16 }} />} href={siteUrl} target="_blank" rel="noopener noreferrer">Site</Button>
    )}>
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1 }}>
      {galleries.slice(0, PREVIEW_COUNT).map((g, i) => (
        <Box key={g.id} sx={{ position: 'relative' }}>
          <GalleryCover gallery={g} sx={{ aspectRatio: '4 / 5', width: '100%' }} />
          <Box sx={{
            position: 'absolute', left: 6, top: 6, minWidth: 20, height: 20, px: 0.5, borderRadius: 1, display: 'grid', placeItems: 'center',
            fontSize: '0.7rem', fontWeight: 700, color: '#fff', bgcolor: 'rgba(10, 10, 15, 0.7)', backdropFilter: 'blur(6px)',
          }}>{i + 1}</Box>
          <Typography variant="caption" noWrap component="div" sx={{ mt: 0.5, fontWeight: 600 }}>{g.name}</Typography>
        </Box>
      ))}
    </Box>
    {galleries.length > PREVIEW_COUNT && (
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1.5 }}>
        and {galleries.length - PREVIEW_COUNT} more
      </Typography>
    )}
  </SectionCard>
);

const HiddenRow = ({ gallery }) => (
  <ButtonBase component={RouterLink} to={`/admin/galleries/${gallery.id}`}
    sx={{
      display: 'flex', alignItems: 'center', gap: 1.5, width: '100%', p: 1, borderRadius: 1.5, textAlign: 'left', justifyContent: 'flex-start',
      transition: 'background-color 0.2s',
      '@media (hover: hover)': { '&:hover': { bgcolor: (t) => alpha(t.palette.primary.main, 0.06) } },
    }}>
    <GalleryCover gallery={gallery} sx={{ width: 36, height: 45, flexShrink: 0, opacity: 0.7 }} />
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="body2" fontWeight={600} noWrap>{gallery.name}</Typography>
      <Typography variant="caption" color="text.secondary">
        Private &middot; {gallery.image_count} {gallery.image_count === 1 ? 'photo' : 'photos'}
      </Typography>
    </Box>
    <ChevronRight fontSize="small" sx={{ color: 'text.disabled' }} />
  </ButtonBase>
);

// Private galleries are reachable by link only, so they never appear on the landing page.
export const HiddenGalleries = ({ galleries }) => (
  <SectionCard icon={<VisibilityOff />} title="Not on your landing page"
    subtitle={`${galleries.length} private ${galleries.length === 1 ? 'gallery' : 'galleries'}`}>
    <Typography variant="body2" color="text.secondary" sx={{ mb: galleries.length ? 1.5 : 0 }}>
      Private galleries are only reachable through their link, so they are never listed publicly.
      Make one public from its settings and it will join the end of your order.
    </Typography>
    <Box sx={{ display: 'grid', gap: 0.25, maxHeight: 360, overflowY: 'auto', mx: -1 }}>
      {galleries.map((g) => <HiddenRow key={g.id} gallery={g} />)}
    </Box>
  </SectionCard>
);
