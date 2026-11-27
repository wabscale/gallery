import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { siteAPI, sitePrefix } from '../services/api';
import { createSiteTheme } from './themes';

const SiteContext = createContext(null);

// The admin theme picker embeds the site in an iframe with ?preview and
// sends theme changes by postMessage, so hovering a theme re-themes live.
export const PREVIEW_THEME_MESSAGE = 'gallery:preview-theme';
export const PREVIEW_READY_MESSAGE = 'gallery:preview-ready';

export const isPreviewFrame = () => window.self !== window.top
  && new URLSearchParams(window.location.search).has('preview');

const usePreviewOverride = () => {
  const [override, setOverride] = useState(null);
  useEffect(() => {
    if (!isPreviewFrame()) return undefined;
    const onMessage = (event) => {
      if (event.origin === window.location.origin && event.data?.type === PREVIEW_THEME_MESSAGE) {
        setOverride({ theme: event.data.theme, accent: event.data.accent });
      }
    };
    // A preview is for looking: keep clicks from navigating away from it.
    const blockLinks = (event) => { if (event.target.closest('a')) event.preventDefault(); };
    window.addEventListener('message', onMessage);
    document.addEventListener('click', blockLinks, true);
    window.parent.postMessage({ type: PREVIEW_READY_MESSAGE }, window.location.origin);
    return () => {
      window.removeEventListener('message', onMessage);
      document.removeEventListener('click', blockLinks, true);
    };
  }, []);
  return override;
};

export const useSite = () => {
  const context = useContext(SiteContext);
  if (!context) throw new Error('useSite must be used within SiteProvider');
  return context;
};

const setFavicon = (href) => {
  let link = document.querySelector("link[rel~='icon']");
  if (!href) {
    link?.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = href;
};

// Loads the organization for the current host or /o/<slug> path and themes
// everything below it. `status` is loading | ready | missing | inactive.
export const SiteProvider = ({ children }) => {
  const [site, setSite] = useState(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    siteAPI.get()
      .then((response) => {
        setSite(response.data);
        setStatus('ready');
      })
      .catch((err) => setStatus(err.response?.data?.org_inactive ? 'inactive' : 'missing'));
  }, []);

  useEffect(() => {
    if (!site) return;
    document.title = site.settings.site_title || site.name;
    setFavicon(site.favicon_url);
    const meta = document.querySelector("meta[name='theme-color']");
    if (meta) meta.content = createSiteTheme(site.theme).site.background;
  }, [site]);

  const override = usePreviewOverride();
  const themeId = override?.theme || site?.theme;
  const accent = override ? override.accent : site?.accent_color;
  const theme = useMemo(() => createSiteTheme(themeId, accent), [themeId, accent]);
  const prefix = sitePrefix();
  const link = useCallback((path = '/') => `${prefix}${path}` || '/', [prefix]);

  return (
    <SiteContext.Provider value={{ site, status, link, themeId, accent }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </SiteContext.Provider>
  );
};

// Re-theme a subtree, e.g. a gallery that overrides its organization's look.
export const SiteThemeScope = ({ themeId, children }) => {
  const { themeId: siteThemeId, accent } = useSite();
  const theme = useMemo(() => createSiteTheme(themeId || siteThemeId, accent), [themeId, siteThemeId, accent]);
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
};
