from datetime import datetime, timedelta

from app.models import db, JobRun
from app.services.tasks import tracked, report, enqueue

INTERVAL_SECONDS = 6 * 3600


@tracked
def prune_job_history(run):
    """Keep the activity views fast: drop old finished jobs, then run again later."""
    now = datetime.utcnow()
    done = JobRun.query.filter(JobRun.status.in_(('succeeded', 'skipped', 'cancelled')),
                               JobRun.created_at < now - timedelta(days=14)).delete(synchronize_session=False)
    failed = JobRun.query.filter(JobRun.status == 'failed',
                                 JobRun.created_at < now - timedelta(days=60)).delete(synchronize_session=False)
    db.session.commit()
    report(run, 100, f'Removed {done} finished and {failed} failed job records')
    schedule_maintenance()


def schedule_maintenance():
    enqueue('maintenance', prune_job_history, kind='maintenance', title='Prune job history',
            job_id='maintenance-prune', delay=INTERVAL_SECONDS)
