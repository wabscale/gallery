"""Organization-wide Google Drive sync.

An organization connects one Drive folder. Every subfolder inside it becomes
a private gallery named after the folder, and new photos dropped into those
subfolders are imported on the next check. Deleting a synced gallery marks
its folder 'ignored' so it is never imported again (until an admin allows it).
"""
import os
from datetime import datetime, timedelta

from werkzeug.utils import secure_filename

from app.models import db, Admin, DriveSyncFolder, DriveSyncSource, Gallery, JobRun, OrganizationMembership
from app.services import google_drive as drive
from app.services.gallery_defaults import apply_defaults
from app.services.gallery_access import default_credits, free_slug, gallery_dir, set_credits
from app.services.image_store import existing_names
from app.services.tasks import enqueue
from app.utils.helpers import slugify, to_utc_iso

SYNC_TIMEOUT_SECONDS = 6 * 3600
# A sync that hits a passing Drive or network error tries again; it resumes
# where it stopped because imported photos are skipped.
RETRY_DELAYS = (60, 300, 900)


def active_run(source):
    if source is None or not source.current_run_id:
        return None
    run = db.session.get(JobRun, source.current_run_id)
    return run if run and run.status in JobRun.ACTIVE else None


def is_due(source, now):
    if not source.enabled or active_run(source):
        return False
    return source.last_checked_at is None or now - source.last_checked_at >= timedelta(minutes=source.interval_minutes)


def sync_actor_id(source):
    """Owner/uploader for synced galleries: whoever connected the folder, else an org admin."""
    admin = db.session.get(Admin, source.created_by_id) if source.created_by_id else None
    if admin and admin.is_active and admin.role_in(source.organization_id):
        return admin.id
    membership = OrganizationMembership.query.join(Admin, Admin.id == OrganizationMembership.admin_id).filter(
        OrganizationMembership.organization_id == source.organization_id, OrganizationMembership.role == 'admin',
        Admin.is_active.is_(True)).first()
    if membership:
        return membership.admin_id
    fallback = Admin.query.filter_by(is_super_admin=True, is_active=True).first()
    if fallback is None:
        raise RuntimeError('No active admin account to own synced galleries')
    return fallback.id


def start_sync(source, actor_id, initial=False):
    """Queue a sync unless one is already running; returns its JobRun."""
    running = active_run(source)
    if running:
        return running
    from app.jobs.drive_sync_jobs import sync_drive_source
    run = enqueue('imports', sync_drive_source, source.organization_id, actor_id, initial, kind='import',
                  title=f'Sync "{source.folder_name}" from Google Drive', org_id=source.organization_id,
                  meta={'drive_sync': True, 'initial': initial, 'stage': 'queued', 'root': source.folder_name,
                        'folders': []},
                  timeout=SYNC_TIMEOUT_SECONDS, retries=RETRY_DELAYS)
    source = db.session.get(DriveSyncSource, source.id)
    if source is not None:
        source.current_run_id = run.id
        if initial:
            source.initial_run_id = run.id
        db.session.commit()
    return run


# -- folders and galleries ------------------------------------------------

def folder_rows(org_id):
    return {row.drive_folder_id: row for row in DriveSyncFolder.query.filter_by(organization_id=org_id)}


def mark_ignored(row, actor_id=None):
    row.status, row.gallery_id = 'ignored', None
    row.ignored_at, row.ignored_by_id = datetime.utcnow(), actor_id


def linked_gallery(row, org_id):
    """The row's gallery, or None. A gallery that vanished or left the org counts as deleted."""
    if row is None or row.gallery_id is None:
        return None
    gallery = db.session.get(Gallery, row.gallery_id)
    if gallery is None or gallery.organization_id != org_id:
        mark_ignored(row)
        db.session.commit()
    return gallery if row.status == 'linked' else None


def files_to_import(files, row, gallery):
    """Drive files not yet imported or tried, and not already in the gallery by name."""
    seen = (row.seen_files or {}) if row else {}
    have = existing_names(gallery) if gallery else set()
    return [f for f in files if f['id'] not in seen and secure_filename(drive.import_filename(f)) not in have]


