import { parseServerDate, formatDateTime } from '../common/format';

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

// "in 7 days", "in 3 hours" for a future timestamp.
export const formatUntil = (iso) => {
  const seconds = (parseServerDate(iso).getTime() - Date.now()) / 1000;
  if (seconds <= 0) return 'now';
  if (seconds < 3600) return relative.format(Math.max(1, Math.round(seconds / 60)), 'minute');
  if (seconds < 86400) return relative.format(Math.round(seconds / 3600), 'hour');
  return relative.format(Math.round(seconds / 86400), 'day');
};

export const expiryText = (iso) => `${formatUntil(iso)} (${formatDateTime(iso)})`;

export const purposeLabel = (purpose) => (purpose === 'reset' ? 'Reset' : 'Invite');

// Where an invite puts someone: "Super admin", "Admin in Org", or "Editor".
export const accessLabel = (link) => {
  if (link.is_super_admin) return 'Super admin';
  const role = link.role === 'editor' ? 'Editor' : 'Admin';
  return link.organization_name ? `${role} in ${link.organization_name}` : role;
};

export const errorText = (err, fallback) => err?.response?.data?.error || fallback;
