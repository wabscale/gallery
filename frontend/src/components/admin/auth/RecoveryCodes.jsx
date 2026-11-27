import { useState } from 'react';
import { Box, Button, Checkbox, FormControlLabel, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ContentCopy, Download, Check } from '@mui/icons-material';

const downloadCodes = (codes, label) => {
  const text = `Recovery codes for ${label}\nEach code can be used once.\n\n${codes.join('\n')}\n`;
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'recovery-codes.txt' });
  a.click();
  URL.revokeObjectURL(url);
};

// Codes shown once, with copy/download and an explicit "saved" confirmation.
const RecoveryCodes = ({ codes, label, onDone, doneLabel = 'Continue' }) => {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(codes.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Box>
      <Box sx={{
        display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1, p: 2, borderRadius: 2,
        bgcolor: (t) => alpha(t.palette.text.primary, 0.04), border: '1px dashed', borderColor: 'divider',
      }}>
        {codes.map((code) => (
          <Typography key={code} sx={{ fontFamily: 'monospace', fontSize: '1rem', letterSpacing: '0.08em', textAlign: 'center', py: 0.5 }}>
            {code}
          </Typography>
        ))}
      </Box>
      <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
        <Button fullWidth variant="outlined" startIcon={copied ? <Check /> : <ContentCopy />} onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </Button>
        <Button fullWidth variant="outlined" startIcon={<Download />} onClick={() => downloadCodes(codes, label)}>Download</Button>
      </Box>
      <FormControlLabel sx={{ mt: 2 }} control={<Checkbox checked={saved} onChange={(e) => setSaved(e.target.checked)} />}
        label={<Typography variant="body2">I saved these codes somewhere safe</Typography>} />
      <Button fullWidth variant="contained" size="large" disabled={!saved} onClick={onDone} sx={{ mt: 1.5, py: 1.25 }}>
        {doneLabel}
      </Button>
    </Box>
  );
};

export default RecoveryCodes;
