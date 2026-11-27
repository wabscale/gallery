import { useState } from 'react';
import { Box, Grid, Typography, Button, Alert, CircularProgress } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Upload, DeleteOutline, Image as ImageIcon, Tab as TabIcon, Portrait } from '@mui/icons-material';
import { platformAPI } from '../../../../services/api';
import { SectionCard } from '../../details/fields';
import { errorText } from '../shared';

const ASSETS = [
  { kind: 'logo', title: 'Logo', icon: <ImageIcon />, accept: '.png,.jpg,.jpeg,.webp,.svg', hint: 'PNG with transparency or SVG works best. Shown in the site header and admin.', aspect: '2 / 1' },
  { kind: 'favicon', title: 'Favicon', icon: <TabIcon />, accept: '.png,.jpg,.jpeg,.ico', hint: 'Square image; converted to a multi-size ICO.', aspect: '1 / 1' },
  { kind: 'portrait', title: 'Portrait', icon: <Portrait />, accept: '.png,.jpg,.jpeg,.webp', hint: 'Used in the About section of portfolio sites.', aspect: '4 / 5' },
];

// Checkerboard so transparent logos stay visible in both admin themes.
const checker = (t) => {
  const c = alpha(t.palette.text.primary, 0.06);
  return `conic-gradient(${c} 25%, transparent 0 50%, ${c} 0 75%, transparent 0) 0 0 / 16px 16px`;
};

const AssetCard = ({ asset, url, onUpload, onRemove, busy }) => (
  <SectionCard icon={asset.icon} title={asset.title} subtitle={asset.hint}>
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box sx={{
        aspectRatio: asset.aspect, maxHeight: 200, borderRadius: 2, border: '1px dashed', borderColor: 'divider',
        display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', background: checker, position: 'relative',
      }}>
        {busy ? <CircularProgress size={24} /> : url ? (
          <Box component="img" src={url} alt={`${asset.title} preview`}
            sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: asset.kind === 'portrait' ? 'cover' : 'contain', width: asset.kind === 'portrait' ? '100%' : 'auto', height: asset.kind === 'portrait' ? '100%' : 'auto', p: asset.kind === 'portrait' ? 0 : 2 }} />
        ) : <Typography variant="body2" color="text.disabled">Not set</Typography>}
      </Box>
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button component="label" variant="outlined" startIcon={<Upload />} fullWidth disabled={busy}>
          {url ? 'Replace' : 'Upload'}
          <input type="file" hidden accept={asset.accept} onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) onUpload(f); }} />
        </Button>
        {url && <Button color="error" startIcon={<DeleteOutline />} onClick={onRemove} disabled={busy}>Remove</Button>}
      </Box>
    </Box>
  </SectionCard>
);

const BrandingTab = ({ org, onReload }) => {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const urls = { logo: org.logo_url, favicon: org.favicon_url, portrait: org.portrait_url };

  const run = async (kind, request) => {
    setBusy(kind);
    setError('');
    try {
      await request();
      await onReload();
    } catch (err) {
      setError(errorText(err, 'Upload failed'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Organization admins can also manage these from their Site & branding page.
      </Typography>
      <Grid container spacing={2.5}>
        {ASSETS.map((asset) => (
          <Grid key={asset.kind} size={{ xs: 12, md: 4 }}>
            <AssetCard asset={asset} url={urls[asset.kind]} busy={busy === asset.kind}
              onUpload={(file) => run(asset.kind, () => platformAPI.uploadAsset(org.id, asset.kind, file))}
              onRemove={() => run(asset.kind, () => platformAPI.deleteAsset(org.id, asset.kind))} />
          </Grid>
        ))}
      </Grid>
    </Box>
  );
};

export default BrandingTab;
