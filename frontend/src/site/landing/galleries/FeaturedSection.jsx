import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router';
import { Box, Typography, useTheme } from '@mui/material';
import { EastRounded } from '@mui/icons-material';
import { useSite } from '../../SiteContext';
import Section, { SectionTitle } from '../Section';
import Reveal from '../Reveal';
import { loadPreview, thumbUrl } from './usePreview';

const MAX_FEATURED = 5;

const featuredImage = (gallery, fallbackId) => {
  if (gallery.cover_image_id) return `/images/cover/${gallery.id}?size=xlarge&v=${gallery.cover_image_id}`;
  return fallbackId ? thumbUrl(gallery.id, fallbackId, 'large') : null;
};

// Featured galleries without a cover fall back to their first photo.
const useFallbackImage = (gallery) => {
  const [imageId, setImageId] = useState(null);
  useEffect(() => {
    if (gallery.cover_image_id) return;
    loadPreview(gallery.slug).then((images) => setImageId(images[0]?.id || null));
  }, [gallery]);
  return imageId;
};

const FeaturedCard = ({ gallery, large, spec }) => {
  const { link } = useSite();
  const src = featuredImage(gallery, useFallbackImage(gallery));
  return (
    <Box component={RouterLink} to={link(`/gallery/${gallery.slug}`)} className="featured-card"
      sx={{ position: 'relative', display: 'block', height: '100%', minHeight: { xs: large ? 380 : 260, md: large ? 560 : 270 },
        overflow: 'hidden', color: '#fff', textDecoration: 'none', borderRadius: `${Math.min(spec.radius, 16)}px`, bgcolor: 'action.hover',
        '&:focus-visible': { outline: `2px solid ${spec.accent}`, outlineOffset: 4 },
        '& img': { transition: 'transform 1.2s cubic-bezier(.2,.7,.2,1)' },
        '@media (hover: hover)': { '&:hover img': { transform: 'scale(1.05)' }, '&:hover .featured-arrow': { transform: 'translateX(6px)' } } }}>
      {src && <Box component="img" src={src} alt={`Cover of ${gallery.name}`} loading="lazy" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
      <Box sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 40%, rgba(0,0,0,0.78))' }} />
      <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, p: { xs: 2.5, md: large ? 4 : 3 } }}>
        {gallery.category && <Typography sx={{ fontSize: '0.7rem', letterSpacing: '0.2em', textTransform: 'uppercase', opacity: 0.8, mb: 1 }}>{gallery.category}</Typography>}
        <Typography component="h3" sx={{ fontFamily: spec.headingFont, fontWeight: spec.headingWeight, textTransform: spec.headingTransform,
          letterSpacing: spec.headingTracking, lineHeight: 1.05, fontSize: large ? { xs: '2rem', md: spec.style === 'cinema' ? '4rem' : '3rem' } : { xs: '1.5rem', md: '1.75rem' } }}>
          {gallery.name}
        </Typography>
        {large && gallery.description && (
          <Typography sx={{ mt: 1.5, maxWidth: 520, opacity: 0.85, display: { xs: 'none', sm: '-webkit-box' }, WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {gallery.description}
          </Typography>
        )}
        <Box sx={{ mt: 2, display: 'inline-flex', alignItems: 'center', gap: 1, fontSize: '0.9rem', fontWeight: 600 }}>
          {gallery.image_count} photos <EastRounded className="featured-arrow" sx={{ fontSize: 18, transition: 'transform 0.3s ease' }} />
        </Box>
      </Box>
    </Box>
  );
};

// One large feature and up to four supporting ones in an asymmetric grid.
const layoutFor = (count) => {
  if (count === 1) return { columns: '1fr', rows: 'auto' };
  if (count === 2) return { columns: { xs: '1fr', md: '1fr 1fr' }, rows: 'auto' };
  return { columns: { xs: '1fr', sm: '1fr 1fr', md: '1.6fr 1fr 1fr' }, rows: 'auto' };
};

// The admin's Featured order first; featured galleries without a slot follow in list order.
const byFeaturedPosition = (a, b) => (a.featured_position ?? Infinity) - (b.featured_position ?? Infinity);

const FeaturedSection = ({ galleries }) => {
  const spec = useTheme().site;
  const featured = galleries.filter((g) => g.is_featured).sort(byFeaturedPosition).slice(0, MAX_FEATURED);
  if (!featured.length) return null;
  const layout = layoutFor(featured.length);

  return (
    <Section id="featured" tone="tint">
      <SectionTitle eyebrow="Featured" title="Selected work" />
      <Box sx={{ display: 'grid', gridTemplateColumns: layout.columns, gap: { xs: 2, md: 2.5 } }}>
        {featured.map((gallery, i) => {
          const large = i === 0 && featured.length !== 2;
          const span = large && featured.length > 2 ? { gridRow: { md: 'span 2' }, gridColumn: { sm: 'span 2', md: 'auto' } } : {};
          return (
            <Reveal key={gallery.id} delay={i * 90} sx={span}>
              <FeaturedCard gallery={gallery} large={large || featured.length === 2} spec={spec} />
            </Reveal>
          );
        })}
      </Box>
    </Section>
  );
};

export default FeaturedSection;
