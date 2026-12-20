import { Link as RouterLink } from 'react-router';
import { Box, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { PhotoLibraryOutlined, EastRounded } from '@mui/icons-material';
import { useSite } from '../../SiteContext';
import { useCardPreview, coverUrl, thumbUrl } from './usePreview';
import AnimatedStack from './AnimatedStack';
import { matColor } from '../../themes';

// Print shadows: warm brown on light paper, deeper black on dark walls.
const shade = (spec, a) => (spec.mode === 'dark' ? `rgba(0,0,0,${Math.min(1, a * 2.2)})` : `rgba(60,40,20,${a})`);

export const ASPECT_RATIOS = { '1x1': '1 / 1', '4x5': '4 / 5', '5x4': '5 / 4', '9x16': '9 / 16', '16x9': '16 / 9' };

const photoCount = (n) => `${n} ${n === 1 ? 'photo' : 'photos'}`;

const monthYear = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

// Cover image (or first preview photo), swapped for the animated preview
// while active. `radius` rounds the media for themes that frame photos.
const CardMedia = ({ gallery, preview, aspect, radius = 0, zoom = true }) => {
  const still = coverUrl(gallery) || (preview.images?.[0] && thumbUrl(gallery.id, preview.images[0].id));
  const animating = preview.active && preview.images?.length > 1;
  return (
    <Box sx={{ position: 'relative', aspectRatio: aspect, overflow: 'hidden', borderRadius: `${radius}px`, bgcolor: 'action.hover',
      '& > img, & > div': { transition: 'transform 0.8s cubic-bezier(.2,.7,.2,1)' },
      ...(zoom && { '@media (hover: hover)': { '.gallery-card:hover & > img': { transform: 'scale(1.04)' } } }) }}>
      {animating ? (
        <AnimatedStack images={preview.images} galleryId={gallery.id} index={preview.index} animation={preview.animation} glitch={preview.glitch} />
      ) : still ? (
        <Box component="img" src={still} alt={`Cover of ${gallery.name}`} loading="lazy" decoding="async" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      ) : (
        <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'text.disabled' }}>
          <PhotoLibraryOutlined sx={{ fontSize: 44 }} />
        </Box>
      )}
    </Box>
  );
};

const Title = ({ children, spec, size }) => (
  <Typography component="h3" sx={{
    fontFamily: spec.headingFont, fontWeight: spec.headingWeight, textTransform: spec.headingTransform,
    letterSpacing: spec.headingTracking, fontSize: size, lineHeight: 1.2, overflowWrap: 'anywhere',
  }}>
    {children}
  </Typography>
);

const GlowBody = ({ gallery, spec }) => (
  <Box sx={{ p: { xs: 1.5, sm: 2 } }}>
    <Title spec={spec} size={{ xs: '1rem', sm: '1.15rem' }}>{gallery.name}</Title>
    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
      {photoCount(gallery.image_count)}<Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}> &middot; {monthYear(gallery.created_at)}</Box>
    </Typography>
  </Box>
);

const CaptionBody = ({ gallery, spec }) => (
  <Box sx={{ pt: 2 }}>
    {gallery.category && <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'primary.main', mb: 0.75 }}>{gallery.category}</Typography>}
    <Title spec={spec} size={{ xs: '1.2rem', sm: '1.55rem' }}>{gallery.name}</Title>
    {gallery.description && (
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1, display: { xs: 'none', sm: '-webkit-box' }, WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: 1.65 }}>
        {gallery.description}
      </Typography>
    )}
    <Typography variant="body2" sx={{ mt: 1.25, display: 'inline-flex', alignItems: 'center', gap: 0.75, fontWeight: 600,
      '& svg': { transition: 'transform 0.3s ease' }, '.gallery-card:hover & svg': { transform: 'translateX(4px)' } }}>
      View gallery <EastRounded sx={{ fontSize: 16 }} />
    </Typography>
  </Box>
);

const PlainBody = ({ gallery }) => (
  <Box sx={{ pt: 1.25, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1 }}>
    <Typography variant="body2" fontWeight={600} noWrap>{gallery.name}</Typography>
    <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>{gallery.image_count}</Typography>
  </Box>
);

