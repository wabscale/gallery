import { Box } from '@mui/material';
import { thumbUrl } from './usePreview';

const fill = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' };

const Crossfade = ({ images, galleryId, index }) => images.map((img, i) => (
  <Box key={img.id} component="img" src={thumbUrl(galleryId, img.id)} alt="" aria-hidden loading="lazy"
    sx={{ ...fill, opacity: i === index ? 1 : 0, transform: i === index ? 'scale(1.06)' : 'scale(1)', transition: 'opacity 0.8s ease, transform 6s ease' }} />
));

const Flip = ({ images, galleryId, index }) => (
  <Box key={index} component="img" src={thumbUrl(galleryId, images[index].id)} alt="" aria-hidden
    sx={{ ...fill, animation: 'flipIn 0.3s ease', '@keyframes flipIn': { '0%': { transform: 'translateY(8px)', opacity: 0.6 }, '100%': { transform: 'translateY(0)', opacity: 1 } } }} />
);

const GLITCH_KEYFRAMES = {
  '0%': { clipPath: 'inset(20% 0 30% 0)', transform: 'translateX(-4px)', filter: 'hue-rotate(90deg)' },
  '50%': { clipPath: 'inset(50% 0 10% 0)', transform: 'translateX(4px)', filter: 'hue-rotate(-90deg) saturate(2)' },
  '100%': { clipPath: 'inset(0)', transform: 'translateX(0)', filter: 'none' },
};

const Glitch = ({ images, galleryId, index, glitch }) => {
  const src = thumbUrl(galleryId, images[index].id);
  const ghost = (clip, shift, hue) => (
    <Box component="img" src={src} alt="" aria-hidden sx={{ ...fill, clipPath: clip, transform: `translateX(${shift}px)`, opacity: 0.7, mixBlendMode: 'screen', filter: `hue-rotate(${hue}deg)` }} />
  );
  return (
    <Box sx={{ position: 'absolute', inset: 0 }}>
      <Box component="img" src={src} alt="" aria-hidden
        sx={{ ...fill, ...(glitch && { animation: 'glitchEffect 0.2s steps(2) forwards', '@keyframes glitchEffect': GLITCH_KEYFRAMES }) }} />
      {glitch && ghost('inset(10% 0 60% 0)', 6, 120)}
      {glitch && ghost('inset(60% 0 10% 0)', -6, -120)}
    </Box>
  );
};

// Cycling preview images for a hovered gallery card. Decorative: the card
// already names the gallery, so the images are hidden from screen readers.
const AnimatedStack = ({ images, galleryId, index, animation, glitch }) => {
  if (animation === 'flip') return <Flip images={images} galleryId={galleryId} index={index} />;
  if (animation === 'glitch') return <Glitch images={images} galleryId={galleryId} index={index} glitch={glitch} />;
  return <Crossfade images={images} galleryId={galleryId} index={index} />;
};

export default AnimatedStack;
