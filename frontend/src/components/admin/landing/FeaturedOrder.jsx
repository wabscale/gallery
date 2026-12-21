import { Box, IconButton, Tooltip, Typography, LinearProgress } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { AutoAwesome, Star, StarBorder, Close } from '@mui/icons-material';
import { SectionCard } from '../drive/sync/shared';
import SortableGalleryList from './SortableGalleryList';
import { MAX_FEATURED } from './useLandingOrder';

const Capacity = ({ count }) => (
  <Box sx={{ minWidth: 92, textAlign: 'right' }}>
    <Typography variant="caption" fontWeight={700} color={count === MAX_FEATURED ? 'secondary.main' : 'text.secondary'}>
      {count} of {MAX_FEATURED}
    </Typography>
    <LinearProgress variant="determinate" value={(count / MAX_FEATURED) * 100} color="secondary"
      sx={{ mt: 0.5, height: 4, borderRadius: 2, bgcolor: (t) => alpha(t.palette.secondary.main, 0.15) }} />
  </Box>
);

const EmptyFeatured = () => (
  <Box sx={{
    py: 4, px: 2, textAlign: 'center', borderRadius: 2, border: '1px dashed',
    borderColor: (t) => alpha(t.palette.secondary.main, 0.4), color: 'text.secondary',
  }}>
    <StarBorder sx={{ fontSize: 34, color: 'secondary.main', opacity: 0.8 }} />
    <Typography variant="subtitle2" color="text.primary" fontWeight={700} sx={{ mt: 0.5 }}>Nothing featured yet</Typography>
    <Typography variant="body2" sx={{ mt: 0.5 }}>
      Tap the star on a gallery below to add it. The first one gets the large spot.
    </Typography>
  </Box>
);

// Star toggle used on each row of the Galleries list.
export const FeatureToggle = ({ gallery, featured, full, onToggle }) => {
  const label = featured ? `Remove ${gallery.name} from Featured` : `Add ${gallery.name} to Featured`;
  const tip = featured ? 'Remove from Featured' : full ? `Featured is full (${MAX_FEATURED})` : 'Add to Featured';
  return (
    <Tooltip title={tip}>
      <span>
        <IconButton size="small" onClick={() => onToggle(gallery)} disabled={!featured && full} aria-label={label} aria-pressed={featured}
          sx={{ color: featured ? 'secondary.main' : 'text.secondary' }}>
          {featured ? <Star fontSize="small" /> : <StarBorder fontSize="small" />}
        </IconButton>
      </span>
    </Tooltip>
  );
};

// The landing page's Featured section: which galleries, in which order.
const FeaturedOrder = ({ galleries, onChange, onRemove }) => (
  <SectionCard icon={<AutoAwesome />} title="Featured section"
    subtitle="The large showcase near the top of your landing page. Ordered separately from the gallery grid."
    action={<Capacity count={galleries.length} />}>
    {galleries.length === 0 ? <EmptyFeatured /> : (
      <SortableGalleryList galleries={galleries} onChange={onChange} label="Featured section order"
        renderExtra={(gallery) => (
          <Tooltip title="Remove from Featured">
            <IconButton size="small" onClick={() => onRemove(gallery)} aria-label={`Remove ${gallery.name} from Featured`}>
              <Close fontSize="small" />
            </IconButton>
          </Tooltip>
        )} />
    )}
  </SectionCard>
);

export default FeaturedOrder;
