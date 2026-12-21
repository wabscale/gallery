import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Check, PriorityHigh, TravelExplore, CreateNewFolderOutlined, CloudDownloadOutlined, DoneAll } from '@mui/icons-material';

const ICONS = { scan: <TravelExplore />, galleries: <CreateNewFolderOutlined />, photos: <CloudDownloadOutlined />, ready: <DoneAll /> };
const COLOR = { done: 'success', active: 'primary', error: 'error', pending: 'primary' };
const NODE = 40;
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const nodeSx = (state) => (t) => {
  const c = t.palette[COLOR[state]].main;
  const lit = state !== 'pending';
  return {
    position: 'relative', zIndex: 1, width: NODE, height: NODE, flexShrink: 0, borderRadius: '50%',
    display: 'grid', placeItems: 'center', transition: 'all 0.4s ease',
    color: lit ? (state === 'active' ? c : t.palette.getContrastText(c)) : t.palette.text.disabled,
    bgcolor: state === 'active' ? alpha(c, 0.14) : lit ? c : t.palette.background.paper,
    border: '2px solid', borderColor: lit ? c : t.palette.divider,
    boxShadow: state === 'active' ? `0 0 0 4px ${alpha(c, 0.12)}, 0 0 18px ${alpha(c, 0.35)}` : 'none',
    '& svg': { fontSize: 20 },
    '&::after': state === 'active' ? {
      content: '""', position: 'absolute', inset: -2, borderRadius: '50%', border: `2px solid ${c}`,
      animation: 'stagePulse 1.8s ease-out infinite',
    } : {},
    '@keyframes stagePulse': { '0%': { transform: 'scale(1)', opacity: 0.8 }, '100%': { transform: 'scale(1.6)', opacity: 0 } },
    [REDUCED]: { '&::after': { animation: 'none', opacity: 0 }, transition: 'none' },
  };
};

const StageIcon = ({ stage }) => {
  if (stage.state === 'done') return <Check />;
  if (stage.state === 'error') return <PriorityHigh />;
  return stage.icon || ICONS[stage.key];
};

// The line between two nodes; fills with the progress of the stage it leaves.
const Connector = ({ stage }) => (
  <Box aria-hidden sx={{
    flex: { xs: 'none', sm: 1 }, position: 'relative', borderRadius: 2, overflow: 'hidden', bgcolor: 'divider',
    width: { xs: 2, sm: 'auto' }, height: { xs: 22, sm: 3 },
    mx: { xs: `${NODE / 2 - 1}px`, sm: 1 }, my: { xs: 0.5, sm: 0 }, alignSelf: { xs: 'flex-start', sm: 'center' },
  }}>
    <Box sx={(t) => ({
      position: 'absolute', left: 0, top: 0, borderRadius: 2,
      width: { xs: '100%', sm: `${stage.fill * 100}%` }, height: { xs: `${stage.fill * 100}%`, sm: '100%' },
      background: `linear-gradient(90deg, ${t.palette.success.main}, ${t.palette[stage.state === 'error' ? 'error' : 'primary'].main})`,
      transition: 'width 0.6s cubic-bezier(.2,.8,.2,1), height 0.6s cubic-bezier(.2,.8,.2,1)',
      [REDUCED]: { transition: 'none' },
    })} />
  </Box>
);

const StageNode = ({ stage }) => (
  <Box sx={{ display: 'flex', flexDirection: { xs: 'row', sm: 'column' }, alignItems: 'center', gap: { xs: 1.5, sm: 1 }, minWidth: { sm: 112 } }}>
    <Box sx={nodeSx(stage.state)}><StageIcon stage={stage} /></Box>
    <Box sx={{ textAlign: { xs: 'left', sm: 'center' }, minWidth: 0 }}>
      <Typography variant="body2" fontWeight={700} color={stage.state === 'pending' ? 'text.secondary' : 'text.primary'} noWrap>
        {stage.label}
      </Typography>
      <Typography variant="caption" color={stage.state === 'error' ? 'error.main' : 'text.secondary'} noWrap component="div"
        sx={{ fontVariantNumeric: 'tabular-nums', minHeight: 18 }}>
        {stage.state === 'error' ? 'Stopped here' : stage.sublabel}
      </Typography>
    </Box>
  </Box>
);

// Scan -> Create galleries -> Import photos -> Ready. Horizontal from sm up, vertical on phones.
// Other pipelines pass their own stages, each with an `icon`.
const StageTrack = ({ stages, label = 'Sync stages' }) => (
  <Box role="list" aria-label={label}
    sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'flex-start' } }}>
    {stages.map((stage, i) => (
      <Box key={stage.key} role="listitem" aria-current={stage.state === 'active' ? 'step' : undefined}
        sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, flex: i < stages.length - 1 ? 1 : '0 0 auto', alignItems: { sm: 'flex-start' } }}>
        <StageNode stage={stage} />
        {i < stages.length - 1 && (
          <Box sx={{ display: { xs: 'block', sm: 'flex' }, flex: 1, height: { sm: NODE }, alignItems: 'center' }}>
            <Connector stage={stage} />
          </Box>
        )}
      </Box>
    ))}
  </Box>
);

export default StageTrack;
