import { Box, Typography, Button } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { FavoriteBorder, CheckCircle } from '@mui/icons-material';
import { formatDate } from '../../../components/admin/common/format';

// Explains proofing at the top of the gallery, or confirms a sent selection.
const ProofingIntro = ({ proofing }) => {
  const { submitted, selection, limit } = proofing;
  return (
    <Box sx={{
      display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, gap: 2, p: { xs: 2, sm: 2.5 }, mb: { xs: 3, sm: 4 },
      borderRadius: (t) => `${Math.min(t.site.radius, 16)}px`, border: '1px solid',
      borderColor: (t) => alpha(t.palette.primary.main, 0.3), bgcolor: (t) => alpha(t.palette.primary.main, 0.06),
    }}>
      <Box sx={{ display: 'flex', p: 1.25, borderRadius: '50%', color: submitted ? 'success.main' : '#ff4d6d', bgcolor: (t) => alpha(t.palette.background.paper, 0.7) }}>
        {submitted ? <CheckCircle /> : <FavoriteBorder />}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="subtitle1" fontWeight={700}>
          {submitted ? 'Your selection has been sent' : 'Choose your favorites'}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {submitted
            ? `Sent ${formatDate(selection.submitted_at)}. Your photographer will take it from here. Contact them if you want to make changes.`
            : `Tap the heart on the photos you love, then submit your selection.${limit ? ` You can pick up to ${limit}.` : ''} These are watermarked previews.`}
        </Typography>
      </Box>
      {!submitted && !selection && (
        <Button variant="outlined" onClick={proofing.openIdentity} sx={{ flexShrink: 0, display: { xs: 'none', sm: 'inline-flex' } }}>Get started</Button>
      )}
    </Box>
  );
};

export default ProofingIntro;
