import { useState, useEffect, memo } from 'react';
import { Box, Grid, TextField, MenuItem, InputAdornment, IconButton, Tooltip, Button, Autocomplete } from '@mui/material';
import {
  Edit, Groups, Tune, Shield, Download, Build, ContentCopy, Public, AlternateEmail,
  PhotoSizeSelectLarge, Gradient, AutoStories, BlurOn, BrandingWatermark, Refresh, Insights, ArrowForward,
  Style, Star, LockOpen,
} from '@mui/icons-material';
import { SITE_THEMES } from '../../../site/themes';
import { galleriesAPI } from '../../../services/api';
import CreditsEditor from './CreditsEditor';
import MoveGalleryCard from './MoveGalleryCard';
import RebuildDialog from './rebuild/RebuildDialog';
import RebuildNotice from './rebuild/RebuildNotice';
import SortField from './arrange/SortField';
import { SectionCard, SwitchRow, DebouncedTextField, FieldLabel, OptionTiles, SliderField } from './fields';

const RatioShape = ({ w, h }) => {
  const scale = 26 / Math.max(w, h);
  return <Box sx={{ width: w * scale, height: h * scale, border: '2px solid currentColor', borderRadius: 0.5 }} />;
};

const ASPECT_OPTIONS = [
  { value: '1x1', label: '1:1', visual: <RatioShape w={1} h={1} /> },
  { value: '4x5', label: '4:5', visual: <RatioShape w={4} h={5} /> },
  { value: '5x4', label: '5:4', visual: <RatioShape w={5} h={4} /> },
  { value: '9x16', label: '9:16', visual: <RatioShape w={9} h={16} /> },
  { value: '16x9', label: '16:9', visual: <RatioShape w={16} h={9} /> },
];

const HOVER_OPTIONS = [
  { value: 'crossfade', label: 'Crossfade', visual: <Gradient /> },
  { value: 'flip', label: 'Flip-through', visual: <AutoStories /> },
  { value: 'glitch', label: 'Glitch', visual: <BlurOn /> },
];

const SORT_OPTIONS = [
  { value: 'name_asc', label: 'Name (A-Z)' },
  { value: 'name_desc', label: 'Name (Z-A)' },
  { value: 'modified_asc', label: 'Modified (old)' },
  { value: 'modified_desc', label: 'Modified (new)' },
  { value: 'upload_asc', label: 'Uploaded (old)' },
  { value: 'upload_desc', label: 'Uploaded (new)' },
  { value: 'custom', label: 'Custom (drag to arrange)' },
];

