import { createTheme } from '@mui/material';
import '@fontsource-variable/inter';

const typography = {
  fontFamily: '"Inter Variable", Inter, system-ui, -apple-system, "Segoe UI", sans-serif',
  h4: { fontWeight: 650, letterSpacing: '-0.02em' },
  h5: { fontWeight: 650, letterSpacing: '-0.01em' },
  h6: { fontWeight: 600 },
  button: { textTransform: 'none', fontWeight: 600 },
};

const neonGlow = (color, spread = 4) =>
  `0 0 ${spread}px ${color}, 0 0 ${spread * 2}px ${color}40`;

const accentPulse = (color) => `
  @keyframes accentPulse {
    0%, 100% { box-shadow: ${neonGlow(color, 3)}; }
    50% { box-shadow: ${neonGlow(color, 6)}; }
  }
`;

const HOVER = '@media (hover: hover)';

// Layout-only overrides shared by both themes. These only apply below the
// sm breakpoint so the desktop layout is unchanged.
const mobileDialog = (theme) => ({
  [theme.breakpoints.down('sm')]: {
    margin: theme.spacing(2),
    width: `calc(100% - ${theme.spacing(4)})`,
    maxHeight: `calc(100% - ${theme.spacing(4)})`,
  },
});

const sharedComponents = {
  MuiDialog: {
    styleOverrides: {
      paper: ({ theme, ownerState }) => (ownerState.fullScreen ? {} : mobileDialog(theme)),
    },
  },
  MuiContainer: {
    styleOverrides: {
      root: ({ theme }) => ({
        [theme.breakpoints.down('sm')]: {
          paddingLeft: theme.spacing(1.5),
          paddingRight: theme.spacing(1.5),
        },
      }),
    },
  },
};

const darkTheme = createTheme({
  typography,
  palette: {
    mode: 'dark',
    primary: {
      main: '#00d9d9',
    },
    secondary: {
      main: '#ff6b00',
    },
    background: {
      default: '#0a0a0f',
      paper: '#12121a',
    },
    text: {
      primary: '#e0e0e0',
      secondary: '#9ca3af',
    },
  },
  components: {
    ...sharedComponents,
    MuiCssBaseline: {
      styleOverrides: `
        @keyframes bgGlow {
          0%, 100% {
            background-position: 0% 50%, 0 0, 0 0;
          }
          25% {
            background-position: 100% 50%, 0 0, 0 0;
          }
          50% {
            background-position: 100% 100%, 0 0, 0 0;
          }
          75% {
            background-position: 0% 100%, 0 0, 0 0;
          }
        }
        ${accentPulse('#ff6b00')}
        body {
          background-color: #0a0a0f;
          background-image:
            radial-gradient(ellipse 80% 80% at 50% 50%, rgba(0, 217, 217, 0.08) 0%, rgba(255, 107, 0, 0.04) 40%, transparent 70%),
            linear-gradient(rgba(0, 217, 217, 0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0, 217, 217, 0.03) 1px, transparent 1px);
          background-size: 200% 200%, 40px 40px, 40px 40px;
          background-attachment: fixed;
          animation: bgGlow 18s ease-in-out infinite;
        }
        body::before {
          content: '';
          position: fixed;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          opacity: 0.03;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
          background-repeat: repeat;
        }
        body::after {
          content: '';
          position: fixed;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          opacity: 0.05;
          background: repeating-linear-gradient(
            0deg,
            transparent,
            transparent 2px,
            rgba(0, 0, 0, 0.12) 2px,
            rgba(0, 0, 0, 0.12) 4px
          );
        }
      `,
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: '#0a0a0f',
          borderBottom: '1px solid #00d9d940',
          boxShadow: neonGlow('#00d9d9', 2),
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundColor: '#12121a',
          border: '1px solid #00d9d920',
          transition: 'box-shadow 0.3s ease, border-color 0.3s ease',
          [HOVER]: {
            '&:hover': {
              borderColor: '#00d9d960',
              boxShadow: neonGlow('#00d9d9', 3),
              animation: 'accentPulse 2s ease-in-out infinite',
            },
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundColor: '#12121a',
          backgroundImage: 'none',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        contained: {
          transition: 'box-shadow 0.3s ease, transform 0.2s ease',
          [HOVER]: {
            '&:hover': {
              boxShadow: neonGlow('#00d9d9', 3),
            },
          },
        },
        outlined: {
          [HOVER]: {
            '&:hover': {
              borderColor: '#ff6b00',
              boxShadow: neonGlow('#ff6b00', 2),
            },
          },
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            '&.Mui-focused fieldset': {
              borderColor: '#00d9d9',
              boxShadow: neonGlow('#00d9d9', 2),
            },
          },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          transition: 'box-shadow 0.3s ease',
          [HOVER]: {
            '&:hover': {
              boxShadow: neonGlow('#ff6b00', 2),
            },
          },
        },
      },
    },
  },
});

const lightTheme = createTheme({
  typography,
  palette: {
    mode: 'light',
    primary: {
      main: '#1976d2',
    },
    secondary: {
      main: '#dc004e',
    },
  },
  components: sharedComponents,
});

export { darkTheme, lightTheme };
