import { Box, Typography, Button, LinearProgress, FormControlLabel, Switch, Paper, Slide } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Favorite, Send, CheckCircle } from '@mui/icons-material';

const countLabel = (count, limit) => (limit ? `${count} of ${limit} selected` : `${count} ${count === 1 ? 'photo' : 'photos'} selected`);

// Sticky bar at the bottom of a proofing gallery: progress, filter, review.
const SelectionBar = ({ proofing, favoritesOnly, onFavoritesOnly, onReview }) => {
  const { count, limit, submitted, selection } = proofing;
  return (
    <Slide direction="up" in={Boolean(selection)} mountOnEnter unmountOnExit>
      <Box sx={{ position: 'fixed', left: 0, right: 0, bottom: 'max(12px, env(safe-area-inset-bottom))', zIndex: 1100, display: 'flex', justifyContent: 'center', px: 1.5, pointerEvents: 'none' }}>
      <Paper elevation={0} sx={{
        pointerEvents: 'auto', width: '100%', maxWidth: 760,
        display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 2 }, px: { xs: 1.5, sm: 2.5 }, py: 1.25,
        borderRadius: (t) => `${Math.min(Math.max(t.site.radius, 8), 20)}px`, border: '1px solid', borderColor: 'divider',
        bgcolor: (t) => alpha(t.palette.background.paper, 0.88), backdropFilter: 'blur(16px)',
        boxShadow: '0 18px 50px rgba(0,0,0,0.28)',
      }}>
        <Box sx={{ display: 'flex', color: submitted ? 'success.main' : '#ff4d6d' }}>{submitted ? <CheckCircle /> : <Favorite />}</Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" fontWeight={700} noWrap>{submitted ? 'Selection sent' : countLabel(count, limit)}</Typography>
          {limit && !submitted ? (
            <LinearProgress variant="determinate" value={Math.min(100, (count / limit) * 100)} sx={{ mt: 0.75, height: 4, borderRadius: 2 }} />
          ) : (
            <Typography variant="caption" color="text.secondary" noWrap component="div">
              {submitted ? `${countLabel(count)} by ${selection.client_name}` : `Choosing as ${selection?.client_name}`}
            </Typography>
          )}
        </Box>
        <FormControlLabel
          control={<Switch size="small" checked={favoritesOnly} onChange={(e) => onFavoritesOnly(e.target.checked)} />}
          label={<Typography variant="caption" fontWeight={600}>Favorites only</Typography>}
          sx={{ mr: 0, display: { xs: 'none', sm: 'flex' } }}
        />
        <Button variant="contained" onClick={onReview} startIcon={submitted ? null : <Send />} disabled={!count && !submitted} sx={{ flexShrink: 0 }}>
          {submitted ? 'View picks' : 'Review'}
        </Button>
      </Paper>
      </Box>
    </Slide>
  );
};

export default SelectionBar;
