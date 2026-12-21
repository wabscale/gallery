"""Rebuilding a gallery's cached thumbnails and watermarked copies in the background.

`regenerate_gallery` runs as a staged pipeline recorded in JobRun.meta:

    what      'thumbnails' | 'watermarks' | 'all'
    auto      True when a settings change scheduled it; reason, run_at
    stage     key of the current stage, or 'done'
    stages    [{key, label, state: pending|active|done, total, done, failed, cursor}]
    photos    photos in the gallery when the run started
    failed    photos that failed in any stage (failed_ids keeps which)
    failures  the first few failures: [{image_id, name, stage, error}]

Photos are handled in id order and each stage remembers the last id it
finished (`cursor`), so a retried or recovered run skips work already done.
A photo that cannot be rendered is counted and skipped. Manual requests
reuse a run that is already waiting or running; settings changes schedule
one debounced run per gallery.
"""
import copy
import os
import secrets
import time
from datetime import datetime, timedelta

from flask import current_app
from rq.timeouts import JobTimeoutException
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm.attributes import flag_modified

from app.models import db, Gallery, Image, JobRun
from app.services.image_processor import EAGER_SIZES
from app.services.image_variants import ensure_thumbnail, ensure_watermarked_thumbnail, ensure_watermarked_full
from app.services.tasks import tracked, report, enqueue, cancel_scheduled
from app.utils.helpers import to_utc_iso

KIND = 'regenerate'
QUEUE = 'maintenance'
MODES = ('thumbnails', 'watermarks', 'all')
TIMEOUT = 6 * 3600
RETRIES = (30, 300)
SAVE_EVERY_SECONDS = 0.75
MAX_FAILURES_KEPT = 20
WATERMARK_THUMB_SIZES = ('medium', 'large')
CACHE_DIRS = {
    'thumbnails': ('thumbnails', 'watermarked_thumbnails'),
    'watermarks': ('watermarked', 'watermarked_thumbnails'),
    'all': ('thumbnails', 'watermarked', 'watermarked_thumbnails'),
}
# Overall progress: clearing fills the first few percent, rendering the rest.
CLEAR_END, RENDER_END = 5, 99


def merge_modes(a, b):
    return a if a == b or b is None else ('all' if a else b)


def covers(have, want):
    return have == want or have == 'all'


# -- the pipeline ------------------------------------------------------------

class Pipeline:
    """Live per-stage progress, stored in JobRun.meta."""

    def __init__(self, run):
        self.run = run
        self.meta = copy.deepcopy(run.meta or {})
        self._saved_at = 0.0

    def render_stages(self):
        return [s for s in self.meta['stages'] if s['key'] != 'clear']

    def progress(self):
        if self.meta['stage'] == 'done':
            return 100
        clear, render = self.meta['stages'][0], self.render_stages()
        span = (RENDER_END - CLEAR_END) / max(len(render), 1)
        return CLEAR_END * _fraction(clear) + sum(span * _fraction(s) for s in render)

    def enter(self, stage, total):
        if stage['state'] == 'pending':
            stage.update(state='active', total=total)
        self.meta['stage'] = stage['key']
        self.save(f"{stage['label']}: starting")

    def record(self, stage, image_id, name, error):
        if error is None:
            stage['done'] += 1
            return
        stage['failed'] += 1
        if image_id not in self.meta['failed_ids']:
            self.meta['failed_ids'].append(image_id)
            self.meta['failed'] = len(self.meta['failed_ids'])
        if len(self.meta['failures']) < MAX_FAILURES_KEPT:
            self.meta['failures'].append({'image_id': image_id, 'name': name, 'stage': stage['key'], 'error': error})

    def save(self, detail=None, force=True):
        now = time.monotonic()
        if not force and now - self._saved_at < SAVE_EVERY_SECONDS:
            return
        self._saved_at = now
        self.run.meta = copy.deepcopy(self.meta)
        flag_modified(self.run, 'meta')
        report(self.run, self.progress(), detail)


