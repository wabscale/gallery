import { Box, Typography, Button, LinearProgress, Alert, Link, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Download, CheckCircle, ArrowBack } from '@mui/icons-material';
import { useSite } from '../SiteContext';

const InstagramIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
    <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="2" />
    <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="2" />
    <circle cx="17.5" cy="6.5" r="1.5" fill="currentColor" />
  </svg>
);

const Credits = ({ credits }) => credits.map((credit) => (
  <Link key={credit.id} href={`https://instagram.com/${credit.instagram}`} target="_blank" rel="noopener noreferrer"
    underline="hover" color="text.secondary" variant="body2" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
    <InstagramIcon />
    <span>{credit.role} @{credit.instagram}</span>
  </Link>
));

const DOWNLOAD_LABELS = {
  idle: 'Download all',
  requesting: 'Starting...',
  processing: 'Preparing ZIP...',
  ready: 'Download started',
  error: 'Try again',
};

const DownloadButton = ({ download }) => {
  const busy = download.status === 'requesting' || download.status === 'processing';
  return (
    <Box sx={{ minWidth: { sm: 200 }, flexShrink: 0 }}>
      <Button
        fullWidth variant="contained" size="large" onClick={download.start} disabled={busy}
        startIcon={download.status === 'ready' ? <CheckCircle /> : <Download />}
        sx={{ whiteSpace: 'nowrap', position: 'relative', overflow: 'hidden' }}
      >
        {download.status === 'processing' && download.progress > 0 ? `Preparing ZIP ${download.progress}%` : DOWNLOAD_LABELS[download.status]}
        {busy && (
          <LinearProgress variant={download.progress > 0 ? 'determinate' : 'indeterminate'} value={download.progress}
            sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, bgcolor: 'transparent' }} color="inherit" />
        )}
      </Button>
      {download.status === 'processing' && (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.75, textAlign: 'center' }}>
          Large galleries can take a minute
        </Typography>
      )}
    </Box>
  );
};

const metaLine = (gallery) => [
  gallery.category,
  `${gallery.image_count} ${gallery.image_count === 1 ? 'photo' : 'photos'}`,
].filter(Boolean).join('  ·  ');

const GalleryHeader = ({ gallery, download }) => {
  const theme = useTheme();
  const { link } = useSite();
  const centered = theme.site.header === 'centered';
  const credits = gallery.credits || [];

  return (
    <Box component="header" sx={{ mb: { xs: 3, sm: 5 } }}>
      <Link href={link('/')} underline="hover" color="text.secondary" variant="body2"
        sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mb: { xs: 2, sm: 3 } }}>
        <ArrowBack sx={{ fontSize: 16 }} /> All galleries
      </Link>
      <Box sx={{
        display: 'flex', flexDirection: { xs: 'column', md: centered ? 'column' : 'row' }, gap: { xs: 2.5, md: centered ? 3 : 4 },
        alignItems: centered ? 'center' : { xs: 'stretch', md: 'flex-end' }, justifyContent: 'space-between', textAlign: centered ? 'center' : 'left',
      }}>
        <Box sx={{ minWidth: 0, maxWidth: centered ? 820 : 900 }}>
          <Typography variant="overline" color="primary" component="div" sx={{ mb: 0.5 }}>{metaLine(gallery)}</Typography>
          <Typography variant="h2" component="h1" sx={{
            fontSize: theme.site.style === 'cinema' ? { xs: '3rem', sm: '4.5rem', md: '5.5rem' } : { xs: '2.2rem', sm: '3rem', md: '3.6rem' },
            lineHeight: 1.02, overflowWrap: 'anywhere',
            ...(theme.site.card === 'glow' && { textShadow: `0 0 28px ${alpha(theme.palette.primary.main, 0.35)}` }),
          }}>
            {gallery.name}
          </Typography>
          {gallery.description && (
            <Typography variant="body1" color="text.secondary" sx={{ mt: 2, whiteSpace: 'pre-line', maxWidth: 680, mx: centered ? 'auto' : 0, lineHeight: 1.7 }}>
              {gallery.description}
            </Typography>
          )}
          {credits.length > 0 && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mt: 2, justifyContent: centered ? 'center' : 'flex-start' }}>
              <Credits credits={credits} />
            </Box>
          )}
        </Box>
        {gallery.allow_download && <DownloadButton download={download} />}
      </Box>
      {download.error && <Alert severity="error" onClose={download.reset} sx={{ mt: 2 }}>{download.error}</Alert>}
    </Box>
  );
};

export default GalleryHeader;
