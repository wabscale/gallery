import { Box, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ASPECT_RATIOS, imageAspect } from '../urls';
import PhotoTile from '../PhotoTile';
import JustifiedLayout from './JustifiedLayout';

const PORTRAIT_COLUMNS = { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))', xl: 'repeat(5, minmax(0, 1fr))' };
const LANDSCAPE_COLUMNS = { xs: 'repeat(1, minmax(0, 1fr))', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' };

// Uniform tiles at the gallery's chosen aspect ratio.
const GridLayout = ({ images, galleryId, gallery, tileProps }) => {
  const theme = useTheme();
  const aspect = ASPECT_RATIOS[gallery.thumbnail_aspect_ratio] || ASPECT_RATIOS['4x5'];
  const glow = theme.site.card === 'glow';
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: aspect > 1.1 ? LANDSCAPE_COLUMNS : PORTRAIT_COLUMNS, gap: { xs: 1, sm: 2 } }}>
      {images.map((image, i) => (
        <PhotoTile key={image.id} image={image} galleryId={galleryId} aspect={aspect} {...tileProps(image, i)}
          sx={{
            borderRadius: `${Math.min(theme.site.radius, 14)}px`,
            border: glow ? `1px solid ${alpha(theme.palette.primary.main, 0.15)}` : 'none',
            transition: 'box-shadow 0.3s ease, border-color 0.3s ease',
            '@media (hover: hover)': glow ? { '&:hover': { borderColor: alpha(theme.palette.primary.main, 0.6), boxShadow: `0 0 18px ${alpha(theme.palette.primary.main, 0.35)}` } } : {},
          }} />
      ))}
    </Box>
  );
};

// Natural aspect ratios flowing down CSS columns.
const MasonryLayout = ({ images, galleryId, tileProps }) => (
  <Box sx={{ columnCount: { xs: 2, sm: 2, md: 3, xl: 4 }, columnGap: { xs: '8px', sm: '20px' } }}>
    {images.map((image, i) => (
      <Box key={image.id} sx={{ breakInside: 'avoid', mb: { xs: 1, sm: 2.5 } }}>
        <PhotoTile image={image} galleryId={galleryId} aspect={imageAspect(image)} size="large" {...tileProps(image, i)} />
      </Box>
    ))}
  </Box>
);

// Tight square contact sheet.
const SquareLayout = ({ images, galleryId, tileProps }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(3, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))', md: 'repeat(5, minmax(0, 1fr))', lg: 'repeat(6, minmax(0, 1fr))' }, gap: { xs: '2px', sm: '4px' } }}>
    {images.map((image, i) => (
      <PhotoTile key={image.id} image={image} galleryId={galleryId} aspect={1} {...tileProps(image, i)} />
    ))}
  </Box>
);

// Matted prints hung on a wall: paper mat, hairline frame, soft shadow.
const FramedLayout = ({ images, galleryId, tileProps }) => {
  const theme = useTheme();
  const mat = theme.palette.mode === 'dark' ? '#1b1b1b' : '#fffdf9';
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' }, gap: { xs: 4, sm: 6, md: 8 }, alignItems: 'center', px: { md: 2 } }}>
      {images.map((image, i) => (
        <Box key={image.id} sx={{
          p: { xs: 2, sm: 3 }, bgcolor: mat, border: `1px solid ${alpha(theme.palette.text.primary, 0.12)}`,
          boxShadow: `0 1px 2px ${alpha('#000', 0.08)}, 0 18px 40px -18px ${alpha('#3b2f2a', 0.45)}`,
          transition: 'transform 0.4s ease, box-shadow 0.4s ease',
          '@media (hover: hover)': { '&:hover': { transform: 'translateY(-4px)', boxShadow: `0 2px 4px ${alpha('#000', 0.08)}, 0 28px 50px -20px ${alpha('#3b2f2a', 0.55)}` } },
        }}>
          <PhotoTile image={image} galleryId={galleryId} aspect={imageAspect(image)} size="large" frame
            sx={{ boxShadow: `inset 0 0 0 1px ${alpha('#000', 0.08)}` }} {...tileProps(image, i)} />
        </Box>
      ))}
    </Box>
  );
};

const LAYOUTS = { grid: GridLayout, masonry: MasonryLayout, square: SquareLayout, justified: JustifiedLayout, framed: FramedLayout };

// Arrange photos using the active theme's layout.
const PhotoLayout = (props) => {
  const theme = useTheme();
  const Layout = LAYOUTS[theme.site?.layout] || GridLayout;
  return <Layout {...props} />;
};

export default PhotoLayout;
