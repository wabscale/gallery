// Validated categorical palette (scripts/validate_palette.js from the dataviz
// guide, against the admin's paper surfaces). Slots are assigned to entities
// in a fixed order and never cycled; past 8 series, fold into "Other".
const CATEGORICAL = {
  dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
  light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
};

// Single-hue sequential ramp (blue, 100 -> 700) for magnitude, e.g. heatmaps.
export const SEQUENTIAL = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'];

export const OTHER_COLOR = { dark: '#6b6b6b', light: '#9c9c9c' };

export const seriesColor = (theme, index) => CATEGORICAL[theme.palette.mode][index] ?? OTHER_COLOR[theme.palette.mode];

export const categorical = (theme) => CATEGORICAL[theme.palette.mode];

// Recessive structure: hairline gridlines and axis text.
export const gridColor = (theme) => (theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)');

export const sequentialColor = (theme, t) => {
  if (t <= 0) return theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
  const steps = theme.palette.mode === 'dark' ? SEQUENTIAL.slice(2) : SEQUENTIAL;
  return steps[Math.min(steps.length - 1, Math.floor(t * steps.length))];
};
