import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { siteAPI, sitePrefix } from '../services/api';
import { createSiteTheme } from './themes';

const SiteContext = createContext(null);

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

  const theme = useMemo(() => createSiteTheme(site?.theme, site?.accent_color), [site]);
  const prefix = sitePrefix();
  const link = useCallback((path = '/') => `${prefix}${path}` || '/', [prefix]);

  return (
    <SiteContext.Provider value={{ site, status, link }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </SiteContext.Provider>
  );
};

// Re-theme a subtree, e.g. a gallery that overrides its organization's look.
export const SiteThemeScope = ({ themeId, children }) => {
  const { site } = useSite();
  const theme = useMemo(() => createSiteTheme(themeId || site?.theme, site?.accent_color), [themeId, site]);
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
};