def _fraction(stage):
    if stage['state'] == 'done':
        return 1
    return min(1, (stage['done'] + stage['failed']) / stage['total']) if stage['total'] else 0


def _stage(key, label):
    return {'key': key, 'label': label, 'state': 'pending', 'total': 0, 'done': 0, 'failed': 0, 'cursor': 0}


def plan_stages(gallery, what):
    stages = [_stage('clear', 'Clear old copies')]
    if what in ('thumbnails', 'all'):
        stages.append(_stage('thumbnails', 'Thumbnails'))
    if gallery.watermark_enabled:
        label = 'Watermarked thumbnails' if what == 'thumbnails' else 'Watermarked copies'
        stages.append(_stage('watermarks', label))
    return stages


def _start(pipe, gallery):
    """Plan the stages on a fresh run; a resumed run keeps its saved plan."""
    if pipe.meta.get('stages'):
        return
    what = pipe.meta.get('what') if pipe.meta.get('what') in MODES else 'all'
    pipe.meta.update(what=what, stage='clear', photos=gallery.images.count(), failed=0, failed_ids=[],
                     failures=[], stages=plan_stages(gallery, what))


# -- stages ------------------------------------------------------------------

def _cached_files(gallery_id, what):
    base = os.path.join(current_app.config['GALLERY_DATA_PATH'], str(gallery_id))
    files = []
    for sub in CACHE_DIRS[what]:
        folder = os.path.join(base, sub)
        if os.path.isdir(folder):
            files += [os.path.join(folder, name) for name in sorted(os.listdir(folder))]
    return files


def _clear(pipe, stage, gallery_id):
    files = _cached_files(gallery_id, pipe.meta['what'])
    stage.update(total=len(files), done=0)  # a resumed run simply clears what is left
    pipe.enter(stage, len(files))
    for path in files:
        if os.path.isfile(path):
            os.remove(path)
        stage['done'] += 1
        pipe.save(f'Clearing old copies: {stage["done"]} of {len(files)}', force=False)
    stage['state'] = 'done'
    pipe.save(f'Cleared {len(files)} old copies')


def _render_steps(image, stage_key, what):
    if stage_key == 'thumbnails':
        return [lambda s=size: ensure_thumbnail(image, s) for size in EAGER_SIZES]
    steps = [lambda s=size: ensure_watermarked_thumbnail(image, s) for size in WATERMARK_THUMB_SIZES]
    if what != 'thumbnails' and not image.gallery.thumbnail_only:
        steps.append(lambda: ensure_watermarked_full(image))
    return steps


def _describe(error):
    if isinstance(error, FileNotFoundError):
        return 'The original file is missing'
    return (str(error) or type(error).__name__)[:300]


def _render_image(image, stage_key, what):
    """Render one photo's copies; returns an error message or None. A bad photo never stops the run."""
    try:
        for step in _render_steps(image, stage_key, what):
            step()
    except (JobTimeoutException, SQLAlchemyError):
        raise
    except Exception as error:
        current_app.logger.warning('Could not rebuild %s for image %s: %s', stage_key, image.id, error)
        return _describe(error)
    return None


def _image_ids(gallery_id, after):
    query = Image.query.with_entities(Image.id).filter(Image.gallery_id == gallery_id, Image.id > after)
    return [row.id for row in query.order_by(None).order_by(Image.id)]


def _render(pipe, stage, gallery_id):
    ids = _image_ids(gallery_id, stage['cursor'])
    pipe.enter(stage, len(ids))
    for image_id in ids:
        image = db.session.get(Image, image_id)
        if image is None:  # deleted while the run was going
            stage['total'] = max(0, stage['total'] - 1)
        else:
            name = image.original_filename
            pipe.record(stage, image_id, name, _render_image(image, stage['key'], pipe.meta['what']))
        stage['cursor'] = image_id
        handled = stage['done'] + stage['failed']
        pipe.save(f"{stage['label']}: {handled} of {stage['total']}", force=False)
    stage['state'] = 'done'
    pipe.save(f"{stage['label']}: done")


# -- the job -----------------------------------------------------------------

