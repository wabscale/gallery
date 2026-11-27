import { absoluteUrl } from '../../../services/api';

// Public URL of a gallery on its organization's site. The API sends
// public_url (absolute when the organization has its own domain); the slug is
// swapped in so links stay right while a slug edit is still unsaved.
export const galleryPublicUrl = (gallery) => {
  const base = gallery.public_url || `/gallery/${gallery.slug}`;
  return absoluteUrl(base.replace(/[^/]+$/, gallery.slug));
};
