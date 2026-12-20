import { Box, Typography } from '@mui/material';
import { alpha, keyframes } from '@mui/material/styles';
import { FolderRounded, LockRounded, PhotoLibraryRounded, AutorenewRounded, BlockRounded, AlternateEmail } from '@mui/icons-material';
import { DriveMark } from '../DriveFolderField';

const flow = keyframes`from { background-position: 0 0; } to { background-position: 24px 0; }`;

const Node = ({ icon, title, children }) => (
  <Box sx={{
    flex: 1, minWidth: 0, p: 2, borderRadius: 2.5, bgcolor: 'background.paper', border: '1px solid',
    borderColor: (t) => alpha(t.palette.primary.main, 0.2), boxShadow: (t) => `0 8px 24px ${alpha(t.palette.common.black, 0.12)}`,
  }}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.25 }}>
      {icon}
      <Typography variant="caption" fontWeight={700} sx={{ letterSpacing: '0.08em', textTransform: 'uppercase' }}>{title}</Typography>
    </Box>
    <Box sx={{ display: 'grid', gap: 0.75 }}>{children}</Box>
  </Box>
);

const Item = ({ icon, label, color = 'text.secondary' }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0, color, '& svg': { fontSize: 16, flexShrink: 0 } }}>
    {icon}<Typography variant="caption" noWrap sx={{ color: 'text.primary' }}>{label}</Typography>
  </Box>
);

const Connector = () => (
  <Box aria-hidden sx={{
    flexShrink: 0, alignSelf: 'center', width: { xs: 2, md: 40 }, height: { xs: 20, md: 2 }, borderRadius: 1,
    backgroundImage: (t) => `linear-gradient(90deg, ${t.palette.primary.main} 50%, transparent 50%)`,
    backgroundSize: '12px 2px', animation: `${flow} 1.2s linear infinite`, opacity: 0.8,
    '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
  }} />
);

const POINTS = [
  { icon: <AutorenewRounded />, text: 'Checks the folder on a schedule and imports new folders and photos automatically' },
  { icon: <LockRounded />, text: 'Each subfolder becomes a gallery named after it, private by default' },
  { icon: <AlternateEmail />, text: 'Your photographer Instagram is credited on every new gallery' },
  { icon: <BlockRounded />, text: 'Delete an imported gallery and its folder is marked do-not-import for good' },
];

// Visual explanation shown before a folder is connected.
const HowItWorks = () => (
  <Box>
    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: 'stretch', gap: { xs: 1, md: 0 } }}>
      <Node icon={<DriveMark size={18} />} title="Your Drive folder">
        <Item icon={<FolderRounded />} label="Client Work 2026" color="warning.main" />
      </Node>
      <Connector />
      <Node icon={<FolderRounded sx={{ fontSize: 18, color: 'warning.main' }} />} title="Subfolders">
        <Item icon={<FolderRounded />} label="Smith Wedding" color="warning.main" />
        <Item icon={<FolderRounded />} label="Lee Portraits" color="warning.main" />
      </Node>
      <Connector />
      <Node icon={<PhotoLibraryRounded sx={{ fontSize: 18, color: 'primary.main' }} />} title="Private galleries">
        <Item icon={<LockRounded />} label="Smith Wedding" color="primary.main" />
        <Item icon={<LockRounded />} label="Lee Portraits" color="primary.main" />
      </Node>
    </Box>
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5, mt: 3 }}>
      {POINTS.map((p) => (
        <Box key={p.text} sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start', color: 'primary.main', '& svg': { fontSize: 18, mt: 0.2 } }}>
          {p.icon}<Typography variant="body2" color="text.secondary">{p.text}</Typography>
        </Box>
      ))}
    </Box>
  </Box>
);

export default HowItWorks;
