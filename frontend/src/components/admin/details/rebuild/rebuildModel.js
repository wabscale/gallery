// Pure derivations from a rebuild JobRun (see backend/app/jobs/regenerate_jobs.py).

export const KIND = 'regenerate';
const WAITING = ['queued', 'retrying'];
const WORKING = ['queued', 'running', 'retrying'];
const FINISHED = ['succeeded', 'failed', 'cancelled', 'skipped'];
// A finished rebuild stays on the photos page this long unless dismissed.
export const RECENT_MS = 20 * 60 * 1000;

export const WHAT_LABEL = { thumbnails: 'thumbnails', watermarks: 'watermarks', all: 'thumbnails and watermarks' };

export const isFinished = (run) => FINISHED.includes(run?.status);
export const isFailed = (run) => run?.status === 'failed';
export const whatOf = (run) => run?.meta?.what || 'all';
export const covers = (have, want) => have === want || have === 'all';

const rebuilds = (jobs) => jobs.filter((j) => j.kind === KIND);

// The run doing (or about to do) the work, preferring one that is running.
export const workingRebuild = (jobs) => {
  const working = rebuilds(jobs).filter((j) => WORKING.includes(j.status));
  return working.find((j) => j.status === 'running') || working[working.length - 1] || null;
};

// A debounced rebuild waiting for settings to settle.
export const scheduledRebuild = (jobs) => rebuilds(jobs).find((j) => j.status === 'scheduled') || null;

export const latestRebuild = (jobs) => rebuilds(jobs)[0] || null;

// Queued (or between retries) without having started any stage yet.
export const isWaiting = (run) => WAITING.includes(run?.status) && !run?.meta?.stages?.some((s) => s.state !== 'pending');

const plural = (n, one, many) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

// Stages planned before the worker has started (the server plans the real list).
const plannedStages = (what) => [
  { key: 'clear', label: 'Clear old copies', state: 'pending', total: 0, done: 0, failed: 0 },
  ...(what !== 'watermarks' ? [{ key: 'thumbnails', label: 'Thumbnails', state: 'pending', total: 0, done: 0, failed: 0 }] : []),
  ...(what !== 'thumbnails' ? [{ key: 'watermarks', label: 'Watermarked copies', state: 'pending', total: 0, done: 0, failed: 0 }] : []),
];

export const stagesOf = (run) => run?.meta?.stages || plannedStages(whatOf(run));

const fraction = (stage) => {
  if (stage.state === 'done') return 1;
  return stage.total ? Math.min(1, (stage.done + stage.failed) / stage.total) : 0;
};

const sublabel = (stage, state) => {
  if (state === 'pending') return stage.key === 'clear' ? 'Waiting to start' : '';
  if (stage.key === 'clear') return state === 'done' ? `${plural(stage.total, 'file', 'files')} removed` : 'Removing...';
  const handled = `${(stage.done + stage.failed).toLocaleString()} / ${stage.total.toLocaleString()} photos`;
  return stage.failed ? `${handled}, ${stage.failed} failed` : handled;
};

const stateOf = (stage, run) => {
  if (stage.state === 'active' && isFailed(run)) return 'error';
  if (stage.state === 'active' && !isFinished(run)) return 'active';
  return stage.state === 'done' || (isFinished(run) && !isFailed(run)) ? 'done' : 'pending';
};

// [{ key, label, state: done|active|pending|error, sublabel, fill }] ending with a Ready node.
export const deriveStages = (run) => {
  const stages = stagesOf(run).map((stage) => {
    const state = stateOf(stage, run);
    return { key: stage.key, label: stage.label, state, sublabel: sublabel(stage, state), fill: state === 'done' ? 1 : state === 'active' ? fraction(stage) : 0 };
  });
  const ready = isFinished(run) && !isFailed(run);
  return [...stages, { key: 'ready', label: 'Ready', state: ready ? 'done' : 'pending', sublabel: ready ? 'Done' : '', fill: 0 }];
};

const renderStages = (run) => stagesOf(run).filter((s) => s.key !== 'clear');

// The photo counter: the current step while running, the end result once finished.
export const photoStat = (run) => {
  const meta = run?.meta || {};
  const render = renderStages(run);
  const failed = meta.failed || 0;
  if (!render.length) return { label: 'Photos rebuilt', value: 0, of: 0 };
  if (isFinished(run)) {
    const total = Math.max(...render.map((s) => s.total));
    return { label: 'Photos rebuilt', value: Math.max(0, total - failed), of: total };
  }
  const current = render.find((s) => s.state === 'active') || render.find((s) => s.state === 'pending') || render[0];
  return { label: current.label, value: current.done + current.failed, of: current.total || meta.photos || 0 };
};

export const clearedCount = (run) => (stagesOf(run).find((s) => s.key === 'clear')?.done) || 0;

export const headline = (run) => {
  const label = WHAT_LABEL[whatOf(run)];
  if (isFailed(run)) return `Rebuilding ${label} failed`;
  if (isFinished(run)) return `${label.charAt(0).toUpperCase()}${label.slice(1)} rebuilt`;
  return `Rebuilding ${label}`;
};

// The last line of a server error, without the Python exception class name.
export const lastLine = (text) => (text || '').trim().split('\n').pop().replace(/^\w+(Error|Exception): /, '');
