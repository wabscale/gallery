// Pure derivations from a Drive sync JobRun (see backend/app/jobs/drive_sync_jobs.py).

export const STAGES = [
  { key: 'scan', label: 'Scan folders' },
  { key: 'galleries', label: 'Create galleries' },
  { key: 'photos', label: 'Import photos' },
  { key: 'ready', label: 'Ready' },
];

// Where each backend stage sits on the four-node track. 'queued' is before the first.
const STAGE_POSITION = { queued: -1, scan: 0, galleries: 1, photos: 2, finishing: 3, done: 4 };
const FINISHED = ['succeeded', 'failed', 'cancelled', 'skipped'];

export const isFinished = (run) => FINISHED.includes(run?.status);
export const isFailed = (run) => run?.status === 'failed';

const plural = (n, one, many) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export const photoFraction = (meta) => {
  const total = meta.total || 0;
  return total ? Math.min(1, ((meta.done || 0) + (meta.failed || 0)) / total) : 1;
};

const scanFraction = (meta) => {
  const folders = meta.folders || [];
  if (!folders.length) return 0;
  return folders.filter((f) => f.state !== 'scanning').length / folders.length;
};

// Fill (0..1) of the connector leaving stage i while it is active.
const ACTIVE_FILL = [scanFraction, () => 0.5, photoFraction, () => 1];

const foundFolders = (meta) => (meta.folders || []).length + (meta.ignored || 0);

const sublabel = (key, meta, state) => {
  if (state === 'pending') return key === 'scan' ? 'Waiting to start' : '';
  if (key === 'scan') return state === 'done' ? `${plural(foundFolders(meta), 'folder', 'folders')} found` : `${foundFolders(meta)} found so far`;
  if (key === 'galleries') {
    if (state === 'active') return 'Creating...';
    return meta.created ? plural(meta.created, 'new gallery', 'new galleries') : 'No new galleries';
  }
  if (key === 'photos') return `${(meta.done || 0).toLocaleString()} / ${(meta.total || 0).toLocaleString()} photos`;
  return state === 'done' ? 'Done' : 'Finishing up';
};

const stageState = (index, position, run) => {
  if (isFinished(run) && !isFailed(run)) return 'done';
  if (index < position) return 'done';
  if (index === Math.max(position, 0) && (position >= 0 || isFailed(run))) return isFailed(run) ? 'error' : 'active';
  return 'pending';
};

// [{ key, label, state: done|active|pending|error, sublabel, fill }]
export const deriveStages = (run) => {
  const meta = run?.meta || {};
  const position = Math.min(STAGE_POSITION[meta.stage] ?? -1, 4);
  return STAGES.map((stage, index) => {
    const state = stageState(index, position, run);
    const fill = state === 'done' ? 1 : state === 'active' ? ACTIVE_FILL[index](meta) : 0;
    return { ...stage, state, fill, sublabel: sublabel(stage.key, meta, state) };
  });
};

const LANE_ORDER = { importing: 0, scanning: 1, queued: 2, done: 3, partial: 3, failed: 3, removed: 3, up_to_date: 4, empty: 4 };

export const sortFolders = (folders = []) => folders
  .map((folder, index) => ({ folder, index }))
  .sort((a, b) => (LANE_ORDER[a.folder.state] ?? 5) - (LANE_ORDER[b.folder.state] ?? 5) || a.index - b.index)
  .map(({ folder }) => folder);

export const laneFraction = (folder) => {
  if (!folder.total) return ['done', 'up_to_date'].includes(folder.state) ? 1 : 0;
  return Math.min(1, ((folder.done || 0) + (folder.failed || 0)) / folder.total);
};

export const laneCounts = (folder) => {
  const done = folder.done || 0;
  switch (folder.state) {
    case 'importing': return `${(done + (folder.failed || 0)).toLocaleString()} / ${folder.total.toLocaleString()}`;
    case 'queued': return `${plural(folder.total, 'photo', 'photos')} to import`;
    case 'scanning': return 'Scanning';
    case 'up_to_date': return `${plural(folder.photos || 0, 'photo', 'photos')}, up to date`;
    case 'empty': return 'No photos yet';
    case 'removed': return 'Gallery deleted';
    case 'failed': return done ? `${done} imported, ${folder.failed} failed` : 'Failed';
    case 'partial': return `${done} imported, ${folder.failed} failed`;
    default: return `${plural(done, 'photo', 'photos')} imported`;
  }
};

export const formatElapsed = (ms) => {
  if (!Number.isFinite(ms) || ms < 0) return '0:00';
  const total = Math.floor(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours ? `${hours}h ${String(minutes).padStart(2, '0')}m` : `${minutes}:${seconds}`;
};

export const lastLine = (text) => (text || '').trim().split('\n').pop();
