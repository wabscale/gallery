import { absoluteUrl } from '../../../services/api';

// Public URL of a gallery on its organization's site. The API sends
// public_url (absolute when the organization has its own domain); the slug is
// swapped in so links stay right while a slug edit is still unsaved.
export const galleryPublicUrl = (gallery) => {
  const base = gallery.public_url || `/gallery/${gallery.slug}`;
  return absoluteUrl(base.replace(/[^/]+$/, gallery.slug));
};

// Copies text that may still be on its way (e.g. a link the API is creating).
// Safari only allows clipboard writes during the click itself, so the pending
// text is handed over as a promise inside a ClipboardItem; browsers without
// ClipboardItem fall back to writing it once it arrives.
export const copyPendingText = async (textPromise) => {
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    const blob = textPromise.then((text) => new Blob([text], { type: 'text/plain' }));
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
    return textPromise;
  }
  const text = await textPromise;
  await navigator.clipboard.writeText(text);
  return text;
};
