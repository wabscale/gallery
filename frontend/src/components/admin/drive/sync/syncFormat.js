import { serverTime } from '../../common/format';

export const ACTIVE_STATUSES = ['queued', 'running', 'retrying'];
export const isRunActive = (run) => !!run && ACTIVE_STATUSES.includes(run.status);

const INTERVAL_LABELS = { 2: 'Every 2 minutes', 3: 'Every 3 minutes', 5: 'Every 5 minutes', 15: 'Every 15 minutes', 30: 'Every 30 minutes', 60: 'Every hour', 360: 'Every 6 hours', 1440: 'Once a day' };
export const intervalLabel = (minutes) => INTERVAL_LABELS[minutes] || `Every ${minutes} minutes`;

// Theme ids from backend/app/services/org_settings.py THEMES.
export const THEME_OPTIONS = [
  { value: 'neon', label: 'Neon' }, { value: 'editorial', label: 'Editorial' }, { value: 'minimal', label: 'Minimal' },
  { value: 'cinema', label: 'Cinema' }, { value: 'atelier', label: 'Atelier' }, { value: 'noir', label: 'Noir (dark)' },
  { value: 'midnight', label: 'Midnight (dark)' }, { value: 'ember', label: 'Ember (dark)' },
];

export const SORT_OPTIONS = [
  { value: 'name_asc', label: 'Name (A-Z)' }, { value: 'name_desc', label: 'Name (Z-A)' },
  { value: 'modified_asc', label: 'Date taken (oldest first)' }, { value: 'modified_desc', label: 'Date taken (newest first)' },
  { value: 'upload_asc', label: 'Imported (oldest first)' }, { value: 'upload_desc', label: 'Imported (newest first)' },
];

export const ASPECT_OPTIONS = ['1x1', '4x5', '5x4', '9x16', '16x9'].map((v) => ({ value: v, label: v.replace('x', ':') }));

export const HOVER_OPTIONS = [
  { value: 'crossfade', label: 'Crossfade' }, { value: 'flip', label: 'Flip-through' }, { value: 'glitch', label: 'Glitch' },
];

export const POSITION_OPTIONS = [
  { value: 'bottom_right', label: 'Bottom right' }, { value: 'bottom_left', label: 'Bottom left' },
  { value: 'top_right', label: 'Top right' }, { value: 'top_left', label: 'Top left' }, { value: 'center', label: 'Center' },
  { value: 'diagonal_lr', label: 'Diagonal (top-left to bottom-right)' }, { value: 'diagonal_rl', label: 'Diagonal (top-right to bottom-left)' },
];

export const coverSrc = (gallery) => (gallery?.cover_image_id
  ? `/images/thumbnails/${gallery.id}/${gallery.cover_image_id}?size=small&raw=true` : null);

const RECENT_INITIAL_MS = 10 * 60 * 1000;

// The pipeline shows while a sync runs, and for a while after the first import.
export const shouldShowPipeline = (run, source, dismissedId) => {
  if (!run || run.id === dismissedId) return false;
  if (isRunActive(run)) return true;
  const initial = run.meta?.initial || run.id === source?.initial_run_id;
  return !!initial && !!run.finished_at && Date.now() - serverTime(run.finished_at) < RECENT_INITIAL_MS;
};

export const plural = (n, word, many = `${word}s`) => `${n.toLocaleString()} ${n === 1 ? word : many}`;
