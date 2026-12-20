import { useEffect } from 'react';

const setMeta = (name, content) => {
  let tag = document.head.querySelector(`meta[name="${name}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute('name', name);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
};

const pageTitle = (site, title) => {
  const siteTitle = site?.settings?.site_title || site?.name || 'Photo Gallery';
  return title ? `${title} | ${siteTitle}` : siteTitle;
};

// Title and description of the current public page, in the same
// "<page> | <site>" form the server renders for crawlers (see site_meta.py).
// `site` may be null on the "site not found" page.
export const usePageMeta = (site, { title, description } = {}) => {
  useEffect(() => {
    document.title = pageTitle(site, title);
    const fallback = site ? (site.tagline || `Photography and galleries by ${site.name}.`) : '';
    setMeta('description', description || fallback);
  }, [site, title, description]);
};

const setLink = (rel, href, sizes) => {
  const selector = sizes ? `link[rel="${rel}"][sizes="${sizes}"]` : `link[rel="${rel}"]`;
  let link = document.head.querySelector(selector);
  if (!href) {
    link?.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.rel = rel;
    if (sizes) link.setAttribute('sizes', sizes);
    if (rel === 'icon') link.type = 'image/png';
    document.head.appendChild(link);
  }
  link.href = href;
};

// Browser, home screen and install icons. In production the server already
// rendered these; this keeps dev and in-app organization changes in sync.
export const applySiteIcons = (site) => {
  const icons = site.icons || {};
  setLink('icon', icons['32'], '32x32');
  setLink('icon', icons['192'], '192x192');
  setLink('apple-touch-icon', icons['180'], '180x180');
  setLink('manifest', site.manifest_url);
};
