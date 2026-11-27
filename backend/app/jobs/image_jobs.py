from app.models import db, Image
from app.services.image_variants import process_steps
from app.services.storage import check_storage_alert
from app.services.tasks import tracked, report


@tracked
def process_upload(run, image_id):
    """Pre-render thumbnails (and watermarked copies) for a freshly uploaded photo."""
    image = db.session.get(Image, image_id)
    if image is None:
        report(run, 100, 'Photo was deleted before processing')
        return
    steps = process_steps(image)
    for index, (label, step) in enumerate(steps):
        report(run, index * 100 / len(steps), f'Rendering {label}')
        step()
    report(run, 100, f'{len(steps)} versions ready')
    check_storage_alert(image.gallery.organization)
    from app.jobs.zip_jobs import schedule_zip_prebuild
    schedule_zip_prebuild(image.gallery)
