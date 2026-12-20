import { Grid, Box, InputAdornment } from '@mui/material';
import { Badge, Collections, ColorLens } from '@mui/icons-material';
import { SectionCard, DebouncedTextField } from '../details/fields';
import { getThemeSpec } from '../../../site/themes';
import AssetSlot from './AssetSlot';
import AccentPicker from './AccentPicker';

const IdentityCard = ({ org, editor }) => (
  <SectionCard icon={<Badge />} title="Identity" subtitle="How your organization is named across the site">
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <DebouncedTextField fullWidth label="Name" value={org.name} onChange={(v) => v.trim() && editor.setField('name', v)}
        helperText="Shown in the header, banner and browser tab" />
      <DebouncedTextField fullWidth label="Tagline" value={org.tagline || ''} onChange={(v) => editor.setField('tagline', v)}
        placeholder="Wedding and portrait photography in Boston" helperText="A short line under your name" />
      <DebouncedTextField fullWidth label="Contact email" type="email" value={org.contact_email || ''}
        onChange={(v) => editor.setField('contact_email', v)} helperText="Shown on the contact section when enabled" />
      <DebouncedTextField fullWidth label="Photographer Instagram" value={org.photographer_instagram || ''}
        onChange={(v) => editor.setField('photographer_instagram', v)} placeholder="yourhandle"
        slotProps={{ input: { startAdornment: <InputAdornment position="start">@</InputAdornment> } }}
        helperText="Credited as Photographer on every new gallery, including ones imported from Google Drive" />
      <DebouncedTextField fullWidth label="Browser tab title" value={org.settings.site_title}
        onChange={(v) => editor.setSetting('site_title', v)} placeholder={org.name} helperText="Defaults to the organization name" />
    </Box>
  </SectionCard>
);

const AssetsCard = ({ org, editor }) => (
  <SectionCard icon={<Collections />} title="Logo & images" subtitle="Uploads are saved right away">
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1.4fr 1fr 1fr' }, gap: 2.5 }}>
      <AssetSlot kind="logo" label="Logo" accept=".svg,.png,.jpg,.jpeg,.webp" url={org.logo_url} onChange={editor.setAsset} onError={editor.setError}
        hint="SVG or transparent PNG works best. Replaces the name in the header." />
      <AssetSlot kind="favicon" label="Favicon" shape="square" accept=".png,.jpg,.jpeg,.ico" url={org.favicon_url} onChange={editor.setAsset} onError={editor.setError}
        hint="Square image, converted to ICO automatically." />
      <AssetSlot kind="portrait" label="Portrait" shape="portrait" accept=".png,.jpg,.jpeg,.webp" url={org.portrait_url} onChange={editor.setAsset} onError={editor.setError}
        hint="Shown in the About section." />
    </Box>
  </SectionCard>
);

const BrandTab = ({ org, editor }) => (
  <Grid container spacing={{ xs: 2, sm: 2.5 }}>
    <Grid size={{ xs: 12, md: 6 }}><IdentityCard org={org} editor={editor} /></Grid>
    <Grid size={{ xs: 12, md: 6 }}>
      <SectionCard icon={<ColorLens />} title="Accent color" subtitle={`Theme default for ${getThemeSpec(org.theme).label} is ${getThemeSpec(org.theme).accent}`}>
        <AccentPicker value={org.accent_color} themeDefault={getThemeSpec(org.theme).accent} onChange={(v) => editor.setField('accent_color', v)} />
      </SectionCard>
    </Grid>
    <Grid size={{ xs: 12 }}><AssetsCard org={org} editor={editor} /></Grid>
  </Grid>
);

export default BrandTab;
