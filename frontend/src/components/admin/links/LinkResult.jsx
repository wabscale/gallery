import { useEffect, useState } from 'react';
import { Alert, Box, Button, InputAdornment, IconButton, TextField, Tooltip, Typography } from '@mui/material';
import { ContentCopy, Check, MarkEmailRead } from '@mui/icons-material';
import { expiryText } from './linkFormat';

// Copies on show; browsers may refuse without a click, then the button works.
const useCopy = (text) => {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false));
  useEffect(() => {
    navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false));
  }, [text]);
  return { copied, copy };
};

const CopyField = ({ url }) => {
  const { copied, copy } = useCopy(url);
  return (
    <TextField fullWidth value={url} label={copied ? 'Copied to your clipboard' : 'Setup link'} color={copied ? 'success' : 'primary'} focused
      slotProps={{ input: { readOnly: true, sx: { fontFamily: 'monospace', fontSize: '0.8rem' },
        endAdornment: (
          <InputAdornment position="end">
            <Tooltip title={copied ? 'Copied' : 'Copy link'}>
              <IconButton edge="end" onClick={copy} aria-label="Copy setup link" color={copied ? 'success' : 'default'}>
                {copied ? <Check fontSize="small" /> : <ContentCopy fontSize="small" />}
              </IconButton>
            </Tooltip>
          </InputAdornment>
        ) } }}
      onFocus={(e) => e.target.select()} />
  );
};

// The one-time view of a new setup link (only its hash is kept server-side).
const LinkResult = ({ link, url, onDone }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
    <Alert severity="success" icon={link.emailed ? <MarkEmailRead /> : undefined}>
      {link.emailed ? `Emailed to ${link.email}. ` : `Send this to ${link.email}. `}
      It works once and expires {expiryText(link.expires_at)}.
    </Alert>
    <CopyField url={url} />
    <Typography variant="caption" color="text.secondary">
      {link.purpose === 'reset'
        ? 'They choose a new password and set up two-factor again; their current sessions end when they use it.'
        : 'They choose a username and password, then set up two-factor sign-in.'}
      {' '}This link is shown only now. You can always make a new one.
    </Typography>
    {onDone && <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}><Button variant="contained" onClick={onDone}>Done</Button></Box>}
  </Box>
);

export default LinkResult;
