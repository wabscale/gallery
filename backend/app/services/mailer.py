"""Queue themed emails for delivery by the worker."""
from flask import current_app

from app.models import db, JobRun
from app.services.email_render import render_email
from app.services.mail_transport import active_transport
from app.services.tasks import enqueue

# Delivery retries: 1 min, 5 min, 30 min.
RETRIES = (60, 300, 1800)


def send_email(to, content, org=None, reply_to=None):
    """Render with the organization's theme and enqueue. Returns the JobRun."""
    if not to:
        return None
    msg = {**render_email(content, org), 'to': to, 'reply_to': reply_to}
    title = f"Email: {content['subject']}"
    meta = {'to': to, 'subject': content['subject']}
    org_id = org.id if org else None
    if active_transport() is None:
        # Visible in the activity views so admins can see what was missed.
        current_app.logger.warning('Email not sent (no email account connected): %s to %s', content['subject'], to)
        run = JobRun(kind='email', title=title, organization_id=org_id, meta=meta, status='skipped',
                     detail='No email account connected')
        db.session.add(run)
        db.session.commit()
        return run
    from app.jobs.email_jobs import send_email_job
    return enqueue('emails', send_email_job, msg, kind='email', title=title, org_id=org_id, meta=meta,
                   retries=RETRIES)
