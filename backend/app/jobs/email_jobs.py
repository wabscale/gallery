from app.services.mail_transport import deliver
from app.services.tasks import tracked, report


@tracked
def send_email_job(run, msg):
    report(run, 20, f"Sending to {msg['to']}")
    transport = deliver(msg)
    report(run, 100, f"Delivered to {msg['to']} via {'Gmail' if transport == 'gmail' else 'SMTP'}")
