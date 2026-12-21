import { Grid, Box, IconButton, Switch, Typography } from '@mui/material';
import {
  ViewCarousel, ViewAgenda, ArrowUpward, ArrowDownward, Star, Collections, PhotoLibrary, Person, Sell, FormatQuote, MailOutline,
  Visibility, Title, AutoAwesomeMosaic, CropFree, ZoomIn, ZoomOutMap,
} from '@mui/icons-material';
import { SectionCard, SwitchRow, DebouncedTextField, FieldLabel, OptionTiles, SliderField } from '../details/fields';
import { BANNER_STYLE_VISUALS, HEIGHT_VISUALS } from './StyleVisuals';
import GalleryPicker from './GalleryPicker';

const STYLE_OPTIONS = [
  { value: 'slideshow', label: 'Slideshow', visual: BANNER_STYLE_VISUALS.slideshow },
  { value: 'kenburns', label: 'Ken Burns', visual: BANNER_STYLE_VISUALS.kenburns },
  { value: 'split', label: 'Split', visual: BANNER_STYLE_VISUALS.split },
  { value: 'mosaic', label: 'Mosaic', visual: BANNER_STYLE_VISUALS.mosaic },
];
const HEIGHT_OPTIONS = [
  { value: 'full', label: 'Full screen', visual: HEIGHT_VISUALS.full },
  { value: 'large', label: 'Large', visual: HEIGHT_VISUALS.large },
  { value: 'medium', label: 'Medium', visual: HEIGHT_VISUALS.medium },
];
const SOURCE_OPTIONS = [
  { value: 'covers', label: 'All covers', visual: <Collections /> },
  { value: 'featured', label: 'Featured', visual: <Star /> },
  { value: 'selected', label: 'Hand-picked', visual: <AutoAwesomeMosaic /> },
];

const ZOOM_OPTIONS = [
  { value: 'off', label: 'Off', visual: <CropFree /> },
  { value: 'subtle', label: 'Subtle', visual: <ZoomIn /> },
  { value: 'standard', label: 'Standard', visual: <ZoomOutMap /> },
];
const ZOOM_STYLES = ['kenburns', 'split', 'mosaic'];

const RatioShape = ({ w, h }) => {
  const scale = 26 / Math.max(w, h);
  return <Box sx={{ width: w * scale, height: h * scale, border: '2px solid currentColor', borderRadius: 0.5 }} />;
};
const ASPECT_OPTIONS = [['1x1', 1, 1], ['4x5', 4, 5], ['5x4', 5, 4], ['9x16', 9, 16], ['16x9', 16, 9]]
  .map(([value, w, h]) => ({ value, label: `${w}:${h}`, visual: <RatioShape w={w} h={h} /> }));

export const SECTION_META = {
  featured: { label: 'Featured galleries', description: 'Galleries marked as featured', icon: <Star /> },
  galleries: { label: 'All galleries', description: 'Every public gallery, with category filters', icon: <PhotoLibrary /> },
  about: { label: 'About', description: 'Your story and portrait', icon: <Person /> },
  services: { label: 'Services', description: 'Packages and pricing', icon: <Sell /> },
  testimonials: { label: 'Testimonials', description: 'Kind words from clients', icon: <FormatQuote /> },
  contact: { label: 'Contact', description: 'Inquiry form', icon: <MailOutline /> },
};

const BannerContent = ({ banner, patch, galleries }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, pt: 2 }}>
    <Box><FieldLabel>Style</FieldLabel><OptionTiles ariaLabel="Banner style" options={STYLE_OPTIONS} value={banner.style} onChange={(v) => patch({ style: v })} columns="repeat(auto-fit, minmax(96px, 1fr))" /></Box>
    {ZOOM_STYLES.includes(banner.style) && (
      <Box>
        <FieldLabel>Zoom animation</FieldLabel>
        <OptionTiles ariaLabel="Zoom animation" options={ZOOM_OPTIONS} value={banner.zoom} onChange={(v) => patch({ zoom: v })} />
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>
          How much the photos slowly zoom and drift. Subtle keeps more of each photo in frame.
        </Typography>
      </Box>
    )}
    <Box><FieldLabel>Height</FieldLabel><OptionTiles ariaLabel="Banner height" options={HEIGHT_OPTIONS} value={banner.height} onChange={(v) => patch({ height: v })} /></Box>
    <Box>
      <FieldLabel>Photos</FieldLabel>
      <OptionTiles ariaLabel="Banner photos" options={SOURCE_OPTIONS} value={banner.source} onChange={(v) => patch({ source: v })} />
      {banner.source === 'selected' && <Box sx={{ mt: 2 }}><GalleryPicker galleries={galleries} value={banner.gallery_ids} onChange={(ids) => patch({ gallery_ids: ids })} /></Box>}
      {banner.source === 'featured' && <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>Mark galleries as featured in each gallery's settings.</Typography>}
    </Box>
    <Grid container spacing={3}>
      <Grid size={{ xs: 12, sm: 6 }}>
        <SliderField label="Seconds per slide" value={banner.interval} min={3} max={20} format={(v) => `${v}s`} onChange={(_, v) => patch({ interval: v })} />
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        <SliderField label="Darken photos" value={banner.overlay} min={0} max={90} step={5} format={(v) => `${v}%`}
          onChange={(_, v) => patch({ overlay: v })} hint="Keeps text readable over bright photos" />
      </Grid>
    </Grid>
  </Box>
);

