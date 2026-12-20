import { useState } from 'react';
import { Box, Button, Collapse, Typography, ButtonBase, Alert } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ExpandMore, TuneRounded, AddLinkRounded, AutoAwesomeRounded } from '@mui/icons-material';
import { SectionCard, InstagramField, IntervalSelect } from './shared';
import HowItWorks from './HowItWorks';
import FolderPreview, { useFolderPreview } from './FolderPreview';
import GalleryDefaultsEditor, { DefaultsSummary, defaultsPayload } from './GalleryDefaultsEditor';
import { plural } from './syncFormat';

const DefaultsToggle = ({ open, onToggle, draft }) => (
  <ButtonBase onClick={onToggle} aria-expanded={open} sx={{
    width: '100%', justifyContent: 'flex-start', gap: 1.5, p: 1.5, borderRadius: 2, textAlign: 'left',
    border: '1px solid', borderColor: 'divider', transition: 'border-color .2s',
    '@media (hover: hover)': { '&:hover': { borderColor: 'primary.main' } },
  }}>
    <TuneRounded color="primary" />
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="body2" fontWeight={700}>Gallery defaults</Typography>
      <Box sx={{ mt: 0.5 }}><DefaultsSummary value={draft} dense /></Box>
    </Box>
    <ExpandMore sx={{ transition: 'transform .25s', transform: open ? 'rotate(180deg)' : 'none', color: 'text.secondary' }} />
  </ButtonBase>
);

const connectLabel = (busy, preview) => {
  if (busy) return 'Connecting...';
  const count = preview?.folders.filter((f) => !f.ignored).length;
  return preview && count ? `Connect and import ${plural(count, 'folder')}` : 'Connect folder';
};

// First-time setup: explain, pick the folder, set defaults, connect.
const ConnectView = ({ data, actions, busy, canManage }) => {
  const [url, setUrl] = useState('');
  const [instagram, setInstagram] = useState(data.photographer_instagram || '');
  const [interval, setCheckEvery] = useState(15);
  const [draft, setDraft] = useState(data.gallery_defaults);
  const [showDefaults, setShowDefaults] = useState(false);
  const preview = useFolderPreview(url);

  const connect = () => actions.connect({
    url, interval_minutes: interval, photographer_instagram: instagram, gallery_defaults: defaultsPayload(draft),
  }).catch(() => {});

  return (
    <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '1.05fr 1fr' }, alignItems: 'start' }}>
      <SectionCard sx={{
        background: (t) => `radial-gradient(120% 80% at 0% 0%, ${alpha(t.palette.primary.main, 0.12)}, transparent 60%)`,
      }} contentSx={{ p: { xs: 2.5, sm: 3.5 } }}>
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, color: 'primary.main', mb: 1.5 }}>
          <AutoAwesomeRounded sx={{ fontSize: 18 }} />
          <Typography variant="overline" sx={{ letterSpacing: '0.12em', lineHeight: 1 }}>Hands-free imports</Typography>
        </Box>
        <Typography variant="h5" sx={{ mb: 1 }}>Turn one Drive folder into all your galleries</Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Connect a folder of client folders. We watch it and keep your galleries in step, so delivering a shoot is just dropping a folder into Drive.
        </Typography>
        <HowItWorks />
      </SectionCard>
      {canManage ? (
        <SectionCard icon={<AddLinkRounded />} title="Connect your folder" subtitle="The first import starts right away">
          <Box sx={{ display: 'grid', gap: 2.5 }}>
            <FolderPreview url={url} onUrl={setUrl} state={preview} />
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              <InstagramField value={instagram} onChange={setInstagram} />
              <IntervalSelect value={interval} intervals={data.intervals} onChange={setCheckEvery} />
            </Box>
            <DefaultsToggle open={showDefaults} onToggle={() => setShowDefaults((v) => !v)} draft={draft} />
            <Collapse in={showDefaults} unmountOnExit>
              <GalleryDefaultsEditor value={draft} onChange={setDraft} />
            </Collapse>
            <Button variant="contained" size="large" onClick={connect} disabled={!data.drive_enabled || busy === 'connect' || preview.status !== 'ready'}>
              {connectLabel(busy === 'connect', preview.preview)}
            </Button>
          </Box>
        </SectionCard>
      ) : (
        <Alert severity="info">An organization admin can connect a Google Drive folder here.</Alert>
      )}
    </Box>
  );
};

export default ConnectView;
