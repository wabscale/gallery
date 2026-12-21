import { styled, alpha } from '@mui/material/styles';

// All arranger tile styling lives on this one root and targets plain class
// names, so the hundreds of tiles re-rendered during a drag do no CSS-in-JS
// work of their own.

const GLASS = 'rgba(10, 10, 15, 0.62)';
const EASE = 'cubic-bezier(0.2, 0, 0, 1)';
const HOVER = '@media (hover: hover)';
const TOUCH = '@media (hover: none)';

const pill = {
  position: 'absolute',
  height: 20,
  minWidth: 22,
  padding: '0 6px',
  borderRadius: 10,
  fontSize: 11,
  fontWeight: 700,
  lineHeight: '18px',
  textAlign: 'center',
  fontVariantNumeric: 'tabular-nums',
  color: '#fff',
  background: GLASS,
  backdropFilter: 'blur(6px)',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  pointerEvents: 'none',
};

const roundButton = {
  display: 'grid',
  placeItems: 'center',
  padding: 0,
  cursor: 'pointer',
  color: '#fff',
  '& svg': { width: 16, height: 16, fill: 'currentColor' },
};

const gridSx = (theme) => ({
  listStyle: 'none',
  margin: 0,
  padding: 0,
  display: 'grid',
  gap: 6,
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  [theme.breakpoints.up('sm')]: { gap: 8, gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))' },
  [theme.breakpoints.up('md')]: { gridTemplateColumns: 'repeat(auto-fill, minmax(128px, 1fr))' },
});

const tileSx = (theme) => ({
  position: 'relative',
  aspectRatio: '1',
  borderRadius: 10,
  touchAction: 'manipulation',
  '& .at-grab': {
    position: 'absolute',
    inset: 0,
    borderRadius: 'inherit',
    overflow: 'hidden',
    cursor: 'grab',
    outline: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    WebkitTouchCallout: 'none',
    WebkitTapHighlightColor: 'transparent',
    background: alpha(theme.palette.primary.main, 0.08),
    boxShadow: `inset 0 0 0 1px ${alpha(theme.palette.primary.main, 0.15)}`,
    transition: `box-shadow 0.18s ${EASE}, opacity 0.2s ${EASE}, transform 0.2s ${EASE}`,
  },
  '& .at-grab:focus-visible': { boxShadow: `0 0 0 2px ${theme.palette.primary.main}, 0 0 0 4px ${alpha(theme.palette.primary.main, 0.3)}` },
  '& img': {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    display: 'block',
    pointerEvents: 'none',
    WebkitUserDrag: 'none',
    borderRadius: 'inherit',
    transition: `transform 0.25s ${EASE}, filter 0.2s ease, opacity 0.2s ease`,
  },
  '& .at-num': { ...pill, left: 6, bottom: 6 },
  '& .at-flag': { ...pill, right: 6, bottom: 6, fontSize: 9.5, letterSpacing: '0.06em', textTransform: 'uppercase' },
  '& .at-flag svg': { width: 11, height: 11, fill: theme.palette.primary.main, verticalAlign: '-1px' },
  ...tileStateSx(theme),
  ...checkSx(theme),
  ...actionsSx(theme),
  ...revealSx(theme),
});

const tileStateSx = (theme) => ({
  '&[data-hidden] img': { filter: 'grayscale(1)', opacity: 0.45 },
  '&[data-selected] .at-grab': {
    background: alpha(theme.palette.primary.main, 0.22),
    boxShadow: `0 0 0 2px ${theme.palette.primary.main}, 0 0 14px ${alpha(theme.palette.primary.main, 0.4)}`,
  },
  '&[data-selected] img, &[data-selected]:hover img': { transform: 'scale(0.88)', borderRadius: 6 },
  '&[data-selected] .at-num': { background: theme.palette.primary.main, color: theme.palette.primary.contrastText, borderColor: 'transparent' },
  // The slot the dragged photo will land in.
  '&[data-placeholder] .at-grab': {
    background: alpha(theme.palette.primary.main, 0.1),
    boxShadow: `inset 0 0 0 2px ${alpha(theme.palette.primary.main, 0.55)}`,
  },
  '&[data-placeholder] .at-grab > *, &[data-placeholder] .at-check, &[data-placeholder] .at-actions': { opacity: 0 },
  // Other selected photos travelling with the dragged one.
  '&[data-faded] .at-grab': { opacity: 0.3, transform: 'scale(0.92)' },
});

const checkSx = (theme) => ({
  '& .at-check': {
    ...roundButton,
    position: 'absolute',
    top: 6,
    left: 6,
    width: 22,
    height: 22,
    borderRadius: '50%',
    border: '1.5px solid rgba(255, 255, 255, 0.9)',
    background: 'rgba(10, 10, 15, 0.35)',
    opacity: 0,
    transform: 'scale(0.85)',
    transition: `opacity 0.15s ease, transform 0.15s ${EASE}, background 0.15s ease`,
    '& svg': { width: 14, height: 14, fill: 'currentColor', opacity: 0 },
  },
  '&[data-selected] .at-check': {
    opacity: 1,
    transform: 'none',
    background: theme.palette.primary.main,
    borderColor: theme.palette.primary.main,
    color: theme.palette.primary.contrastText,
    '& svg': { opacity: 1 },
  },
});

