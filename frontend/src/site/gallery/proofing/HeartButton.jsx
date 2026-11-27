import { IconButton, Tooltip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Favorite, FavoriteBorder } from '@mui/icons-material';

// Favorite toggle for a photo. `variant="overlay"` sits on top of an image.
const HeartButton = ({ active, disabled, onToggle, size = 'medium', variant = 'overlay', label }) => {
  const title = disabled ? (active ? 'In your selection' : 'Selection submitted') : active ? 'Remove from favorites' : 'Add to favorites';
  return (
    <Tooltip title={title} disableInteractive>
      <span>
        <IconButton
          size={size}
          aria-pressed={active}
          aria-label={label || title}
          disabled={disabled && !active}
          onClick={(e) => {
            e.stopPropagation();
            if (!disabled) onToggle();
          }}
          sx={{
            color: active ? '#ff4d6d' : variant === 'overlay' ? '#fff' : 'text.primary',
            bgcolor: variant === 'overlay' ? 'rgba(0, 0, 0, 0.38)' : 'transparent',
            backdropFilter: variant === 'overlay' ? 'blur(6px)' : 'none',
            cursor: disabled ? 'default' : 'pointer',
            transition: 'transform 0.18s ease, background-color 0.2s ease, color 0.2s ease',
            '&:active': { transform: disabled ? 'none' : 'scale(0.86)' },
            '@media (hover: hover)': {
              '&:hover': { bgcolor: variant === 'overlay' ? 'rgba(0, 0, 0, 0.55)' : (t) => alpha(t.palette.text.primary, 0.08) },
            },
            '&.Mui-disabled': { color: 'rgba(255,255,255,0.5)' },
            '& svg': { filter: variant === 'overlay' ? 'drop-shadow(0 1px 2px rgba(0,0,0,0.5))' : 'none' },
          }}
        >
          {active ? <Favorite fontSize="inherit" /> : <FavoriteBorder fontSize="inherit" />}
        </IconButton>
      </span>
    </Tooltip>
  );
};

export default HeartButton;
