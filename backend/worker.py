"""Background worker: python -m worker (see the `worker` service in compose.yml).

Uses rq's SimpleWorker (jobs run in this process, no fork per job), which
keeps one database pool and app instance for the worker's lifetime. The
scheduler handles delayed jobs such as debounced ZIP pre-builds.
"""
import logging

from rq import SimpleWorker

from app import create_app
from app.jobs.drive_sync_jobs import schedule_drive_sync_tick
from app.jobs.image_jobs import schedule_orientation_fix
from app.jobs.recovery import recover_interrupted_jobs
from app.jobs.maintenance_jobs import schedule_maintenance
from app.models import JobRun
from app.services.tasks import QUEUES, get_queue, redis_connection, set_worker_app


def main():
    app = create_app(run_startup=False)
    set_worker_app(app)
    logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(name)s: %(message)s')
    with app.app_context():
        # Before taking new work: restart whatever the previous worker was cut off from.
        recover_interrupted_jobs()
        if not JobRun.query.filter_by(rq_job_id='maintenance-prune', status='scheduled').first():
            schedule_maintenance()
        schedule_drive_sync_tick(on_startup=True)
        schedule_orientation_fix()
        queues = [get_queue(name) for name in QUEUES]
        worker = SimpleWorker(queues, connection=redis_connection())
    worker.work(with_scheduler=True)


if __name__ == '__main__':
    main()