def create_synced_gallery(org, name, owner_id):
    gallery = Gallery(name=name[:200], slug=free_slug(org.id, slugify(name) or 'gallery'), organization_id=org.id,
                      owner_id=owner_id, is_public=False)
    apply_defaults(gallery, org.drive_gallery_defaults)
    set_credits(gallery, default_credits(org))
    db.session.add(gallery)
    db.session.flush()
    for sub in ('originals', 'thumbnails'):
        os.makedirs(os.path.join(gallery_dir(gallery.id), sub), exist_ok=True)
    return gallery


def forget_gallery(gallery, actor_id):
    """Called before a gallery is deleted or moved away: never import its folder again."""
    row = DriveSyncFolder.query.filter_by(organization_id=gallery.organization_id, gallery_id=gallery.id).first()
    if row is None:
        return False
    mark_ignored(row, actor_id)
    return True


def allow_folder(row):
    """Let an ignored folder be imported again (as a new gallery) on the next sync."""
    row.status, row.gallery_id, row.seen_files = 'linked', None, None
    row.ignored_at = row.ignored_by_id = None
    row.photo_count, row.last_error = 0, None


def synced_gallery_ids(org_id):
    return {gid for (gid,) in db.session.query(DriveSyncFolder.gallery_id).filter(
        DriveSyncFolder.organization_id == org_id, DriveSyncFolder.gallery_id.isnot(None))}


# -- serializers -----------------------------------------------------------

def serialize_source(source):
    if source is None:
        return None
    return {
        'folder_id': source.folder_id,
        'folder_name': source.folder_name,
        'folder_url': f'https://drive.google.com/drive/folders/{source.folder_id}',
        'enabled': source.enabled,
        'interval_minutes': source.interval_minutes,
        'created_at': to_utc_iso(source.created_at),
        'last_checked_at': to_utc_iso(source.last_checked_at),
        'last_synced_at': to_utc_iso(source.last_synced_at),
        'next_check_at': to_utc_iso((source.last_checked_at or datetime.utcnow())
                                    + timedelta(minutes=source.interval_minutes)) if source.enabled else None,
        'last_error': source.last_error,
        'initial_run_id': source.initial_run_id,
    }


def _gallery_brief(gallery):
    if gallery is None:
        return None
    return {'id': gallery.id, 'name': gallery.name, 'slug': gallery.slug, 'is_public': gallery.is_public,
            'cover_image_id': gallery.cover_image_id, 'image_count': gallery.image_count}


def serialize_folders(org_id):
    rows = DriveSyncFolder.query.filter_by(organization_id=org_id).order_by(DriveSyncFolder.name).all()
    ids = [r.gallery_id for r in rows if r.gallery_id]
    galleries = {g.id: g for g in Gallery.query.filter(Gallery.id.in_(ids)).all()} if ids else {}
    return [{
        'id': row.id,
        'drive_folder_id': row.drive_folder_id,
        'folder_url': f'https://drive.google.com/drive/folders/{row.drive_folder_id}',
        'name': row.name,
        'status': row.status,
        'photo_count': row.photo_count,
        'last_synced_at': to_utc_iso(row.last_synced_at),
        'last_error': row.last_error,
        'ignored_at': to_utc_iso(row.ignored_at),
        'gallery': _gallery_brief(galleries.get(row.gallery_id)),
    } for row in rows]


def serialize_run(run):
    if run is None:
        return None
    return {
        'id': run.id, 'status': run.status, 'progress': run.progress, 'detail': run.detail, 'error': run.error,
        'meta': run.meta or {}, 'created_at': to_utc_iso(run.created_at), 'started_at': to_utc_iso(run.started_at),
        'finished_at': to_utc_iso(run.finished_at),
    }


def sync_history(org_id, limit=8):
    """Recent organization syncs (single-gallery imports carry a gallery id; syncs do not)."""
    runs = JobRun.query.filter(JobRun.organization_id == org_id, JobRun.kind == 'import',
                               JobRun.gallery_id.is_(None)).order_by(JobRun.created_at.desc()).limit(limit).all()
    return [{**serialize_run(r), 'meta': None, 'summary': _run_summary(r)} for r in runs]


def _run_summary(run):
    meta = run.meta or {}
    return {key: meta.get(key, 0) for key in ('created', 'done', 'failed', 'total')} | {'initial': bool(meta.get('initial'))}
