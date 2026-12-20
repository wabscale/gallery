import { Box, Chip, ButtonBase, Tooltip, CircularProgress } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Lock, AlternateEmail, Download, BrandingWatermark, PhotoLibrary, Favorite, Star } from '@mui/icons-material';
import { IconBadge } from '../common/DataList';
import { DriveMark } from '../drive/DriveFolderField';

export const coverUrl = (gallery, size = 'small') => (
  gallery.cover_image_id
    ? `/images/thumbnails/${gallery.id}/${gallery.cover_image_id}?size=${size}&raw=true`
    : null
);

export const VisibilityChip = ({ isPublic, overlay }) => (
  <Chip
    size="small"
    label={isPublic ? 'Public' : 'Private'}
    sx={{
      height: 22,
      fontWeight: 600,
      fontSize: '0.7rem',
      letterSpacing: '0.04em',
      color: isPublic ? 'primary.main' : 'text.secondary',
      bgcolor: (theme) => (overlay
        ? 'rgba(10, 10, 15, 0.7)'
        : alpha(isPublic ? theme.palette.primary.main : theme.palette.text.secondary, 0.1)),
      border: '1px solid',
      borderColor: (theme) => alpha(isPublic ? theme.palette.primary.main : theme.palette.text.secondary, 0.35),
      backdropFilter: overlay ? 'blur(6px)' : 'none',
      '&::before': {
        content: '""',
        width: 6,
        height: 6,
        ml: 1,
        borderRadius: '50%',
        bgcolor: isPublic ? 'primary.main' : 'text.disabled',
        boxShadow: (theme) => (isPublic ? `0 0 6px ${theme.palette.primary.main}` : 'none'),
      },
      '& .MuiChip-label': { pl: 0.75 },
    }}
  />
);

const toneColor = (theme, isPublic) => (isPublic ? theme.palette.primary.main : theme.palette.text.secondary);

const MiniSwitch = ({ on, busy }) => (
  <Box aria-hidden sx={{
    position: 'relative', width: 24, height: 14, borderRadius: 7, flexShrink: 0, transition: 'background-color 0.2s',
    bgcolor: (t) => alpha(toneColor(t, on), on ? 0.35 : 0.2),
  }}>
    <Box sx={{
      position: 'absolute', top: 2, left: on ? 12 : 2, width: 10, height: 10, borderRadius: '50%',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      bgcolor: on ? 'primary.main' : 'text.disabled', transition: 'left 0.2s ease, background-color 0.2s',
      boxShadow: (t) => (on ? `0 0 6px ${t.palette.primary.main}` : 'none'),
      '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
    }}>
      {busy && <CircularProgress size={8} thickness={7} sx={{ color: 'background.paper' }} />}
    </Box>
  </Box>
);

// One-click public/private switch styled like VisibilityChip. Clicks don't
// reach the row underneath, which would open the editor.
export const VisibilityToggle = ({ isPublic, busy, onToggle, overlay }) => (
  <Tooltip title={isPublic ? 'Public: listed on your site. Click to make private.' : 'Private: only people with a link. Click to make public.'}>
    <ButtonBase
      role="switch" aria-checked={isPublic} aria-label={isPublic ? 'Make gallery private' : 'Make gallery public'}
      disabled={busy}
      onClick={(e) => { e.stopPropagation(); onToggle(); }}
      sx={{
        display: 'inline-flex', alignItems: 'center', gap: 0.75, height: 24, pl: 0.6, pr: 1, borderRadius: 3,
        fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.04em', fontFamily: 'inherit',
        color: isPublic ? 'primary.main' : 'text.secondary',
        bgcolor: (t) => (overlay ? 'rgba(10, 10, 15, 0.7)' : alpha(toneColor(t, isPublic), 0.1)),
        border: '1px solid', borderColor: (t) => alpha(toneColor(t, isPublic), 0.35),
        backdropFilter: overlay ? 'blur(6px)' : 'none',
        transition: 'border-color 0.2s, background-color 0.2s, color 0.2s',
        '@media (hover: hover)': { '&:hover': { borderColor: (t) => alpha(toneColor(t, isPublic), 0.7) } },
        '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
      }}
    >
      <MiniSwitch on={isPublic} busy={busy} />
      {isPublic ? 'Public' : 'Private'}
    </ButtonBase>
  </Tooltip>
);

// Feature flags are only shown when enabled so a row stays quiet by default.
export const FeatureBadges = ({ gallery }) => {
  const badges = [
    gallery.drive_synced && { key: 'gd', icon: <DriveMark size={14} />, title: 'Synced from Google Drive', color: 'primary' },
    gallery.is_featured && { key: 'ft', icon: <Star />, title: 'Featured on the landing page', color: 'secondary' },
    gallery.proofing_enabled && { key: 'pf', icon: <Favorite />, title: 'Client proofing enabled', color: 'secondary' },
    gallery.has_password && { key: 'pw', icon: <Lock />, title: 'Password protected', color: 'secondary' },
    gallery.collect_emails && { key: 'em', icon: <AlternateEmail />, title: 'Collects visitor emails', color: 'primary' },
    gallery.allow_download && { key: 'dl', icon: <Download />, title: 'Downloads allowed', color: 'primary' },
    gallery.watermark_enabled && { key: 'wm', icon: <BrandingWatermark />, title: 'Watermarked', color: 'primary' },
  ].filter(Boolean);

  if (badges.length === 0) return null;
  return (
    <Box sx={{ display: 'contents' }}>
      {badges.map(({ key, ...b }) => <IconBadge key={key} {...b} />)}
    </Box>
  );
};

export const GalleryCover = ({ gallery, size = 'small', sx }) => {
  const url = coverUrl(gallery, size);
  return (
    <Box
      sx={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 1.5,
        bgcolor: (theme) => alpha(theme.palette.primary.main, 0.06),
        border: '1px solid',
        borderColor: (theme) => alpha(theme.palette.primary.main, 0.15),
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'text.disabled',
        ...sx,
      }}
    >
      {url ? (
        <Box
          component="img"
          src={url}
          alt={`Cover of ${gallery.name}`}
          loading="lazy"
          className="gallery-cover-img"
          sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transition: 'transform 0.5s ease' }}
        />
      ) : (
        <PhotoLibrary />
      )}
    </Box>
  );
};
