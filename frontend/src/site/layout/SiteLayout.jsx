import { Box, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useSite } from '../SiteContext';
import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';

// Ambient page texture per theme, kept faint so photos stay the focus.
const backdrop = (spec) => {
  if (spec.style === 'neon') {
    return {
      backgroundImage: `radial-gradient(ellipse 80% 50% at 50% -10%, ${alpha(spec.accent, 0.1)}, transparent 70%),
        linear-gradient(${alpha(spec.accent, 0.035)} 1px, transparent 1px),
        linear-gradient(90deg, ${alpha(spec.accent, 0.035)} 1px, transparent 1px)`,
      backgroundSize: '100% 100%, 48px 48px, 48px 48px',
      backgroundAttachment: 'fixed',
    };
  }
  if (spec.style === 'atelier') {
    return {
      backgroundImage: `radial-gradient(ellipse at 20% 0%, ${spec.mode === 'dark' ? alpha(spec.accent, 0.07) : alpha('#ffffff', 0.55)}, transparent 55%),
        radial-gradient(ellipse at 90% 100%, ${alpha(spec.accent, 0.07)}, transparent 50%)`,
      backgroundAttachment: 'fixed',
    };
  }
  return {};
};

// Header + page + footer for every public page. With `overHero` the header
// floats over the landing banner (except the split banner, which has its
// own text panel and reads better under a normal bar).
const SiteLayout = ({ children, overHero = false }) => {
  const theme = useTheme();
  const { site } = useSite();
  const banner = site.settings.banner;
  const overlay = overHero && banner.enabled && banner.style !== 'split';
  const tone = site.banner_slides.length > 0 || theme.site.mode === 'dark' ? 'light' : 'theme';

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default', color: 'text.primary', ...backdrop(theme.site) }}>
      <a href="#main" className="skip-link" style={{ position: 'absolute', left: -9999 }}
        onFocus={(e) => { e.currentTarget.style.left = '16px'; }} onBlur={(e) => { e.currentTarget.style.left = '-9999px'; }}>
        Skip to content
      </a>
      <SiteHeader overlay={overlay} tone={tone} />
      <Box component="main" id="main" sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {children}
      </Box>
      <SiteFooter />
    </Box>
  );
};

export default SiteLayout;