const BannerText = ({ banner, patch, org }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
    <DebouncedTextField fullWidth label="Heading" value={banner.heading} placeholder={org.name} onChange={(v) => patch({ heading: v })} helperText="Defaults to your organization name" />
    <DebouncedTextField fullWidth label="Subheading" value={banner.subheading} placeholder={org.tagline || ''} onChange={(v) => patch({ subheading: v })} helperText="Defaults to your tagline" />
    <DebouncedTextField fullWidth label="Button label" value={banner.cta_label} onChange={(v) => patch({ cta_label: v })} helperText="Scrolls to your galleries. Leave empty to hide." />
    <Box>
      <SwitchRow icon={<Title />} label="Show logo" description="Place your logo above the heading" checked={banner.show_logo} onChange={(v) => patch({ show_logo: v })} />
      <SwitchRow icon={<Visibility />} label="Gallery captions" description="Name each slide and link it to its gallery" checked={banner.show_captions} onChange={(v) => patch({ show_captions: v })} />
    </Box>
  </Box>
);

const SectionRow = ({ section, index, count, onMove, onToggle }) => {
  const meta = SECTION_META[section.id];
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.25, '&:not(:last-of-type)': { borderBottom: '1px solid', borderColor: 'divider' }, opacity: section.enabled ? 1 : 0.6 }}>
      <Box sx={{ color: section.enabled ? 'primary.main' : 'text.disabled', display: 'flex' }}>{meta.icon}</Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={600}>{meta.label}</Typography>
        <Typography variant="caption" color="text.secondary">{meta.description}</Typography>
      </Box>
      <IconButton size="small" disabled={index === 0} onClick={() => onMove(index, -1)} aria-label={`Move ${meta.label} up`}><ArrowUpward fontSize="small" /></IconButton>
      <IconButton size="small" disabled={index === count - 1} onClick={() => onMove(index, 1)} aria-label={`Move ${meta.label} down`}><ArrowDownward fontSize="small" /></IconButton>
      <Switch checked={section.enabled} onChange={(e) => onToggle(index, e.target.checked)} slotProps={{ input: { 'aria-label': `Show ${meta.label}` } }} />
    </Box>
  );
};

const SectionsCard = ({ sections, onChange }) => {
  const move = (index, delta) => {
    const next = [...sections];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    onChange(next);
  };
  const toggle = (index, enabled) => onChange(sections.map((s, i) => (i === index ? { ...s, enabled } : s)));
  return (
    <SectionCard icon={<ViewAgenda />} title="Page sections" subtitle="Order and visibility below the banner" flush>
      {sections.map((s, i) => <SectionRow key={s.id} section={s} index={i} count={sections.length} onMove={move} onToggle={toggle} />)}
    </SectionCard>
  );
};

const GalleriesCard = ({ settings, editor }) => (
  <SectionCard icon={<PhotoLibrary />} title="Gallery list" subtitle="The grid of galleries on your landing page">
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <DebouncedTextField fullWidth label="Section heading" value={settings.galleries_heading} onChange={(v) => editor.setSetting('galleries_heading', v)} />
      <Box><FieldLabel>Card shape</FieldLabel><OptionTiles ariaLabel="Card aspect ratio" options={ASPECT_OPTIONS} value={settings.card_aspect_ratio} onChange={(v) => editor.setSetting('card_aspect_ratio', v)} /></Box>
      <SwitchRow icon={<Sell />} label="Category filters" description="Let visitors filter galleries by category" checked={settings.show_categories} onChange={(v) => editor.setSetting('show_categories', v)} />
    </Box>
  </SectionCard>
);

const LandingTab = ({ org, editor }) => {
  const { banner } = org.settings;
  const patch = (changes) => editor.patchSetting('banner', changes);
  return (
    <Grid container spacing={{ xs: 2, sm: 2.5 }}>
      <Grid size={{ xs: 12, md: 7 }} sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 2.5 } }}>
        <SectionCard icon={<ViewCarousel />} title="Landing banner" subtitle="A full-width carousel of your cover photos">
          <SwitchRow label="Show banner" description="Turn off for a simple header" checked={banner.enabled} onChange={(v) => patch({ enabled: v })} />
          {banner.enabled && <BannerContent banner={banner} patch={patch} galleries={org.galleries} />}
        </SectionCard>
        <SectionsCard sections={org.settings.sections} onChange={(v) => editor.setSetting('sections', v)} />
      </Grid>
      <Grid size={{ xs: 12, md: 5 }} sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 2.5 } }}>
        {banner.enabled && (
          <SectionCard icon={<Title />} title="Banner text" subtitle="Headline over the photos"><BannerText banner={banner} patch={patch} org={org} /></SectionCard>
        )}
        <GalleriesCard settings={org.settings} editor={editor} />
      </Grid>
    </Grid>
  );
};

export default LandingTab;
