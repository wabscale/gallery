import { createTheme, alpha } from '@mui/material/styles';
import '@fontsource-variable/inter';
import '@fontsource-variable/playfair-display';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/cormorant-garamond';
import '@fontsource/bebas-neue';

// The five looks an organization (or a single gallery) can choose for its
// public pages. Each spec carries visual tokens plus layout keys that the
// site components switch on:
//   layout     how a gallery's photos are arranged
//   card       how gallery cards look on the landing page
//   header     navigation bar treatment
//   lock       lock screen composition for password / email gates
const INTER = '"Inter Variable", "Inter", system-ui, -apple-system, "Segoe UI", sans-serif';

export const SITE_THEMES = {
  neon: {
    id: 'neon',
    label: 'Neon',
    description: 'Dark and electric with glowing accents. The original look.',
    mode: 'dark',
    accent: '#00d9d9',
    secondary: '#ff6b00',
    background: '#0a0a0f',
    paper: '#12121a',
    text: '#e6e6eb',
    textSecondary: '#9ca3af',
    headingFont: '"Space Grotesk Variable", sans-serif',
    bodyFont: INTER,
    headingWeight: 600,
    headingTransform: 'none',
    headingTracking: '-0.02em',
    radius: 12,
    layout: 'grid',
    card: 'glow',
    header: 'glass',
    lock: 'split',
  },
  editorial: {
    id: 'editorial',
    label: 'Editorial',
    description: 'Magazine serif headlines, airy whitespace and a masonry flow.',
    mode: 'light',
    accent: '#9a3412',
    secondary: '#1f2937',
    background: '#faf8f5',
    paper: '#ffffff',
    text: '#1c1917',
    textSecondary: '#6b6460',
    headingFont: '"Playfair Display Variable", Georgia, serif',
    bodyFont: INTER,
    headingWeight: 500,
    headingTransform: 'none',
    headingTracking: '-0.01em',
    radius: 0,
    layout: 'masonry',
    card: 'caption',
    header: 'centered',
    lock: 'cover',
  },
  minimal: {
    id: 'minimal',
    label: 'Minimal',
    description: 'Pure white, quiet type and a tight square grid. Photos first.',
    mode: 'light',
    accent: '#111111',
    secondary: '#737373',
    background: '#ffffff',
    paper: '#ffffff',
    text: '#111111',
    textSecondary: '#737373',
    headingFont: INTER,
    bodyFont: INTER,
    headingWeight: 600,
    headingTransform: 'none',
    headingTracking: '-0.03em',
    radius: 2,
    layout: 'square',
    card: 'plain',
    header: 'bar',
    lock: 'card',
  },
  cinema: {
    id: 'cinema',
    label: 'Cinema',
    description: 'Black canvas, poster type and full-bleed justified rows.',
    mode: 'dark',
    accent: '#e5b25d',
    secondary: '#a3a3a3',
    background: '#050505',
    paper: '#0f0f0f',
    text: '#f5f5f4',
    textSecondary: '#a3a3a3',
    headingFont: '"Bebas Neue", Impact, sans-serif',
    bodyFont: INTER,
    headingWeight: 400,
    headingTransform: 'uppercase',
    headingTracking: '0.04em',
    radius: 0,
    layout: 'justified',
    card: 'overlay',
    header: 'transparent',
    lock: 'cover',
  },
  atelier: {
    id: 'atelier',
    label: 'Atelier',
    description: 'Warm paper tones, elegant serif and matted prints on a wall.',
    mode: 'light',
    accent: '#8b5e3c',
    secondary: '#5b4a3f',
    background: '#f3ede4',
    paper: '#fbf8f3',
    text: '#3b2f2a',
    textSecondary: '#7d6e63',
    headingFont: '"Cormorant Garamond Variable", Garamond, serif',
    bodyFont: INTER,
    headingWeight: 500,
    headingTransform: 'none',
    headingTracking: '0',
    radius: 16,
    layout: 'framed',
    card: 'print',
    header: 'centered',
    lock: 'split',
  },
};

export const THEME_IDS = Object.keys(SITE_THEMES);

export const getThemeSpec = (id) => SITE_THEMES[id] || SITE_THEMES.neon;

const headingStyle = (spec) => ({
  fontFamily: spec.headingFont,
  fontWeight: spec.headingWeight,
  textTransform: spec.headingTransform,
  letterSpacing: spec.headingTracking,
});

const componentOverrides = (spec, accent) => ({
  MuiCssBaseline: {
    styleOverrides: {
      body: { backgroundColor: spec.background, WebkitFontSmoothing: 'antialiased' },
      '::selection': { background: alpha(accent, 0.3) },
    },
  },
  MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
  MuiButton: {
    defaultProps: { disableElevation: true },
    styleOverrides: {
      root: {
        textTransform: 'none',
        fontWeight: 600,
        borderRadius: Math.min(spec.radius, 999) || 0,
        letterSpacing: spec.id === 'cinema' ? '0.08em' : 0,
      },
    },
  },
  MuiTextField: { defaultProps: { variant: 'outlined' } },
  MuiOutlinedInput: { styleOverrides: { root: { borderRadius: Math.min(spec.radius, 12) } } },
  MuiDialog: {
    styleOverrides: { paper: { borderRadius: Math.min(spec.radius, 20), backgroundImage: 'none' } },
  },
});

// Build the MUI theme for a site theme id, optionally with the
// organization's own accent color instead of the theme default.
export const createSiteTheme = (id, accentOverride) => {
  const spec = getThemeSpec(id);
  const accent = accentOverride || spec.accent;
  const heading = headingStyle(spec);
  return createTheme({
    palette: {
      mode: spec.mode,
      primary: { main: accent },
      secondary: { main: spec.secondary },
      background: { default: spec.background, paper: spec.paper },
      text: { primary: spec.text, secondary: spec.textSecondary },
      divider: alpha(spec.text, spec.mode === 'dark' ? 0.12 : 0.1),
    },
    shape: { borderRadius: spec.radius },
    typography: {
      fontFamily: spec.bodyFont,
      h1: heading, h2: heading, h3: heading, h4: heading, h5: heading, h6: heading,
      overline: { fontWeight: 600, letterSpacing: '0.16em' },
    },
    components: componentOverrides(spec, accent),
    site: { ...spec, accent },
  });
};
