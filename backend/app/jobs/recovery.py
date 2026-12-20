"""Picking up jobs that a worker restart or crash cut off.

A killed worker leaves its job's JobRun marked 'running' forever, which also
blocks Drive syncs (a 'running' sync means "already syncing"). Production runs
exactly one worker container (compose sets container_name, so it cannot be
scaled), so when the worker starts, nothing can legitimately be running: every
'running' JobRun was interrupted. Each is closed as cancelled and queued again.
Imports are safe to repeat because they skip photos that are already there.
"""
from datetime import datetime

from flask import current_app
from rq.exceptions import NoSuchJobError
from rq.job import Job

from app.models import db, DriveSyncSource, JobRun
from app.services import drive_sync
from app.services.tasks import enqueue, redis_connection

INTERRUPTED = 'Interrupted by a worker restart'


def _close(run, note):
    run.status, run.finished_at = 'cancelled', datetime.utcnow()
    run.error = None
    run.detail = f'{INTERRUPTED}. {note}'[:500]
    db.session.commit()


def _resume_drive_sync(run):
    source = DriveSyncSource.query.filter_by(organization_id=run.organization_id).first()
    if source is None:
        _close(run, 'The Drive folder was disconnected, so it was not resumed.')
        return None
    initial = bool((run.meta or {}).get('initial'))
    _close(run, 'The sync was resumed and skips photos already imported.')
    return drive_sync.start_sync(source, None, initial=initial)


def _requeue(run):
    """Queue the same job function and arguments again as a new JobRun."""
    try:
        job = Job.fetch(run.rq_job_id, connection=redis_connection())
        func, args, queue, timeout = job.func, job.args[1:], job.origin, job.timeout or 1800
    except (NoSuchJobError, ValueError, AttributeError, ImportError) as error:
        current_app.logger.warning('Cannot requeue interrupted job %s: %s', run.id, error)
        _close(run, 'It could not be restarted automatically.')
        return None
    _close(run, 'It was queued again.')
    return enqueue(queue, func, *args, kind=run.kind, title=run.title, org_id=run.organization_id,
                   gallery_id=run.gallery_id, meta=run.meta, timeout=timeout)


def recover_interrupted_jobs():
    """Run once at worker startup, before it takes new jobs. Returns the number recovered."""
    runs = JobRun.query.filter_by(status='running').order_by(JobRun.id).all()
    for run in runs:
        is_sync = run.kind == 'import' and run.gallery_id is None and (run.meta or {}).get('drive_sync')
        replacement = _resume_drive_sync(run) if is_sync else _requeue(run)
        current_app.logger.info('Recovered interrupted job %s (%s) as %s', run.id, run.title,
                                replacement.id if replacement else 'nothing')
    return len(runs)
