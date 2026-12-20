"""Importing a Google Drive folder into a gallery."""
import os
import tempfile
from datetime import datetime

from flask import current_app
from werkzeug.utils import secure_filename

from app.models import db, Admin, Gallery
from app.services import google_drive as drive, notifications
from app.services.image_store import ImageRejected, add_image, existing_names, quota_left
from app.services.image_variants import process_steps
from app.services.storage import check_storage_alert
from app.services.tasks import tracked, report


def _modified(drive_file):
    stamp = drive_file.get('modifiedTime')
    return datetime.strptime(stamp[:19], '%Y-%m-%dT%H:%M:%S') if stamp else None


def import_one(gallery, drive_file, folder, uploader_id):
    """Download, store and pre-render one photo."""
    temp_dir = current_app.config['TEMP_UPLOAD_PATH']
    os.makedirs(temp_dir, exist_ok=True)
    fd, temp_path = tempfile.mkstemp(dir=temp_dir, suffix='.download')
    os.close(fd)
    try:
        drive.download(drive_file['id'], folder['id'], folder.get('resource_key'), temp_path)
        image = add_image(gallery, temp_path, drive.import_filename(drive_file), uploader_id, _modified(drive_file))
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)
    for _, render in process_steps(image):
        render()
    return image


def _plan(gallery, folder):
    files, other = drive.list_images(folder['id'], folder.get('resource_key'))
    have = existing_names(gallery)
    todo = [f for f in files if secure_filename(drive.import_filename(f)) not in have]
    return todo, len(files) - len(todo), other


def _run_import(run, gallery, folder, todo, uploader_id):
    imported, failed = 0, []
    budget = quota_left(gallery)
    for index, drive_file in enumerate(todo):
        size = int(drive_file.get('size') or 0)
        if budget is not None and size > budget:
            failed.append((drive_file['name'], 'storage quota reached'))
            break
        report(run, index * 100 / len(todo), f"Importing {index + 1} of {len(todo)}: {drive_file['name']}")
        try:
            import_one(gallery, drive_file, folder, uploader_id)
            imported += 1
            budget = None if budget is None else budget - size
        except (ImageRejected, drive.DriveError, OSError) as error:
            db.session.rollback()
            current_app.logger.warning('Drive import skipped %s: %s', drive_file['name'], error)
            failed.append((drive_file['name'], str(error)))
    return imported, failed


def finish_gallery(gallery):
    if not gallery.cover_image_id:
        first = gallery.images.order_by(None).order_by('order').first()
        gallery.cover_image_id = first.id if first else None
        db.session.commit()
    check_storage_alert(gallery.organization)
    from app.jobs.zip_jobs import schedule_zip_prebuild
    schedule_zip_prebuild(gallery)


@tracked
def import_drive_folder(run, gallery_id, folder_id, resource_key, uploader_id):
    gallery = db.session.get(Gallery, gallery_id)
    if gallery is None:
        report(run, 100, 'Gallery was deleted before the import started')
        return
    folder = {'id': folder_id, 'resource_key': resource_key}
    report(run, 1, 'Reading the Drive folder')
    todo, already, other = _plan(gallery, folder)
    imported, failed = _run_import(run, gallery, folder, todo, uploader_id) if todo else (0, [])
    finish_gallery(gallery)
    summary = f'{imported} imported' + (f', {already} already here' if already else '') \
        + (f', {other} non-photo files skipped' if other else '') + (f', {len(failed)} failed' if failed else '')
    report(run, 100, summary)
    actor = db.session.get(Admin, uploader_id)
    if actor:
        notifications.drive_import_finished(actor, gallery, imported, already, other, failed)
    if todo and not imported:
        raise RuntimeError(f'No photos could be imported: {failed[0][1] if failed else "unknown error"}')