const actionsSx = (theme) => ({
  '& .at-actions': {
    position: 'absolute',
    top: 6,
    right: 6,
    display: 'flex',
    gap: 4,
    opacity: 0,
    transform: 'translateY(-3px)',
    transition: `opacity 0.15s ease, transform 0.15s ${EASE}`,
  },
  '& .at-btn': {
    ...roundButton,
    width: 26,
    height: 26,
    borderRadius: 8,
    background: GLASS,
    backdropFilter: 'blur(6px)',
    border: '1px solid rgba(255, 255, 255, 0.14)',
    '&:hover': { color: theme.palette.primary.main, background: 'rgba(10, 10, 15, 0.85)' },
    '&:disabled': { opacity: 0.35, cursor: 'default', pointerEvents: 'none' },
  },
});

// Pointer devices reveal the checkbox and move buttons on hover or keyboard focus.
const revealSx = (theme) => ({
  [HOVER]: {
    '&:hover img': { transform: 'scale(1.05)' },
    '&:hover .at-check, & .at-grab:focus-visible ~ .at-check': { opacity: 1, transform: 'none' },
    '&:hover .at-actions, & .at-grab:focus-visible ~ .at-actions': { opacity: 1, transform: 'none' },
  },
  // Touch: tap selects and the bottom bar holds the move buttons.
  [TOUCH]: { '& .at-actions': { display: 'none' } },
  [theme.breakpoints.down('sm')]: {
    '& .at-num': { height: 18, minWidth: 18, padding: '0 4px', fontSize: 10, lineHeight: '16px', left: 4, bottom: 4 },
    '& .at-flag': { display: 'none' },
    '& .at-check': { top: 4, left: 4, width: 20, height: 20 },
  },
});

const overlayCardSx = (theme) => ({
  '@keyframes atLift': {
    from: { transform: 'scale(1) rotate(0deg)', boxShadow: '0 0 0 rgba(0, 0, 0, 0)' },
    to: { transform: 'scale(1.06) rotate(-1.5deg)', boxShadow: `0 22px 48px ${alpha('#000', 0.45)}` },
  },
  '& .at-overlay': {
    position: 'relative',
    width: '100%',
    height: '100%',
    cursor: 'grabbing',
    borderRadius: 10,
    transform: 'scale(1.06) rotate(-1.5deg)',
    boxShadow: `0 22px 48px ${alpha('#000', 0.45)}`,
    animation: `atLift 0.18s ${EASE}`,
    '& img': { width: '100%', height: '100%', objectFit: 'cover', display: 'block', borderRadius: 10 },
    '& .at-num': { ...pill, left: 6, bottom: 6, background: theme.palette.primary.main, color: theme.palette.primary.contrastText, borderColor: 'transparent' },
  },
  '& .at-overlay::after': {
    content: '""',
    position: 'absolute',
    inset: 0,
    borderRadius: 10,
    boxShadow: `inset 0 0 0 2px ${theme.palette.primary.main}`,
    pointerEvents: 'none',
  },
});

const overlayStackSx = (theme) => ({
  // A small stack behind the photo when several selected photos move together.
  '& .at-stack': {
    position: 'absolute',
    inset: 0,
    borderRadius: 10,
    background: theme.palette.background.paper,
    border: `1px solid ${alpha(theme.palette.primary.main, 0.45)}`,
    boxShadow: `0 6px 18px ${alpha('#000', 0.3)}`,
  },
  '& .at-stack-1': { transform: 'rotate(5deg) translate(6px, 2px)' },
  '& .at-stack-2': { transform: 'rotate(-4deg) translate(-5px, 3px)' },
  '& .at-count': {
    position: 'absolute',
    top: -9,
    right: -9,
    zIndex: 1,
    minWidth: 26,
    height: 26,
    padding: '0 7px',
    borderRadius: 13,
    display: 'grid',
    placeItems: 'center',
    fontSize: 12,
    fontWeight: 800,
    color: theme.palette.primary.contrastText,
    background: theme.palette.primary.main,
    boxShadow: `0 0 0 2px ${theme.palette.background.paper}, 0 4px 12px ${alpha('#000', 0.35)}`,
  },
});

export const ArrangeRoot = styled('div')(({ theme }) => ({
  '& .at-grid': gridSx(theme),
  '& .at-tile': tileSx(theme),
  '&[data-dragging] .at-grab': { cursor: 'grabbing' },
  '&[data-dragging] .at-actions, &[data-dragging] .at-tile:not([data-selected]) .at-check': { visibility: 'hidden' },
  // Once something is selected on a touch screen, show every checkbox.
  [TOUCH]: { '&[data-selecting] .at-check': { opacity: 1, transform: 'none' } },
  ...overlayCardSx(theme),
  ...overlayStackSx(theme),
}));
