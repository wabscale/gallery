import os
from datetime import datetime

from flask import current_app
from PIL import Image as PILImage

from app.models import db, Image, JobRun, SchemaMigration
from app.services.image_processor import display_size, orientation
from app.services.image_variants import process_steps, derived_paths
from app.services.storage import check_storage_alert
from app.services.tasks import tracked, report, enqueue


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


ORIENTATION_FIX_ID = 'job_exif_orientation_fix'


def _fix_orientation(image, data_path):
    """Correct one photo's stored size and drop its sideways cached copies.
    Returns True when the photo had an EXIF rotation."""
    if not os.path.exists(image.file_path):
        return False
    with PILImage.open(image.file_path) as img:
        if orientation(img) == 1:
            return False
        image.width, image.height = display_size(img)
    for path in derived_paths(os.path.join(data_path, str(image.gallery_id)), image):
        if os.path.exists(path):
            os.remove(path)
    return True


@tracked
def fix_image_orientation(run):
    """One-time pass over existing photos: thumbnails made before EXIF rotation
    was honored are deleted (they re-render upright on next view)."""
    data_path = current_app.config['GALLERY_DATA_PATH']
    ids = [row.id for row in Image.query.with_entities(Image.id).order_by(Image.id)]
    fixed = 0
    for index, image_id in enumerate(ids):
        image = db.session.get(Image, image_id)
        if image is not None and _fix_orientation(image, data_path):
            fixed += 1
        if index % 50 == 0:
            report(run, index * 100 / max(len(ids), 1), f'Checked {index} of {len(ids)} photos')
    db.session.add(SchemaMigration(id=ORIENTATION_FIX_ID, applied_at=datetime.utcnow()))
    db.session.commit()
    report(run, 100, f'Checked {len(ids)} photos, corrected {fixed} rotated ones')


def schedule_orientation_fix():
    """Queue the one-time fix unless it already ran (or is already queued)."""
    if db.session.get(SchemaMigration, ORIENTATION_FIX_ID) or \
            JobRun.query.filter(JobRun.kind == 'maintenance', JobRun.title == 'Fix photo rotation',
                                JobRun.status.in_(('queued', 'running'))).first():
        return
    enqueue('maintenance', fix_image_orientation, kind='maintenance', title='Fix photo rotation')
