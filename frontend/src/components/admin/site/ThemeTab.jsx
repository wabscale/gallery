import { useState } from 'react';
import { Box, ButtonBase, Typography, Chip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { CheckCircle } from '@mui/icons-material';
import { SITE_THEMES } from '../../../site/themes';
import ThemePreview from './ThemePreview';
import LivePreview from './LivePreview';

const LAYOUT_NAMES = { grid: 'Uniform grid', masonry: 'Masonry', square: 'Square grid', justified: 'Justified rows', framed: 'Framed prints' };

const ThemeCard = ({ spec, selected, name, accent, photos, onSelect, onPreview }) => (
  <ButtonBase
    onClick={onSelect}
    onMouseEnter={onPreview}
    onFocus={onPreview}
    role="radio"
    aria-checked={selected}
    aria-label={`${spec.label} theme`}
    sx={{
      display: 'flex', flexDirection: 'column', alignItems: 'stretch', textAlign: 'left', borderRadius: 2.5, overflow: 'hidden',
      border: '2px solid', borderColor: selected ? 'primary.main' : 'divider', bgcolor: 'background.paper',
      boxShadow: (t) => (selected ? `0 0 0 4px ${alpha(t.palette.primary.main, 0.15)}` : 'none'),
      transition: 'border-color 0.2s, box-shadow 0.2s, transform 0.2s',
      '@media (hover: hover)': { '&:hover': { borderColor: selected ? 'primary.main' : 'text.secondary', transform: 'translateY(-2px)' } },
      '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
    }}
  >
    <ThemePreview spec={spec} name={name} accent={accent || spec.accent} photos={photos} />
    <Box sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider', flex: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ flex: 1 }}>{spec.label}</Typography>
        {selected && <CheckCircle color="primary" fontSize="small" />}
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>{spec.description}</Typography>
      <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
        <Chip size="small" variant="outlined" label={spec.mode === 'dark' ? 'Dark' : 'Light'} sx={{ height: 22 }} />
        <Chip size="small" variant="outlined" label={LAYOUT_NAMES[spec.layout]} sx={{ height: 22 }} />
      </Box>
    </Box>
  </ButtonBase>
);

const coverPhotos = (org) => org.galleries
  .filter((g) => g.cover_image_id)
  .slice(0, 6)
  .map((g) => `/images/thumbnails/${g.id}/${g.cover_image_id}?size=medium&raw=true`);

// The public looks, previewed with this organization's name, accent and
// gallery covers. Hovering a card re-themes the live preview of the real site.
const ThemeTab = ({ org, editor }) => {
  const photos = coverPhotos(org);
  const [hovered, setHovered] = useState(null);
  const previewId = hovered || org.theme;
  const themes = Object.values(SITE_THEMES);

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Pick the look of your landing page and galleries. Galleries can override it in their own settings.
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) minmax(0, 1.05fr)' }, gap: 3, alignItems: 'start' }}>
        <Box role="radiogroup" aria-label="Site theme" onMouseLeave={() => setHovered(null)}
          sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 2, order: { xs: 2, lg: 1 } }}>
          {themes.map((spec) => (
            <ThemeCard key={spec.id} spec={spec} selected={org.theme === spec.id} name={org.name}
              accent={org.accent_color} photos={photos} onPreview={() => setHovered(spec.id)}
              onSelect={() => { editor.setField('theme', spec.id); setHovered(null); }} />
          ))}
        </Box>
        <Box sx={{ position: { lg: 'sticky' }, top: { lg: 24 }, order: { xs: 1, lg: 2 }, display: { xs: 'none', md: 'block' } }}>
          <LivePreview slug={org.slug} accent={org.accent_color} themeId={previewId} hovering={!!hovered && hovered !== org.theme} />
        </Box>
      </Box>
    </Box>
  );
};

export default ThemeTab;
