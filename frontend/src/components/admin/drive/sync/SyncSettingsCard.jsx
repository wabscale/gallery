import { useEffect, useMemo, useState } from 'react';
import { Box, Button, Divider, Slide, Paper, Typography } from '@mui/material';
import { TuneRounded } from '@mui/icons-material';
import { SectionCard, InstagramField, IntervalSelect } from './shared';
import GalleryDefaultsEditor, { defaultsPayload } from './GalleryDefaultsEditor';

const fromData = (data) => ({
  instagram: data.photographer_instagram || '',
  interval: data.source?.interval_minutes || 15,
  defaults: data.gallery_defaults,
});

// Instagram, schedule and gallery defaults, saved together.
const useSettingsDraft = (data) => {
  const saved = useMemo(() => fromData(data), [data]);
  const [draft, setDraft] = useState(saved);
  const savedKey = JSON.stringify(saved);
  useEffect(() => { setDraft(JSON.parse(savedKey)); }, [savedKey]);
  const dirty = JSON.stringify(draft) !== savedKey;
  return { draft, setDraft, dirty, reset: () => setDraft(saved), loadSaved: (payload) => setDraft(fromData(payload)) };
};

const SaveBar = ({ show, saving, onSave, onReset }) => (
  <Slide direction="up" in={show} mountOnEnter unmountOnExit>
    <Paper elevation={8} sx={{
      position: 'sticky', bottom: { xs: 12, sm: 16 }, mt: 2, p: 1.25, pl: 2, borderRadius: 2.5, display: 'flex', alignItems: 'center', gap: 1,
      border: '1px solid', borderColor: 'primary.main', zIndex: 2,
    }}>
      <Typography variant="body2" fontWeight={600} sx={{ flex: 1 }}>Unsaved changes</Typography>
      <Button size="small" onClick={onReset} disabled={saving}>Discard</Button>
      <Button size="small" variant="contained" onClick={onSave} disabled={saving}>{saving ? 'Saving...' : 'Save'}</Button>
    </Paper>
  </Slide>
);

const SyncSettingsCard = ({ data, actions, busy, canManage }) => {
  const { draft, setDraft, dirty, reset, loadSaved } = useSettingsDraft(data);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const save = () => actions.update({
    photographer_instagram: draft.instagram, interval_minutes: draft.interval, gallery_defaults: defaultsPayload(draft.defaults),
  }).then(loadSaved).catch(() => {});

  return (
    <SectionCard icon={<TuneRounded />} title="Settings" subtitle={canManage ? 'For galleries this sync creates' : 'Only organization admins can change these'}
      sx={{ overflow: 'visible' }}>
      <Box sx={{ display: 'grid', gap: 2 }}>
        <InstagramField size="small" value={draft.instagram} disabled={!canManage} onChange={(v) => set({ instagram: v })} />
        <IntervalSelect size="small" value={draft.interval} intervals={data.intervals} disabled={!canManage} onChange={(v) => set({ interval: v })} />
      </Box>
      <Divider sx={{ my: 2.5 }} />
      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Gallery defaults</Typography>
      <GalleryDefaultsEditor value={draft.defaults} disabled={!canManage} onChange={(defaults) => set({ defaults })} />
      <SaveBar show={canManage && dirty} saving={busy === 'update'} onSave={save} onReset={reset} />
    </SectionCard>
  );
};

export default SyncSettingsCard;
