import { useRef, useState, memo } from 'react';
import { Box, ButtonBase } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useLazyLoad } from '../../hooks/useLazyLoad';
import { useIsTouch } from '../../hooks/useIsMobile';
import { photoAlt, thumbUrl } from './urls';
import HeartButton from './proofing/HeartButton';

// One photo in any layout. The box reserves its aspect ratio (or explicit
// width/height for justified rows) so nothing shifts while images stream in.
const PhotoTile = memo(({ image, galleryId, aspect, size = 'medium', onOpen, heart, frame, alt, sx, imgSx }) => {
  const ref = useRef(null);
  const visible = useLazyLoad(ref);
  const [loaded, setLoaded] = useState(false);
  const isTouch = useIsTouch();
  const showHeart = heart?.enabled && (isTouch || heart.active);
  const label = alt || photoAlt(image);

  return (
    <Box
      ref={ref}
      sx={{
        position: 'relative', overflow: 'hidden', aspectRatio: aspect ? `${aspect}` : undefined,
        bgcolor: (t) => alpha(t.palette.text.primary, t.palette.mode === 'dark' ? 0.06 : 0.05),
        '@media (hover: hover)': { '&:hover .photo-heart': { opacity: 1 }, '&:hover img': { transform: frame ? 'none' : 'scale(1.03)' } },
        ...sx,
      }}
    >
      <ButtonBase onClick={onOpen} aria-label={`Open ${label}`} focusRipple
        sx={{ position: 'absolute', inset: 0, display: 'block', '&.Mui-focusVisible': { outline: '3px solid', outlineColor: 'primary.main', outlineOffset: -3 } }}>
        {visible && (
          <Box
            component="img"
            src={thumbUrl(galleryId, image.id, size)}
            alt={label}
            draggable={false}
            onLoad={() => setLoaded(true)}
            sx={{
              width: '100%', height: '100%', objectFit: 'cover', display: 'block',
              opacity: loaded ? 1 : 0, transition: 'opacity 0.5s ease, transform 0.6s cubic-bezier(0.2, 0.7, 0.2, 1)',
              ...imgSx,
            }}
          />
        )}
      </ButtonBase>
      {heart?.enabled && (
        <Box className="photo-heart" sx={{ position: 'absolute', right: 6, bottom: 6, opacity: showHeart ? 1 : 0, transition: 'opacity 0.2s ease', '&:focus-within': { opacity: 1 } }}>
          <HeartButton active={heart.active} disabled={heart.disabled} onToggle={heart.onToggle} size="small" />
        </Box>
      )}
    </Box>
  );
});

export default PhotoTile;
