import {
  MailOutline, ImageOutlined, FolderZipOutlined, BuildOutlined, CloudDownloadOutlined, Cached, DeleteSweepOutlined,
} from '@mui/icons-material';

export const KINDS = {
  email: { label: 'Email', icon: <MailOutline /> },
  image: { label: 'Photo processing', icon: <ImageOutlined /> },
  zip: { label: 'ZIP archive', icon: <FolderZipOutlined /> },
  import: { label: 'Drive import', icon: <CloudDownloadOutlined /> },
  regenerate: { label: 'Rebuild copies', icon: <Cached /> },
  cleanup: { label: 'File cleanup', icon: <DeleteSweepOutlined /> },
  maintenance: { label: 'Maintenance', icon: <BuildOutlined /> },
};

// color: a theme palette key; live: shows a pulsing dot.
export const STATUSES = {
  queued: { label: 'Queued', color: 'info', live: true },
  scheduled: { label: 'Scheduled', color: 'info' },
  running: { label: 'Running', color: 'primary', live: true },
  retrying: { label: 'Retrying', color: 'warning', live: true },
  succeeded: { label: 'Done', color: 'success' },
  failed: { label: 'Failed', color: 'error' },
  skipped: { label: 'Skipped', color: 'warning' },
  cancelled: { label: 'Cancelled', color: 'secondary' },
};

export const statusInfo = (status) => STATUSES[status] || { label: status, color: 'secondary' };

export const formatDuration = (ms) => {
  if (ms == null) return null;
  if (ms < 1000) return `${ms} ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(seconds < 10 ? 1 : 0)} s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${Math.round(seconds % 60)}s`;
};
