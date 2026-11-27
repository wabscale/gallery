"""Gallery ZIP archives, built in the background and cached per gallery state.

An archive is keyed by a fingerprint of the gallery's visible photos, so a
download request after uploads settle is served instantly from the
pre-built file, and any change produces a fresh build.
"""
import glob
import hashlib
import os

from flask import current_app
from stream_zip import stream_zip, ZIP_64

from app.models import db, Gallery, Image
from app.services.tasks import tracked, report, enqueue, cancel_scheduled, kv_set

TASK_TTL = 3600


def visible_images(gallery):
    return gallery.images.filter_by(is_hidden=False).order_by(None).order_by(Image.order, Image.id).all()


def fingerprint(images):
    parts = (f'{i.id}:{i.file_size}:{i.uploaded_at.isoformat()}:{i.original_filename}' for i in images)
    return hashlib.sha256('|'.join(parts).encode()).hexdigest()[:16]


def archive_path(gallery, images):
    name = f'gallery-{gallery.id}-{fingerprint(images)}.zip'
    return os.path.join(current_app.config['ZIP_OUTPUT_PATH'], name)


def set_task(task_id, **state):
    if task_id:
        kv_set(f'zip-task:{task_id}', state, TASK_TTL)


def _members(images):
    for image in images:
        def file_bytes(path=image.file_path):
            with open(path, 'rb') as f:
                while chunk := f.read(65536):
                    yield chunk
        yield image.original_filename, image.uploaded_at, 0o600, ZIP_64, file_bytes()


def _write_archive(run, images, path, task_id, download_name):
    temp_path = f'{path}.{os.getpid()}.tmp'
    total = sum(i.file_size for i in images) or 1
    written, last = 0, -1
    with open(temp_path, 'wb') as f:
        for chunk in stream_zip(_members(images)):
            f.write(chunk)
            written += len(chunk)
            percent = min(99, int(written * 100 / total))
            if percent >= last + 5:
                last = percent
                report(run, percent, f'Compressing {len(images)} photos')
                set_task(task_id, status='processing', progress=percent, download_name=download_name)
    os.replace(temp_path, path)


def _remove_stale(gallery, keep):
    for old in glob.glob(os.path.join(current_app.config['ZIP_OUTPUT_PATH'], f'gallery-{gallery.id}-*.zip')):
        if old != keep:
            os.remove(old)


@tracked
def build_gallery_zip(run, gallery_id, task_id=None):
    gallery = db.session.get(Gallery, gallery_id)
    if gallery is None:
        set_task(task_id, status='error', error='Gallery no longer exists')
        return
    images = visible_images(gallery)
    path = archive_path(gallery, images)
    download_name = f'{gallery.slug}.zip'
    try:
        if os.path.exists(path):
            report(run, 100, 'Archive already up to date')
        else:
            set_task(task_id, status='processing', progress=0, download_name=download_name)
            _write_archive(run, images, path, task_id, download_name)
            _remove_stale(gallery, path)
            report(run, 100, f'{len(images)} photos, {os.path.getsize(path) // (1024 * 1024)} MB')
    except Exception as error:
        set_task(task_id, status='error', error='The archive could not be created. Please try again.')
        raise error
    set_task(task_id, status='ready', progress=100, filename=os.path.basename(path), download_name=download_name)


def request_zip(gallery, task_id):
    """Serve the cached archive if current, otherwise build it now (front of queue)."""
    images = visible_images(gallery)
    path = archive_path(gallery, images)
    if os.path.exists(path):
        set_task(task_id, status='ready', progress=100, filename=os.path.basename(path),
                 download_name=f'{gallery.slug}.zip')
        return
    set_task(task_id, status='pending', progress=0, download_name=f'{gallery.slug}.zip')
    enqueue('zips', build_gallery_zip, gallery.id, task_id, kind='zip', title=f'Download ZIP for {gallery.name}',
            org_id=gallery.organization_id, gallery_id=gallery.id, at_front=True)


def schedule_zip_prebuild(gallery):
    """Debounced: rebuild the archive a little after the last change."""
    if not gallery.allow_download or not visible_images(gallery):
        return
    job_id = f'zip-prebuild-{gallery.id}'
    cancel_scheduled(job_id)
    enqueue('zips', build_gallery_zip, gallery.id, kind='zip', title=f'Prepare ZIP for {gallery.name}',
            org_id=gallery.organization_id, gallery_id=gallery.id, job_id=job_id,
            delay=current_app.config['ZIP_PREBUILD_DELAY_SECONDS'])
