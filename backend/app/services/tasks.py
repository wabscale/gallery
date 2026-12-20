"""Background jobs on python-rq, with a JobRun row per job for the admin UI.

Job functions live in app/jobs and take the JobRun id as their first
argument. They are wrapped with `tracked`, which records start, progress,
success and failure (including retries) on the JobRun so the dashboards can
show live activity and issues. With TASKS_EAGER (tests) jobs run inline.
"""
import json
import time
import traceback
from datetime import datetime, timedelta
from functools import wraps

from flask import current_app, has_app_context
from redis import Redis
from rq import Queue, Retry, get_current_job
from rq.exceptions import NoSuchJobError
from rq.job import Job

from app.models import db, JobRun

# Worker priority order: user-facing email first, then uploads, then ZIPs.
QUEUES = ('emails', 'images', 'imports', 'zips', 'maintenance')
_memory_kv = {}
_worker_app = None


def set_worker_app(app):
    global _worker_app
    _worker_app = app


def redis_connection():
    return Redis.from_url(current_app.config['REDIS_URL'])


def get_queue(name):
    return Queue(name, connection=redis_connection())


# -- small key/value store (redis, or memory when eager) -------------------

def kv_set(key, value, ttl=3600):
    if current_app.config['TASKS_EAGER']:
        _memory_kv[key] = (json.dumps(value), time.time() + ttl)
    else:
        redis_connection().setex(f'kv:{key}', ttl, json.dumps(value))


def kv_get(key):
    if current_app.config['TASKS_EAGER']:
        raw, expires = _memory_kv.get(key, (None, 0))
        return json.loads(raw) if raw and expires > time.time() else None
    raw = redis_connection().get(f'kv:{key}')
    return json.loads(raw) if raw else None


def kv_pop(key):
    value = kv_get(key)
    if current_app.config['TASKS_EAGER']:
        _memory_kv.pop(key, None)
    else:
        redis_connection().delete(f'kv:{key}')
    return value


# -- enqueueing --------------------------------------------------------------

def _rq_options(run, job_id, retries, at_front, timeout):
    options = {'job_id': job_id or f'run-{run.id}', 'result_ttl': 3600, 'failure_ttl': 7 * 86400,
               'job_timeout': timeout, 'at_front': at_front}
    if retries:
        options['retry'] = Retry(max=len(retries), interval=list(retries))
    return options


def enqueue(queue, func, *args, kind, title, org_id=None, gallery_id=None, meta=None,
            retries=None, delay=None, job_id=None, at_front=False, timeout=1800):
    """Record a JobRun and hand the job to rq (or run it now when eager)."""
    run = JobRun(kind=kind, title=title[:255], organization_id=org_id, gallery_id=gallery_id, meta=meta,
                 status='scheduled' if delay else 'queued', rq_job_id=job_id)
    db.session.add(run)
    db.session.commit()
    if current_app.config['TASKS_EAGER']:
        # Delayed jobs are only recorded when eager; running them inline would
        # loop for self-rescheduling jobs and defeat debouncing.
        if not delay:
            func(run.id, *args)
        return run
    options = _rq_options(run, job_id, retries, at_front, timeout)
    q = get_queue(queue)
    job = q.enqueue_in(timedelta(seconds=delay), func, run.id, *args, **options) if delay \
        else q.enqueue(func, run.id, *args, **options)
    run.rq_job_id = job.id
    db.session.commit()
    return run


def cancel_scheduled(job_id):
    """Drop a not-yet-started scheduled job and its JobRun (used for debouncing)."""
    runs = JobRun.query.filter_by(rq_job_id=job_id, status='scheduled').all()
    if not runs:
        return
    if not current_app.config['TASKS_EAGER']:
        try:
            Job.fetch(job_id, connection=redis_connection()).delete()
        except NoSuchJobError:
            pass
    for run in runs:
        db.session.delete(run)
    db.session.commit()


# -- tracking inside the job -------------------------------------------------

def report(run, progress=None, detail=None):
    """Update live progress shown in the admin UI."""
    if progress is not None:
        run.progress = max(0, min(100, int(progress)))
    if detail is not None:
        run.detail = detail[:500]
    db.session.commit()


def _retries_left():
    job = get_current_job()
    return bool(job and job.retries_left)


def _record_failure(run_id, error):
    db.session.rollback()
    run = db.session.get(JobRun, run_id)
    if run is None:
        return
    run.error = ''.join(traceback.format_exception_only(type(error), error)).strip()[:4000]
    run.status = 'retrying' if _retries_left() else 'failed'
    run.finished_at = None if run.status == 'retrying' else datetime.utcnow()
    db.session.commit()
    if run.status == 'failed':
        from app.services import notifications
        notifications.job_failed(run)


def _run_tracked(fn, run_id, args, kwargs):
    run = db.session.get(JobRun, run_id)
    if run is None or run.status == 'cancelled':
        return None
    run.status, run.started_at, run.error = 'running', datetime.utcnow(), None
    run.attempts += 1
    db.session.commit()
    try:
        result = fn(run, *args, **kwargs)
    except Exception as error:
        current_app.logger.exception('Background job %s (%s) failed', run_id, fn.__name__)
        _record_failure(run_id, error)
        if current_app.config['TASKS_EAGER']:
            return None  # recorded as failed; don't break the request that queued it
        raise
    run.status, run.progress, run.finished_at = 'succeeded', 100, datetime.utcnow()
    db.session.commit()
    return result


def in_worker_context(fn):
    """Run an untracked job (no JobRun row) inside the worker's app context."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if has_app_context():
            return fn(*args, **kwargs)
        with _worker_app.app_context():
            try:
                return fn(*args, **kwargs)
            finally:
                db.session.remove()
    return wrapper


def schedule_untracked(queue, func, delay, job_id):
    """Run func later without recording a JobRun (quiet periodic checks). No-op when eager."""
    if current_app.config['TASKS_EAGER']:
        return
    get_queue(queue).enqueue_in(timedelta(seconds=delay), func, job_id=job_id, result_ttl=0,
                                failure_ttl=86400, job_timeout=600)


def pending_job_ids(queue):
    """Ids of jobs waiting in the queue or scheduled for later."""
    if current_app.config['TASKS_EAGER']:
        return []
    q = get_queue(queue)
    return q.scheduled_job_registry.get_job_ids() + q.job_ids


def tracked(fn):
    """Wrap a job function: app context, JobRun bookkeeping, session cleanup."""
    @wraps(fn)
    def wrapper(run_id, *args, **kwargs):
        if has_app_context() and current_app.config['TASKS_EAGER']:
            return _run_tracked(fn, run_id, args, kwargs)
        with _worker_app.app_context():
            try:
                return _run_tracked(fn, run_id, args, kwargs)
            finally:
                db.session.remove()
    return wrapper
