import { useState } from 'react';
import { Box, Button, TextField, InputAdornment, IconButton, Tooltip, FormControlLabel, Checkbox, Typography } from '@mui/material';
import { Link as LinkIcon, ContentCopy, Autorenew, LinkOff, AddLink } from '@mui/icons-material';
import { sharingAPI, absoluteUrl } from '../../../../services/api';
import { SectionCard } from '../fields';

const CreateLink = ({ gallery, onCreate, busy }) => {
  const [proofing, setProofing] = useState(true);
  const [watermark, setWatermark] = useState(!gallery.watermark_enabled);
  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        A private link opens this gallery without the password, so you can send a client their proofs
        while the gallery stays hidden from everyone else.
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column' }}>
        <FormControlLabel control={<Checkbox checked={proofing} onChange={(e) => setProofing(e.target.checked)} />}
          label="Let the client pick favorites" />
        {!gallery.watermark_enabled && (
          <FormControlLabel control={<Checkbox checked={watermark} onChange={(e) => setWatermark(e.target.checked)} />}
            label="Turn on the watermark for previews" />
        )}
      </Box>
      <Button variant="contained" startIcon={<AddLink />} disabled={busy} sx={{ mt: 1.5 }}
        onClick={() => onCreate({ enableProofing: proofing, enableWatermark: watermark })}>
        Create client link
      </Button>
    </Box>
  );
};

const ActiveLink = ({ url, onCopy, onRotate, onRevoke, busy }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
    <TextField
      fullWidth size="small" value={url} label="Client link"
      slotProps={{
        htmlInput: { readOnly: true, style: { fontFamily: 'monospace', fontSize: '0.82rem' }, onFocus: (e) => e.target.select() },
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <Tooltip title="Copy link"><IconButton size="small" onClick={onCopy} aria-label="Copy client link"><ContentCopy fontSize="small" /></IconButton></Tooltip>
            </InputAdornment>
          ),
        },
      }}
    />
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
      <Button variant="contained" startIcon={<ContentCopy />} onClick={onCopy}>Copy link</Button>
      <Button variant="outlined" startIcon={<Autorenew />} onClick={onRotate} disabled={busy}>New link</Button>
      <Button color="error" startIcon={<LinkOff />} onClick={onRevoke} disabled={busy}>Revoke</Button>
    </Box>
    <Typography variant="caption" color="text.secondary">
      A new link stops the old one from working. Clients who already opened the gallery stay signed in on their device.
    </Typography>
  </Box>
);

// Create, copy, rotate or revoke the private client link.
const ShareLinkCard = ({ gallery, onPatch, onToast, onError }) => {
  const [busy, setBusy] = useState(false);
  const run = async (action, toast) => {
    setBusy(true);
    try {
      const response = await action();
      onPatch(response.data);
      onToast(toast);
    } catch (err) {
      onError(err.response?.data?.error || 'Failed to update the client link');
    } finally {
      setBusy(false);
    }
  };
  const create = (options) => run(() => sharingAPI.createLink(gallery.id, options), 'Client link ready');
  const copy = async () => {
    await navigator.clipboard.writeText(absoluteUrl(gallery.share_url));
    onToast('Client link copied');
  };

  return (
    <SectionCard icon={<LinkIcon />} title="Client link" subtitle="Share proofs privately">
      {gallery.share_url ? (
        <ActiveLink url={absoluteUrl(gallery.share_url)} busy={busy} onCopy={copy}
          onRotate={() => run(() => sharingAPI.createLink(gallery.id), 'New link created; the old one no longer works')}
          onRevoke={() => run(() => sharingAPI.revokeLink(gallery.id), 'Client link revoked')} />
      ) : (
        <CreateLink gallery={gallery} onCreate={create} busy={busy} />
      )}
    </SectionCard>
  );
};

export default ShareLinkCard;