def _summary(pipe):
    meta, render = pipe.meta, pipe.render_stages()
    if not render:
        return f"Removed {meta['stages'][0]['total']} old copies"
    photos = max(s['total'] for s in render)
    text = f"{photos - meta['failed']} of {photos} photos rebuilt"
    return f"{text}, {meta['failed']} failed" if meta['failed'] else text


@tracked
def regenerate_gallery(run, gallery_id):
    gallery = db.session.get(Gallery, gallery_id)
    if gallery is None:
        report(run, 100, 'The gallery no longer exists')
        return
    pipe = Pipeline(run)
    _start(pipe, gallery)
    for stage in pipe.meta['stages']:
        if stage['state'] == 'done':
            continue
        if stage['key'] == 'clear':
            _clear(pipe, stage, gallery_id)
        else:
            _render(pipe, stage, gallery_id)
    pipe.meta['stage'] = 'done'
    pipe.save(_summary(pipe))
    _fail_if_nothing_worked(pipe.meta, pipe.render_stages())


def _fail_if_nothing_worked(meta, render):
    photos = max((s['total'] for s in render), default=0)
    if photos and meta['failed'] >= photos:
        raise RuntimeError(f"No photo could be rebuilt: {meta['failures'][0]['error']}")


# -- requesting runs ---------------------------------------------------------

def _title(gallery, what):
    label = {'thumbnails': 'thumbnails', 'watermarks': 'watermarks', 'all': 'thumbnails and watermarks'}[what]
    return f'Rebuild {label} for {gallery.name}'


def _runs(gallery_id, statuses):
    return JobRun.query.filter(JobRun.kind == KIND, JobRun.gallery_id == gallery_id,
                               JobRun.status.in_(statuses)).order_by(JobRun.id).all()


def _take_scheduled(gallery_id, what):
    """Cancel debounced runs for the gallery, folding what they would have done into `what`."""
    for run in _runs(gallery_id, ('scheduled',)):
        what = merge_modes(what, (run.meta or {}).get('what'))
        cancel_scheduled(run.rq_job_id)
    return what


def _widen(run, gallery, what):
    run.meta = {**(run.meta or {}), 'what': what}
    flag_modified(run, 'meta')
    run.title = _title(gallery, what)[:255]
    db.session.commit()
    return run


def queue_regeneration(gallery, what):
    """Rebuild now. An equal or wider run that is already waiting or running is returned instead."""
    for run in _runs(gallery.id, ('queued', 'running', 'retrying')):
        have = (run.meta or {}).get('what')
        if covers(have, what):
            return run
        if run.status == 'queued' and not (run.meta or {}).get('stages'):
            return _widen(run, gallery, merge_modes(have, what))
    what = _take_scheduled(gallery.id, what)
    return enqueue(QUEUE, regenerate_gallery, gallery.id, kind=KIND, title=_title(gallery, what),
                   org_id=gallery.organization_id, gallery_id=gallery.id, meta={'what': what, 'auto': False},
                   retries=RETRIES, timeout=TIMEOUT)


def schedule_regeneration(gallery, what, reason):
    """Debounced: rebuild a little after the last settings change (one pending run per gallery)."""
    if not gallery.images.count():
        return None
    what = _take_scheduled(gallery.id, what)
    delay = current_app.config['REGENERATE_DELAY_SECONDS']
    run_at = to_utc_iso(datetime.utcnow() + timedelta(seconds=delay))
    # A fresh job id each time: the previous run may still be executing under its own id.
    job_id = f'regenerate-{gallery.id}-{secrets.token_hex(4)}'
    return enqueue(QUEUE, regenerate_gallery, gallery.id, kind=KIND, title=_title(gallery, what),
                   org_id=gallery.organization_id, gallery_id=gallery.id, job_id=job_id, delay=delay,
                   meta={'what': what, 'auto': True, 'reason': reason, 'run_at': run_at},
                   retries=RETRIES, timeout=TIMEOUT)


def cancel_pending(gallery_id):
    """Drop debounced runs for a gallery that is going away."""
    _take_scheduled(gallery_id, None)
