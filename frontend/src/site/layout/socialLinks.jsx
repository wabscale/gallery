import { Instagram, Facebook, YouTube, LinkedIn, Language, X as XIcon } from '@mui/icons-material';
import { SvgIcon } from '@mui/material';

const TikTokIcon = (props) => (
  <SvgIcon {...props} viewBox="0 0 24 24">
    <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.6 2.6 0 0 1-2.6-2.6 2.6 2.6 0 0 1 3.37-2.48V9.66a5.68 5.68 0 0 0-.77-.05 5.69 5.69 0 0 0-5.69 5.69A5.69 5.69 0 0 0 9.86 21a5.69 5.69 0 0 0 5.69-5.69V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.25-1.48z" />
  </SvgIcon>
);

const VimeoIcon = (props) => (
  <SvgIcon {...props} viewBox="0 0 24 24">
    <path d="M22 7.42c-.09 1.95-1.45 4.62-4.08 8.02C15.2 18.98 12.9 20.75 11.02 20.75c-1.16 0-2.15-1.07-2.95-3.22l-1.61-5.9c-.6-2.15-1.24-3.22-1.92-3.22-.15 0-.67.31-1.57.94L2 8.14c.99-.87 1.96-1.74 2.92-2.61 1.32-1.14 2.31-1.74 2.97-1.8 1.56-.15 2.52.92 2.88 3.2.39 2.47.66 4 .81 4.6.45 2.04.94 3.06 1.48 3.06.42 0 1.05-.66 1.89-1.99.84-1.32 1.29-2.33 1.35-3.02.12-1.14-.33-1.72-1.35-1.72-.48 0-.98.11-1.48.33.99-3.23 2.87-4.8 5.65-4.71 2.06.06 3.03 1.4 2.91 4.01z" />
  </SvgIcon>
);

const isUrl = (value) => /^https?:\/\//i.test(value);
const handle = (value) => value.replace(/^@/, '');

const NETWORKS = [
  { key: 'instagram', label: 'Instagram', icon: Instagram, url: (h) => `https://instagram.com/${h}` },
  { key: 'facebook', label: 'Facebook', icon: Facebook, url: (h) => `https://facebook.com/${h}` },
  { key: 'tiktok', label: 'TikTok', icon: TikTokIcon, url: (h) => `https://tiktok.com/@${h}` },
  { key: 'youtube', label: 'YouTube', icon: YouTube, url: (h) => `https://youtube.com/@${h}` },
  { key: 'x', label: 'X', icon: XIcon, url: (h) => `https://x.com/${h}` },
  { key: 'linkedin', label: 'LinkedIn', icon: LinkedIn, url: (h) => `https://linkedin.com/in/${h}` },
  { key: 'vimeo', label: 'Vimeo', icon: VimeoIcon, url: (h) => `https://vimeo.com/${h}` },
  { key: 'website', label: 'Website', icon: Language, url: (h) => `https://${h}` },
];

// [{ key, label, href, Icon }] for every configured social profile.
export const socialLinks = (social = {}) => NETWORKS
  .filter((n) => social[n.key]?.trim())
  .map((n) => {
    const value = social[n.key].trim();
    return { key: n.key, label: n.label, Icon: n.icon, href: isUrl(value) ? value : n.url(handle(value)) };
  });