const OverlayBody = ({ gallery, spec }) => (
  <Box sx={{ position: 'absolute', inset: 'auto 0 0 0', p: { xs: 1.5, sm: 2.5 }, color: '#fff',
    background: 'linear-gradient(transparent, rgba(0,0,0,0.85))', pointerEvents: 'none' }}>
    {gallery.category && <Typography sx={{ fontSize: '0.66rem', letterSpacing: '0.2em', textTransform: 'uppercase', color: spec.accent, mb: 0.5 }}>{gallery.category}</Typography>}
    <Title spec={spec} size={{ xs: '1.5rem', sm: '2.1rem' }}>{gallery.name}</Title>
    <Typography variant="caption" sx={{ opacity: 0.75, letterSpacing: '0.08em' }}>{photoCount(gallery.image_count)}</Typography>
  </Box>
);

const PrintBody = ({ gallery, spec }) => (
  <Box sx={{ pt: { xs: 1.5, sm: 2 }, textAlign: 'center' }}>
    <Title spec={spec} size={{ xs: '1.15rem', sm: '1.4rem' }}>{gallery.name}</Title>
    <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>{photoCount(gallery.image_count)}</Typography>
  </Box>
);

const frameSx = (spec) => {
  switch (spec.card) {
    case 'glow':
      return {
        bgcolor: 'background.paper', borderRadius: `${spec.radius}px`, overflow: 'hidden',
        border: `1px solid ${alpha(spec.accent, 0.15)}`, transition: 'border-color 0.3s ease, box-shadow 0.3s ease, transform 0.3s ease',
        '@media (hover: hover)': { '&:hover': { borderColor: alpha(spec.accent, 0.55), boxShadow: `0 0 0 1px ${alpha(spec.accent, 0.25)}, 0 0 28px ${alpha(spec.accent, 0.22)}`, transform: 'translateY(-3px)' } },
      };
    case 'print':
      return {
        bgcolor: matColor(spec), p: { xs: 1, sm: 1.75 }, pb: { xs: 1.5, sm: 2.25 }, borderRadius: '3px',
        boxShadow: `0 1px 2px ${shade(spec, 0.08)}, 0 12px 28px -12px ${shade(spec, 0.3)}`, transition: 'transform 0.4s ease, box-shadow 0.4s ease',
        '@media (hover: hover)': { '&:hover': { transform: 'translateY(-6px) rotate(-0.6deg)', boxShadow: `0 2px 4px ${shade(spec, 0.08)}, 0 24px 40px -16px ${shade(spec, 0.4)}` } },
      };
    case 'overlay':
      return { position: 'relative', overflow: 'hidden' };
    default:
      return {};
  }
};

const BODIES = { glow: GlowBody, caption: CaptionBody, plain: PlainBody, overlay: OverlayBody, print: PrintBody };

// A gallery on the landing page, styled by the theme's card treatment.
const GalleryCard = ({ gallery, aspectRatio = '4x5' }) => {
  const spec = useTheme().site;
  const { link } = useSite();
  const preview = useCardPreview(gallery);
  const Body = BODIES[spec.card] || GlowBody;
  const mediaRadius = spec.card === 'caption' || spec.card === 'plain' ? spec.radius : 0;

  return (
    <Box ref={preview.ref} component={RouterLink} to={link(`/gallery/${gallery.slug}`)} className="gallery-card" aria-label={`${gallery.name}, ${photoCount(gallery.image_count)}`}
      {...preview.handlers}
      sx={{ display: 'block', color: 'inherit', textDecoration: 'none', outline: 'none', ...frameSx(spec),
        '&:focus-visible': { outline: `2px solid ${spec.accent}`, outlineOffset: 4 } }}>
      <CardMedia gallery={gallery} preview={preview} aspect={ASPECT_RATIOS[aspectRatio] || '4 / 5'} radius={mediaRadius} />
      <Body gallery={gallery} spec={spec} />
    </Box>
  );
};

export default GalleryCard;
