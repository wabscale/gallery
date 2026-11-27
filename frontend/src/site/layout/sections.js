// Which landing sections have something to show, and how they appear in
// the navigation. Shared by the header (nav anchors) and the landing page.

export const SECTION_ANCHORS = {
  featured: 'featured',
  galleries: 'galleries',
  about: 'about',
  services: 'services',
  testimonials: 'testimonials',
  contact: 'contact',
};

export const sectionHasContent = (id, site) => {
  const { settings } = site;
  switch (id) {
    case 'about':
      return Boolean(settings.about.body?.trim() || (settings.about.show_portrait && site.portrait_url));
    case 'services':
      return settings.services.length > 0;
    case 'testimonials':
      return settings.testimonials.length > 0;
    case 'contact':
      return Boolean(settings.contact.enabled);
    default:
      return true;
  }
};

export const enabledSections = (site) => site.settings.sections
  .filter((s) => s.enabled && sectionHasContent(s.id, site))
  .map((s) => s.id);

const NAV_LABELS = {
  galleries: () => 'Galleries',
  about: (site) => site.settings.about.heading || 'About',
  services: () => 'Services',
  contact: () => 'Contact',
};

export const navItems = (site) => enabledSections(site)
  .filter((id) => NAV_LABELS[id])
  .map((id) => ({ id, anchor: SECTION_ANCHORS[id], label: NAV_LABELS[id](site) }));

// Offset for the fixed/sticky header when scrolling to an anchor.
export const HEADER_OFFSET = 84;

export const scrollToAnchor = (anchor, smooth = true) => {
  const el = document.getElementById(anchor);
  if (!el) return false;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const top = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET + 4;
  window.scrollTo({ top, behavior: smooth && !reduce ? 'smooth' : 'auto' });
  return true;
};
