import { useMemo, useState } from 'react';
import { Box, ButtonBase, Skeleton, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { PhotoLibraryOutlined } from '@mui/icons-material';
import { useSite } from '../../SiteContext';
import Section, { SectionTitle } from '../Section';
import Reveal from '../Reveal';
import GalleryCard, { ASPECT_RATIOS } from './GalleryCard';

// Columns per breakpoint for each card aspect ratio.
const COLUMNS = {
  '9x16': { xs: 2, sm: 3, md: 4, lg: 5 },
  '4x5': { xs: 2, sm: 3, md: 4 },
  '1x1': { xs: 2, sm: 2, md: 3, lg: 4 },
  '5x4': { xs: 1, sm: 2, md: 3 },
  '16x9': { xs: 1, sm: 2, md: 2, lg: 3 },
};

const GAPS = { glow: { xs: 2, md: 3 }, caption: { xs: 3, md: 5 }, plain: { xs: 1.5, md: 2 }, overlay: { xs: 0.5, md: 0.75 }, print: { xs: 3, md: 5 } };

const gridColumns = (ratio) => Object.fromEntries(
  Object.entries(COLUMNS[ratio] || COLUMNS['4x5']).map(([bp, n]) => [bp, `repeat(${n}, minmax(0, 1fr))`]),
);

const FilterChip = ({ label, selected, onClick, spec }) => (
  <ButtonBase onClick={onClick} aria-pressed={selected}
    sx={{
      px: 2, py: 0.85, fontSize: '0.85rem', fontWeight: 600, whiteSpace: 'nowrap',
      borderRadius: spec.radius >= 12 ? 999 : `${spec.radius}px`, border: '1px solid',
      borderColor: selected ? 'primary.main' : 'divider',
      bgcolor: selected ? 'primary.main' : 'transparent',
      color: selected ? (spec.mode === 'dark' ? '#000' : '#fff') : 'text.secondary',
      textTransform: spec.style === 'cinema' ? 'uppercase' : 'none', letterSpacing: spec.style === 'cinema' ? '0.12em' : 0,
      boxShadow: selected && spec.style === 'neon' ? `0 0 14px ${alpha(spec.accent, 0.45)}` : 'none',
      transition: 'all 0.25s ease',
      '@media (hover: hover)': { '&:hover': { borderColor: 'primary.main', color: selected ? undefined : 'text.primary' } },
      '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
    }}>
    {label}
  </ButtonBase>
);

const CategoryFilter = ({ categories, value, onChange, spec }) => (
  <Box role="group" aria-label="Filter by category" sx={{ display: 'flex', gap: 1, overflowX: 'auto', pb: 1, mb: { xs: 3, md: 4 }, mx: { xs: -2.5, md: 0 }, px: { xs: 2.5, md: 0 }, scrollbarWidth: 'none' }}>
    <FilterChip label="All" selected={!value} onClick={() => onChange(null)} spec={spec} />
    {categories.map((c) => <FilterChip key={c} label={c} selected={value === c} onClick={() => onChange(c)} spec={spec} />)}
  </Box>
);

const LoadingGrid = ({ ratio, columns }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: columns, gap: 2 }}>
    {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} variant="rectangular" sx={{ aspectRatio: ASPECT_RATIOS[ratio] || '4 / 5', height: 'auto', borderRadius: 1 }} />)}
  </Box>
);

const EmptyGalleries = () => (
  <Box sx={{ py: 10, textAlign: 'center', color: 'text.secondary' }}>
    <PhotoLibraryOutlined sx={{ fontSize: 48, mb: 2, opacity: 0.6 }} />
    <Typography variant="h6" color="text.primary">No galleries published yet</Typography>
    <Typography variant="body2" sx={{ mt: 0.5 }}>Check back soon for new work.</Typography>
  </Box>
);

const GalleriesSection = ({ galleries, loading }) => {
  const spec = useTheme().site;
  const { site } = useSite();
  const [category, setCategory] = useState(null);
  const ratio = site.settings.card_aspect_ratio;
  const categories = useMemo(() => site.categories.filter((c) => galleries.some((g) => g.category === c)), [site.categories, galleries]);
  const visible = category ? galleries.filter((g) => g.category === category) : galleries;
  const columns = gridColumns(ratio);

  return (
    <Section id="galleries">
      <SectionTitle eyebrow={galleries.length ? `${galleries.length} ${galleries.length === 1 ? 'collection' : 'collections'}` : 'Portfolio'}
        title={site.settings.galleries_heading || 'Galleries'} />
      {site.settings.show_categories && categories.length > 0 && (
        <CategoryFilter categories={categories} value={category} onChange={setCategory} spec={spec} />
      )}
      {loading && <LoadingGrid ratio={ratio} columns={columns} />}
      {!loading && galleries.length === 0 && <EmptyGalleries />}
      {!loading && visible.length > 0 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: columns, gap: GAPS[spec.card] || GAPS.glow, alignItems: 'start' }}>
          {visible.map((gallery, i) => (
            <Reveal key={gallery.id} delay={(i % 4) * 70}>
              <GalleryCard gallery={gallery} aspectRatio={ratio} />
            </Reveal>
          ))}
        </Box>
      )}
    </Section>
  );
};

export default GalleriesSection;