const GeneralCard = ({ gallery, onChange, onCopyLink }) => (
  <SectionCard icon={<Edit />} title="General" subtitle="Name, caption and public URL">
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <DebouncedTextField fullWidth label="Gallery Name" value={gallery.name} onChange={(v) => onChange('name', v)} />
      <DebouncedTextField
        fullWidth
        label="Description"
        value={gallery.description || ''}
        onChange={(v) => onChange('description', v)}
        multiline
        minRows={2}
        maxRows={5}
        placeholder="Caption displayed below the gallery title"
      />
      <DebouncedTextField
        fullWidth
        label="Slug"
        value={gallery.slug}
        onChange={(v) => onChange('slug', v.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
        helperText="URL path for this gallery"
        slotProps={{
          input: {
            startAdornment: <InputAdornment position="start" sx={{ '& p': { fontFamily: 'monospace', fontSize: '0.85rem' } }}>/gallery/</InputAdornment>,
            endAdornment: (
              <InputAdornment position="end">
                <Tooltip title="Copy gallery link">
                  <IconButton size="small" onClick={onCopyLink} aria-label="Copy gallery link"><ContentCopy fontSize="small" /></IconButton>
                </Tooltip>
              </InputAdornment>
            ),
          },
          htmlInput: { style: { fontFamily: 'monospace' } },
        }}
      />
    </Box>
  </SectionCard>
);

const useCategories = () => {
  const [categories, setCategories] = useState([]);
  useEffect(() => {
    galleriesAPI.listAll().then((response) => {
      const names = response.data.map((g) => g.category).filter(Boolean);
      setCategories([...new Set(names)].sort((a, b) => a.localeCompare(b)));
    });
  }, []);
  return categories;
};

// Free text with suggestions from the organization's other galleries;
// saved on selection or blur so typing doesn't autosave every keystroke.
const CategoryField = ({ value, onChange }) => {
  const categories = useCategories();
  const [input, setInput] = useState(value || '');
  useEffect(() => setInput(value || ''), [value]);
  const commit = (v) => {
    const next = (v || '').trim();
    if (next !== (value || '')) onChange(next || null);
  };
  return (
    <Autocomplete
      freeSolo
      options={categories}
      inputValue={input}
      onInputChange={(_, v) => setInput(v)}
      onChange={(_, v) => commit(v)}
      onBlur={() => commit(input)}
      renderInput={(params) => (
        <TextField {...params} label="Category" placeholder="e.g. Weddings, Portraits"
          helperText="Visitors can filter the landing page by category" />
      )}
    />
  );
};

const PresentationCard = ({ gallery, onChange }) => (
  <SectionCard icon={<Style />} title="Presentation" subtitle="How this gallery is featured on the site">
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <CategoryField value={gallery.category} onChange={(v) => onChange('category', v)} />
      <TextField select fullWidth label="Display theme" value={gallery.display_theme || ''}
        onChange={(e) => onChange('display_theme', e.target.value || null)}
        slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
        helperText="Override the organization's look for this gallery only">
        <MenuItem value="">Organization default</MenuItem>
        {Object.values(SITE_THEMES).map((t) => <MenuItem key={t.id} value={t.id}>{t.label}</MenuItem>)}
      </TextField>
    </Box>
    <Box sx={{ mt: 1 }}>
      <SwitchRow icon={<Star />} label="Featured" description="Highlighted on the landing page and banner"
        checked={gallery.is_featured} onChange={(v) => onChange('is_featured', v)} />
      <SwitchRow icon={<LockOpen />} label="Show cover on lock screen"
        description="Visitors see the cover photo while entering a password or email"
        checked={gallery.lock_cover} onChange={(v) => onChange('lock_cover', v)} />
    </Box>
  </SectionCard>
);

const DisplayCard = ({ gallery, onChange, onArrange }) => (
  <SectionCard icon={<Tune />} title="Display" subtitle="How photos appear on the public page">
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <FieldLabel>Thumbnail aspect ratio</FieldLabel>
        <OptionTiles ariaLabel="Aspect ratio" options={ASPECT_OPTIONS} value={gallery.thumbnail_aspect_ratio || '4x5'} onChange={(v) => onChange('thumbnail_aspect_ratio', v)} />
      </Box>
      <Box>
        <FieldLabel>Hover effect</FieldLabel>
        <OptionTiles ariaLabel="Hover effect" options={HOVER_OPTIONS} value={gallery.hover_animation || 'crossfade'} onChange={(v) => onChange('hover_animation', v)} />
      </Box>
      <Grid container spacing={{ xs: 3, sm: 2 }} alignItems="flex-start">
        <Grid size={{ xs: 12, sm: 6 }}>
          <SortField gallery={gallery} options={SORT_OPTIONS} onChange={onChange} onArrange={onArrange} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <SliderField label="Thumbnail quality" value={gallery.thumbnail_quality ?? 85} min={1} max={100}
            onChange={(_, v) => onChange('thumbnail_quality', v)} hint="Existing thumbnails are rebuilt automatically" />
        </Grid>
      </Grid>
    </Box>
  </SectionCard>
);

const AccessCard = ({ gallery, onChange, onOpenActivity }) => (
  <SectionCard icon={<Shield />} title="Privacy & access" subtitle="Who can see this gallery" flush>
    <SwitchRow icon={<Public />} label="Public" description="Listed on the home page and viewable by anyone"
      checked={gallery.is_public} onChange={(v) => onChange('is_public', v)} />
    {!gallery.is_public && (
      <Box sx={{ py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
        <DebouncedTextField
          fullWidth
          size="small"
          type="password"
          label="Gallery Password"
          value={gallery.password || ''}
          onChange={(v) => onChange('password', v)}
          placeholder={gallery.password_hash ? 'Leave empty to keep current' : 'Set a password'}
        />
      </Box>
    )}
    <SwitchRow icon={<AlternateEmail />} label="Collect emails" description="Ask visitors for an email before viewing"
      checked={gallery.collect_emails} onChange={(v) => onChange('collect_emails', v)} />
    {gallery.collect_emails && onOpenActivity && (
      <Box sx={{ pb: 1.5 }}>
        <Button size="small" startIcon={<Insights />} endIcon={<ArrowForward />} onClick={onOpenActivity}>
          View visitor activity
        </Button>
      </Box>
    )}
  </SectionCard>
);

const DeliveryCard = ({ gallery, onChange }) => (
  <SectionCard icon={<Download />} title="Delivery" subtitle="What visitors can take with them" flush>
    <SwitchRow icon={<Download />} label="Allow download" description="Visitors can download photos"
      checked={gallery.allow_download} onChange={(v) => onChange('allow_download', v)} />
    <SwitchRow icon={<PhotoSizeSelectLarge />} label="Thumbnail only" description="Visitors never get full resolution files"
      checked={gallery.thumbnail_only} onChange={(v) => onChange('thumbnail_only', v)} />
  </SectionCard>
);

const MaintenanceCard = ({ gallery }) => {
  const [dialog, setDialog] = useState(null);
  const hasPhotos = (gallery.images || []).length > 0;
  return (
    <SectionCard icon={<Build />} title="Maintenance" subtitle="Cached thumbnails and watermarked copies">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <RebuildNotice galleryId={gallery.id}
          idleText="Changing thumbnail quality or watermarks rebuilds existing photos automatically." />
        {hasPhotos && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Button variant="outlined" startIcon={<Refresh />} onClick={() => setDialog('thumbnails')} fullWidth
              sx={{ justifyContent: 'flex-start' }}>Rebuild thumbnails</Button>
            {gallery.watermark_enabled && (
              <Button variant="outlined" startIcon={<BrandingWatermark />} onClick={() => setDialog('watermarks')} fullWidth
                sx={{ justifyContent: 'flex-start' }}>Rebuild watermarks</Button>
            )}
          </Box>
        )}
      </Box>
      <RebuildDialog open={!!dialog} what={dialog || 'thumbnails'} onClose={() => setDialog(null)} gallery={gallery} />
    </SectionCard>
  );
};

const SettingsPanel = memo(({ gallery, onChange, onCopyLink, onError, onToast, onOpenActivity, onArrange }) => (
  <Grid container spacing={{ xs: 2, sm: 2.5 }}>
    <Grid size={{ xs: 12, md: 7 }} sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 2.5 } }}>
      <GeneralCard gallery={gallery} onChange={onChange} onCopyLink={onCopyLink} />
      <SectionCard icon={<Groups />} title="Credits" subtitle="People who worked on this gallery">
        <CreditsEditor credits={gallery.credits || []} onChange={(v) => onChange('credits', v)} />
      </SectionCard>
      <DisplayCard gallery={gallery} onChange={onChange} onArrange={onArrange} />
    </Grid>
    <Grid size={{ xs: 12, md: 5 }} sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 2.5 } }}>
      <PresentationCard gallery={gallery} onChange={onChange} />
      <AccessCard gallery={gallery} onChange={onChange} onOpenActivity={onOpenActivity} />
      <DeliveryCard gallery={gallery} onChange={onChange} />
      <MaintenanceCard gallery={gallery} onError={onError} onToast={onToast} />
      <MoveGalleryCard gallery={gallery} />
    </Grid>
  </Grid>
));

export default SettingsPanel;
