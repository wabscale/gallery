"""Background job activity: per organization for admins, platform-wide for super admins."""
from datetime import datetime, timedelta
from flask import Blueprint, request, jsonify, current_app
from rq import Worker
from rq.registry import FailedJobRegistry, ScheduledJobRegistry, StartedJobRegistry
from sqlalchemy import func
from app.models import db, JobRun, Organization
from app.services.tasks import QUEUES, get_queue, redis_connection
from app.services.tenancy import admin_org
from app.utils.decorators import admin_required, super_admin_required
from app.utils.helpers import to_utc_iso

bp = Blueprint('jobs', __name__, url_prefix='/api')

MAX_LIMIT = 200
# Kinds whose JobRun.meta is a live pipeline the gallery page draws.
PIPELINE_KINDS = ('regenerate',)
QUEUE_FOR_KIND = {'email': 'emails', 'image': 'images', 'import': 'imports', 'zip': 'zips',
                  'maintenance': 'maintenance', 'regenerate': 'maintenance', 'cleanup': 'maintenance'}


def _pipeline_meta(run):
    if run.kind not in PIPELINE_KINDS or not run.meta:
        return None
    return {key: value for key, value in run.meta.items() if key != 'failed_ids'}


def serialize_run(run, org_names=None):
    end = run.finished_at or (datetime.utcnow() if run.started_at else None)
    return {
        'id': run.id, 'kind': run.kind, 'title': run.title, 'status': run.status, 'progress': run.progress,
        'detail': run.detail, 'error': run.error, 'attempts': run.attempts, 'gallery_id': run.gallery_id,
        'organization_id': run.organization_id,
        'organization_name': (org_names or {}).get(run.organization_id),
        'to': (run.meta or {}).get('to'),
        'meta': _pipeline_meta(run),
        'created_at': to_utc_iso(run.created_at), 'started_at': to_utc_iso(run.started_at),
        'finished_at': to_utc_iso(run.finished_at),
        'duration_ms': int((end - run.started_at).total_seconds() * 1000) if run.started_at and end else None,
    }


def _filtered(query):
    args = request.args
    if args.get('status') == 'active':
        query = query.filter(JobRun.status.in_(JobRun.ACTIVE))
    elif args.get('status') == 'issues':
        query = query.filter(JobRun.status.in_(('failed', 'retrying', 'skipped')))
    elif args.get('status'):
        query = query.filter(JobRun.status == args['status'])
    if args.get('kind') in JobRun.KINDS:
        query = query.filter(JobRun.kind == args['kind'])
    if args.get('gallery_id', type=int):
        query = query.filter(JobRun.gallery_id == args.get('gallery_id', type=int))
    if args.get('organization_id', type=int):
        query = query.filter(JobRun.organization_id == args.get('organization_id', type=int))
    return query


def _summary(query):
    since = datetime.utcnow() - timedelta(hours=24)
    counts = dict(query.filter(JobRun.created_at >= since).with_entities(JobRun.status, func.count(JobRun.id))
                  .group_by(JobRun.status).all())
    active = query.filter(JobRun.status.in_(JobRun.ACTIVE)).count()
    return {'active': active, 'succeeded_24h': counts.get('succeeded', 0),
            'failed_24h': counts.get('failed', 0), 'skipped_24h': counts.get('skipped', 0),
            'retrying': counts.get('retrying', 0)}


def _listing(base_query, org_names=None):
    limit = min(request.args.get('limit', 50, type=int), MAX_LIMIT)
    runs = _filtered(base_query).order_by(JobRun.created_at.desc(), JobRun.id.desc()).limit(limit).all()
    return {'jobs': [serialize_run(r, org_names) for r in runs], 'summary': _summary(base_query)}


def _retry(run):
    if run.status != 'failed':
        return jsonify({'error': 'Only failed jobs can be retried'}), 400
    if current_app.config['TASKS_EAGER'] or not run.rq_job_id:
        return jsonify({'error': 'This job cannot be retried'}), 400
    registry = FailedJobRegistry(queue=get_queue(_queue_for(run)))
    try:
        registry.requeue(run.rq_job_id)
    except Exception as error:  # job expired from the failed registry
        current_app.logger.warning('Retry of job run %s failed: %s', run.id, error)
        return jsonify({'error': 'This job is too old to retry'}), 410
    run.status, run.error, run.finished_at, run.progress = 'queued', None, None, 0
    db.session.commit()
    return jsonify(serialize_run(run)), 200


def _queue_for(run):
    return QUEUE_FOR_KIND[run.kind]


# -- organization activity ---------------------------------------------------

@bp.route('/admin/jobs', methods=['GET'])
@admin_required
def org_jobs():
    return jsonify(_listing(JobRun.query.filter(JobRun.organization_id == admin_org().id))), 200


@bp.route('/admin/jobs/<int:run_id>/retry', methods=['POST'])
@admin_required
def retry_org_job(run_id):
    run = JobRun.query.filter_by(id=run_id, organization_id=admin_org().id).first_or_404()
    return _retry(run)


# -- platform ----------------------------------------------------------------

@bp.route('/platform/jobs', methods=['GET'])
@super_admin_required
def platform_jobs():
    org_names = dict(db.session.query(Organization.id, Organization.name).all())
    return jsonify(_listing(JobRun.query, org_names)), 200


@bp.route('/platform/jobs/<int:run_id>/retry', methods=['POST'])
@super_admin_required
def retry_platform_job(run_id):
    return _retry(JobRun.query.get_or_404(run_id))


def _queue_stats(connection):
    stats = []
    for name in QUEUES:
        queue = get_queue(name)
        stats.append({
            'name': name, 'queued': queue.count,
            'running': StartedJobRegistry(queue=queue).count,
            'scheduled': ScheduledJobRegistry(queue=queue).count,
            'failed': FailedJobRegistry(queue=queue).count,
        })
    return stats


def _workers(connection):
    workers = []
    for w in Worker.all(connection=connection):
        job = w.get_current_job()
        workers.append({
            'name': w.name, 'state': str(w.get_state()), 'queues': w.queue_names(),
            'current_job': job.description if job else None,
            'last_heartbeat': to_utc_iso(w.last_heartbeat), 'birth': to_utc_iso(w.birth_date),
            'successful_jobs': w.successful_job_count, 'failed_jobs': w.failed_job_count,
        })
    return workers


@bp.route('/platform/system', methods=['GET'])
@super_admin_required
def system_status():
    if current_app.config['TASKS_EAGER']:
        return jsonify({'mode': 'eager', 'redis': True, 'workers': [], 'queues': []}), 200
    try:
        connection = redis_connection()
        connection.ping()
    except Exception as error:
        current_app.logger.exception('Redis unavailable for system status')
        return jsonify({'mode': 'worker', 'redis': False, 'redis_error': str(error), 'workers': [], 'queues': []}), 200
    return jsonify({'mode': 'worker', 'redis': True, 'workers': _workers(connection),
                    'queues': _queue_stats(connection)}), 200
