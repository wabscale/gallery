import { useState, memo } from 'react';
import { Box, Grid, Alert, Button, Typography, Dialog, DialogTitle, DialogContent, DialogActions, Skeleton, Tooltip } from '@mui/material';
import { Favorite, TipsAndUpdates, Groups, Refresh, PeopleAlt } from '@mui/icons-material';
import { ListShell, EmptyState } from '../../common/DataList';
import { SectionCard, SwitchRow, DebouncedTextField } from '../fields';
import ShareLinkCard from './ShareLinkCard';
import SelectionCard from './SelectionCard';
import { sharedPicks, proofThumb } from './useProofing';

const parseLimit = (value) => {
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const SettingsCard = ({ gallery, onChange }) => (
  <SectionCard icon={<Favorite />} title="Favorites" subtitle="What clients can do with the gallery">
    <SwitchRow icon={<Favorite />} label="Client proofing" description="Visitors can heart photos and send you their picks"
      checked={gallery.proofing_enabled} onChange={(v) => onChange('proofing_enabled', v)} />
    <Box sx={{ pt: 2, pb: 1 }}>
      <DebouncedTextField
        fullWidth size="small" type="number" label="Selection limit"
        value={gallery.proofing_limit ?? ''}
        onChange={(v) => onChange('proofing_limit', parseLimit(v))}
        placeholder="Unlimited"
        helperText="Cap how many photos a client can choose, e.g. the number in their package"
        slotProps={{ htmlInput: { min: 1 } }}
        disabled={!gallery.proofing_enabled}
      />
    </Box>
  </SectionCard>
);

// Nudges the photographer toward protecting unpaid proofs.
const ProtectionTip = ({ gallery, onChange }) => {
  if (gallery.watermark_enabled && gallery.thumbnail_only) return null;
  return (
    <Alert severity="info" icon={<TipsAndUpdates />} sx={{ alignItems: 'flex-start' }}>
      <Typography variant="body2" fontWeight={600}>Protect your proofs</Typography>
      <Typography variant="body2" sx={{ mb: 1 }}>
        Watermarked, thumbnail-only previews let clients choose without receiving finished files.
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        {!gallery.watermark_enabled && <Button size="small" variant="outlined" onClick={() => onChange('watermark_enabled', true)}>Turn on watermark</Button>}
        {!gallery.thumbnail_only && <Button size="small" variant="outlined" onClick={() => onChange('thumbnail_only', true)}>Thumbnail only</Button>}
      </Box>
    </Alert>
  );
};

const SharedPicks = ({ galleryId, selections }) => {
  const shared = sharedPicks(selections);
  if (selections.length < 2 || !shared.length) return null;
  return (
    <SectionCard dense icon={<PeopleAlt />} title="Picked by more than one client" subtitle={`${shared.length} ${shared.length === 1 ? 'photo' : 'photos'} in common`}>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', gap: 1 }}>
        {shared.slice(0, 24).map((p) => (
          <Tooltip key={p.image_id} title={`${p.filename}: ${p.clients.join(', ')}`}>
            <Box sx={{ position: 'relative', aspectRatio: '1', borderRadius: 1, overflow: 'hidden' }}>
              <Box component="img" src={proofThumb(galleryId, p.image_id)} alt={p.filename} loading="lazy" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              <Box sx={{ position: 'absolute', top: 4, left: 4, px: 0.75, borderRadius: 1, fontSize: '0.7rem', fontWeight: 700, color: '#fff', bgcolor: 'rgba(0,0,0,0.65)' }}>
                {p.clients.length}x
              </Box>
            </Box>
          </Tooltip>
        ))}
      </Box>
    </SectionCard>
  );
};

const DeleteSelectionDialog = ({ selection, onClose, onConfirm }) => (
  <Dialog open={!!selection} onClose={onClose} maxWidth="xs" fullWidth>
    <DialogTitle>Delete selection</DialogTitle>
    <DialogContent>
      <Typography variant="body2" color="text.secondary">
        Remove {selection?.client_name}'s {selection?.favorites.length} favorites? They can start a new selection from the gallery.
      </Typography>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose}>Cancel</Button>
      <Button color="error" variant="contained" onClick={() => onConfirm(selection)}>Delete</Button>
    </DialogActions>
  </Dialog>
);

const Selections = ({ gallery, proofing, onToast, onError }) => {
  const [deleteTarget, setDeleteTarget] = useState(null);
  const { selections } = proofing;
  const act = (fn, message) => async (selection) => {
    try {
      await fn(selection);
      onToast(message);
    } catch (err) {
      onError(err.response?.data?.error || 'Action failed');
    }
    setDeleteTarget(null);
  };

  if (!selections) return <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{[0, 1].map((i) => <Skeleton key={i} variant="rounded" height={180} />)}</Box>;
  if (!selections.length) {
    return (
      <ListShell>
        <EmptyState icon={<Groups />} title="No client picks yet"
          subtitle={gallery.proofing_enabled ? 'Send the client link. Selections appear here as clients heart photos.' : 'Turn on client proofing so visitors can pick favorites.'} />
      </ListShell>
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <SharedPicks galleryId={gallery.id} selections={selections} />
      {selections.map((s) => (
        <SelectionCard key={s.id} galleryId={gallery.id} selection={s} onToast={onToast}
          onReopen={act(proofing.reopen, `${s.client_name} can edit their picks again`)} onDelete={setDeleteTarget} />
      ))}
      <DeleteSelectionDialog selection={deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={act(proofing.remove, 'Selection deleted')} />
    </Box>
  );
};

const ProofingPanel = memo(({ gallery, proofing, onChange, onPatch, onToast, onError }) => (
  <Grid container spacing={{ xs: 2, sm: 2.5 }}>
    <Grid size={{ xs: 12, md: 5 }} sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 2.5 } }}>
      <ShareLinkCard gallery={gallery} onPatch={onPatch} onToast={onToast} onError={onError} />
      <SettingsCard gallery={gallery} onChange={onChange} />
      <ProtectionTip gallery={gallery} onChange={onChange} />
    </Grid>
    <Grid size={{ xs: 12, md: 7 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
        <Typography variant="subtitle1" fontWeight={700}>
          Client selections{proofing.selections ? ` (${proofing.selections.length})` : ''}
        </Typography>
        <Button size="small" startIcon={<Refresh />} onClick={proofing.reload}>Refresh</Button>
      </Box>
      {proofing.error && <Alert severity="error" sx={{ mb: 2 }}>{proofing.error}</Alert>}
      <Selections gallery={gallery} proofing={proofing} onToast={onToast} onError={onError} />
    </Grid>
  </Grid>
));

export default ProofingPanel;
