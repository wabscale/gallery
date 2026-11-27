import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Typography, Skeleton } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Visibility } from '@mui/icons-material';
import { useMeasure } from '../charts/useMeasure';
import { PREVIEW_THEME_MESSAGE, PREVIEW_READY_MESSAGE } from '../../../site/SiteContext';
import { getThemeSpec } from '../../../site/themes';

// The site renders at a desktop width inside the iframe and is scaled to fit.
const VIRTUAL_WIDTH = 1280;
const VIRTUAL_HEIGHT = 820;

const useThemeMessenger = (frameRef, themeId, accent) => {
  const send = useCallback(() => {
    frameRef.current?.contentWindow?.postMessage(
      { type: PREVIEW_THEME_MESSAGE, theme: themeId, accent: accent || null }, window.location.origin);
  }, [frameRef, themeId, accent]);

  useEffect(() => { send(); }, [send]);

  // The site announces itself once its listener is ready (after any reload).
  useEffect(() => {
    const onReady = (event) => {
      if (event.origin === window.location.origin && event.data?.type === PREVIEW_READY_MESSAGE) send();
    };
    window.addEventListener('message', onReady);
    return () => window.removeEventListener('message', onReady);
  }, [send]);
};

const Badge = ({ spec, hovering }) => (
  <Box sx={{
    position: 'absolute', top: 10, left: 10, zIndex: 1, display: 'flex', alignItems: 'center', gap: 0.75, px: 1.25, py: 0.5,
    borderRadius: 5, fontSize: '0.72rem', fontWeight: 700, color: '#fff', bgcolor: 'rgba(10,10,15,0.72)', backdropFilter: 'blur(8px)',
    border: '1px solid rgba(255,255,255,0.12)', pointerEvents: 'none',
  }}>
    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: spec.accent, boxShadow: `0 0 8px ${spec.accent}` }} />
    {hovering ? `Previewing ${spec.label}` : `${spec.label} (current)`}
  </Box>
);

// Live, scaled-down copy of an organization's landing page that re-themes
// instantly as the admin hovers theme choices.
const LivePreview = ({ slug, themeId, accent, hovering, note, height = VIRTUAL_HEIGHT }) => {
  const frameRef = useRef(null);
  const [boxRef, width] = useMeasure();
  const [loaded, setLoaded] = useState(false);
  const scale = width ? width / VIRTUAL_WIDTH : 0;
  const spec = getThemeSpec(themeId);
  useThemeMessenger(frameRef, themeId, accent);

  return (
    <Box>
      <Box ref={boxRef} sx={{
        position: 'relative', height: height * scale || 320, borderRadius: 2.5, overflow: 'hidden',
        border: '1px solid', borderColor: hovering ? 'primary.main' : 'divider', bgcolor: spec.background,
        boxShadow: (t) => (hovering ? `0 0 0 4px ${alpha(t.palette.primary.main, 0.15)}` : '0 12px 40px rgba(0,0,0,0.25)'),
        transition: 'border-color 0.2s, box-shadow 0.2s, background-color 0.3s',
      }}>
        <Badge spec={spec} hovering={hovering} />
        {!loaded && <Skeleton variant="rectangular" sx={{ position: 'absolute', inset: 0, height: '100%' }} />}
        {width > 0 && (
          <Box component="iframe" ref={frameRef} title="Live site preview" src={`/o/${slug}/?preview=1`}
            onLoad={() => setLoaded(true)} tabIndex={-1}
            sx={{ position: 'absolute', top: 0, left: 0, width: VIRTUAL_WIDTH, height: VIRTUAL_HEIGHT, border: 0,
              transform: `scale(${scale})`, transformOrigin: '0 0', opacity: loaded ? 1 : 0, transition: 'opacity 0.3s' }} />
        )}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.25, color: 'text.secondary' }}>
        <Visibility sx={{ fontSize: 16 }} />
        <Typography variant="caption">{note || 'Hover a theme to preview it on your site. Click to apply. You can scroll inside the preview.'}</Typography>
      </Box>
    </Box>
  );
};

export default LivePreview;
