"""Syncing an organization's Google Drive folder into private galleries.

`sync_drive_source` does the work and records a step-by-step pipeline in
JobRun.meta (stage, and per folder: state, photos to import, done, failed)
that the admin UI draws live. `drive_sync_tick` runs every few minutes
without a JobRun of its own: it cheaply checks each due organization and
only queues a sync when there is something new.
"""
import copy
import time
from datetime import datetime

from flask import current_app
from sqlalchemy.orm.attributes import flag_modified

from app.models import db, DriveSyncFolder, DriveSyncSource, Gallery, Organization
from app.services import drive_sync as sync, google_drive as drive, notifications
from app.services.image_store import ImageRejected, quota_left
from app.services.tasks import in_worker_context, report, schedule_untracked, pending_job_ids, tracked
from app.jobs.import_jobs import finish_gallery, import_one

# Every minute so short intervals are honored; only due folders are checked.
TICK_SECONDS = 60
STARTUP_DELAY_SECONDS = 30
TICK_JOB_PREFIX = 'drive-sync-tick'
# Overall progress bands per stage; photos fill the space between.
SCAN_END, GALLERIES_END, PHOTOS_END = 8, 14, 97


class Pipeline:
    """The run's live, per-folder progress, stored in JobRun.meta."""

    def __init__(self, run, initial, root):
        self.run = run
        self.meta = {'drive_sync': True, 'initial': initial, 'root': root, 'stage': 'scan', 'folders': [],
                     'ignored': 0, 'empty': 0, 'loose_files': 0, 'created': 0, 'total': 0, 'done': 0, 'failed': 0}

    def add(self, sub, row):
        entry = {'id': sub['id'], 'name': sub['name'], 'gallery_id': row.gallery_id if row else None,
                 'new': row is None or row.gallery_id is None, 'state': 'scanning', 'photos': 0,
                 'total': 0, 'done': 0, 'failed': 0, 'error': None}
        self.meta['folders'].append(entry)
        return entry

    def progress(self):
        stage, total = self.meta['stage'], self.meta['total']
        if stage == 'scan':
            scanned = sum(1 for f in self.meta['folders'] if f['state'] != 'scanning')
            return SCAN_END * scanned / max(len(self.meta['folders']), 1)
        if stage == 'galleries':
            return GALLERIES_END
        if stage == 'photos':
            finished = self.meta['done'] + self.meta['failed']
            return GALLERIES_END + (PHOTOS_END - GALLERIES_END) * finished / max(total, 1)
        return PHOTOS_END if stage == 'finishing' else 100

    def save(self, detail=None, stage=None):
        if stage:
            self.meta['stage'] = stage
        self.run.meta = copy.deepcopy(self.meta)
        flag_modified(self.run, 'meta')
        report(self.run, self.progress(), detail)


# -- stages ------------------------------------------------------------------

def _scan(pipe, source):
    """List subfolders and work out which photos each one still needs."""
    pipe.save('Reading the Drive folder', stage='scan')
    subfolders = drive.list_subfolders(source.folder_id, source.resource_key)
    loose_images, _ = drive.list_images(source.folder_id, source.resource_key)
    pipe.meta['loose_files'] = len(loose_images)
    rows = sync.folder_rows(source.organization_id)
    plans = []
    for sub in subfolders:
        row = rows.get(sub['id'])
        if row and row.status == 'ignored':
            pipe.meta['ignored'] += 1
            continue
        plan = _scan_folder(pipe, source, sub, row)
        if plan:
            plans.append(plan)
    return plans


def _scan_folder(pipe, source, sub, row):
    entry = pipe.add(sub, row)
    pipe.save(f"Scanning {sub['name']}")
    files, _ = drive.list_images(sub['id'], sub.get('resourceKey'))
    gallery = sync.linked_gallery(row, source.organization_id)
    if row is not None and row.status == 'ignored':  # its gallery was deleted outside the app
        pipe.meta['folders'].remove(entry)
        pipe.meta['ignored'] += 1
        return None
    if gallery is None and not files:
        entry['state'] = 'empty'
        pipe.meta['empty'] += 1
        return None
    todo = sync.files_to_import(files, row, gallery)
    entry.update(photos=len(files), total=len(todo), state='queued' if todo else 'up_to_date')
    pipe.meta['total'] += len(todo)
    return {'sub': sub, 'row': row, 'entry': entry, 'files': files, 'todo': todo}


def _create_galleries(pipe, source, plans, owner_id):
    pipe.save('Creating galleries', stage='galleries')
    org = db.session.get(Organization, source.organization_id)
    for plan in plans:
        sub, row = plan['sub'], plan['row']
        if row is None:
            row = DriveSyncFolder(organization_id=org.id, drive_folder_id=sub['id'], name=sub['name'][:255])
            db.session.add(row)
        if row.gallery_id is None:
            gallery = sync.create_synced_gallery(org, sub['name'], owner_id)
            row.gallery_id, row.status = gallery.id, 'linked'
            pipe.meta['created'] += 1
            plan['entry']['new'] = True
        _follow_rename(row, sub['name'])
        db.session.commit()
        plan['row_id'], plan['entry']['gallery_id'] = row.id, row.gallery_id
        pipe.save(f"Gallery ready: {sub['name']}")


def _follow_rename(row, name):
    """A renamed Drive folder renames its gallery too, unless the gallery was renamed in the app."""
    if row.name == name[:255]:
        return
    gallery = db.session.get(Gallery, row.gallery_id) if row.gallery_id else None
    if gallery is not None and gallery.name == row.name:
        gallery.name = name[:200]
    row.name = name[:255]


def _gallery_exists(gallery_id):
    return db.session.query(Gallery.id).filter_by(id=gallery_id).first() is not None


def _import_file(plan, gallery, drive_file, uploader_id, seen):
    """Import one photo; returns an error message or None. Rejected files are not retried."""
    folder = {'id': plan['sub']['id'], 'resource_key': plan['sub'].get('resourceKey')}
    try:
        import_one(gallery, drive_file, folder, uploader_id)
    except ImageRejected as error:
        db.session.rollback()
        seen[drive_file['id']] = drive_file.get('modifiedTime') or ''
        return str(error)
    except (drive.DriveError, OSError) as error:
        db.session.rollback()
        current_app.logger.warning('Drive sync skipped %s: %s', drive_file['name'], error)
        return str(error)
    seen[drive_file['id']] = drive_file.get('modifiedTime') or ''
    return None


def _import_folder(pipe, plan, uploader_id):
    """Returns False when the storage quota ran out (stop the whole sync)."""
    entry = plan['entry']
    row = db.session.get(DriveSyncFolder, plan['row_id'])
    gallery = db.session.get(Gallery, row.gallery_id) if row.gallery_id else None
    seen = dict(row.seen_files or {})
    entry['state'] = 'importing'
    budget = quota_left(gallery) if gallery else None
    for index, drive_file in enumerate(plan['todo']):
        size = int(drive_file.get('size') or 0)
        if not _gallery_exists(entry['gallery_id']):
            entry.update(state='removed', error='Gallery was deleted during the sync')
            return True
        if budget is not None and size > budget:
            entry.update(state='failed', error='Storage quota reached')
            _save_folder(row, gallery, seen, entry['error'])
            return False
        pipe.save(f"{plan['sub']['name']}: {index + 1} of {len(plan['todo'])}")
        error = _import_file(plan, gallery, drive_file, uploader_id, seen)
        entry['failed' if error else 'done'] += 1
        pipe.meta['failed' if error else 'done'] += 1
        entry['error'] = error or entry['error']
        budget = None if budget is None or error else budget - size
    entry['state'] = 'done' if not entry['failed'] else ('failed' if not entry['done'] else 'partial')
    _save_folder(row, gallery, seen, entry['error'])
    return True


def _save_folder(row, gallery, seen, error=None):
    row = db.session.get(DriveSyncFolder, row.id)
    row.seen_files = seen
    flag_modified(row, 'seen_files')
    row.last_synced_at, row.last_error = datetime.utcnow(), (error or None)
    if gallery is not None and _gallery_exists(gallery.id):
        row.photo_count = db.session.get(Gallery, gallery.id).image_count
        finish_gallery(db.session.get(Gallery, gallery.id))
    db.session.commit()


def _record_existing(plan):
    """Photos already in the gallery by name count as seen, so deleting them later sticks."""
    row = db.session.get(DriveSyncFolder, plan['row_id'])
    seen = dict(row.seen_files or {})
    todo_ids = {f['id'] for f in plan['todo']}
    for drive_file in plan['files']:
        if drive_file['id'] not in todo_ids:
            seen.setdefault(drive_file['id'], drive_file.get('modifiedTime') or '')
    row.seen_files = seen
    flag_modified(row, 'seen_files')
    gallery = db.session.get(Gallery, row.gallery_id) if row.gallery_id else None
    row.photo_count = gallery.image_count if gallery else 0
    db.session.commit()


def _import_all(pipe, plans, uploader_id):
    pipe.save('Importing photos', stage='photos')
    quota_ok = True
    for plan in plans:
        _record_existing(plan)
        if not plan['todo']:
            continue
        if not quota_ok:
            plan['entry'].update(state='failed', error='Storage quota reached')
            continue
        quota_ok = _import_folder(pipe, plan, uploader_id)
        pipe.save()
    return quota_ok


# -- the job -----------------------------------------------------------------

def _summary(meta):
    parts = [f"{meta['created']} new {'gallery' if meta['created'] == 1 else 'galleries'}",
             f"{meta['done']} photos imported"]
    parts += [f"{meta[k]} {label}" for k, label in (('failed', 'failed'), ('ignored', 'folders not imported'))
              if meta[k]]
    return ', '.join(parts)


def _complete(pipe, source_id, actor_id, quota_ok):
    source = db.session.get(DriveSyncSource, source_id)
    now = datetime.utcnow()
    if source is not None:
        source.last_synced_at = source.last_checked_at = now
        source.last_error = None if quota_ok else 'Storage quota reached. Some photos were not imported.'
        db.session.commit()
    meta = pipe.meta
    pipe.save(_summary(meta), stage='done')
    org = db.session.get(Organization, pipe.run.organization_id)
    if org is not None and (meta['initial'] or meta['created'] or meta['failed']):
        notifications.drive_sync_finished(org, actor_id, meta)
    if meta['total'] and not meta['done'] and meta['failed']:
        raise RuntimeError('No photos could be imported from Google Drive')


@tracked
def sync_drive_source(run, org_id, actor_id, initial):
    source = DriveSyncSource.query.filter_by(organization_id=org_id).first()
    if source is None:
        report(run, 100, 'The Drive folder was disconnected before the sync started')
        return
    # start_sync records this run on the source; writing it here too raced with that request.
    pipe = Pipeline(run, initial, source.folder_name)
    try:
        plans = _scan(pipe, source)
        if plans:
            _create_galleries(pipe, source, plans, sync.sync_actor_id(source))
        pipe.meta['stage'] = 'photos'
        quota_ok = _import_all(pipe, plans, sync.sync_actor_id(source))
    except drive.DriveError as error:
        _record_source_error(org_id, str(error))
        raise
    pipe.save('Finishing up', stage='finishing')
    _complete(pipe, source.id, actor_id or source.created_by_id, quota_ok)


def _record_source_error(org_id, message):
    db.session.rollback()
    source = DriveSyncSource.query.filter_by(organization_id=org_id).first()
    if source is not None:
        source.last_error, source.last_checked_at = message, datetime.utcnow()
        db.session.commit()


# -- the periodic watcher ------------------------------------------------------

def has_new_work(source):
    """True when any non-ignored subfolder has photos not imported yet."""
    rows = sync.folder_rows(source.organization_id)
    for sub in drive.list_subfolders(source.folder_id, source.resource_key):
        row = rows.get(sub['id'])
        if row and row.status == 'ignored':
            continue
        files, _ = drive.list_images(sub['id'], sub.get('resourceKey'))
        gallery = sync.linked_gallery(row, source.organization_id)
        if row is not None and row.status == 'ignored':
            continue
        if sync.files_to_import(files, row, gallery) or (row is not None and row.name != sub['name'][:255]):
            return True
    return False


def check_source(source, now):
    """Look for new folders or photos; queue a sync when there are any."""
    try:
        work = has_new_work(source)
    except (drive.DriveError, OSError) as error:
        current_app.logger.warning('Drive sync check failed for organization %s: %s', source.organization_id, error)
        _record_source_error(source.organization_id, str(error))
        return False
    source.last_checked_at, source.last_error = now, None
    db.session.commit()
    if work:
        sync.start_sync(source, None)
    return work


@in_worker_context
def drive_sync_tick():
    try:
        now = datetime.utcnow()
        for source in DriveSyncSource.query.filter_by(enabled=True).all():
            if sync.is_due(source, now):
                check_source(source, now)
    finally:
        schedule_drive_sync_tick()


def schedule_drive_sync_tick(on_startup=False):
    """Each tick gets a fresh job id: reusing the running job's id would let rq
    delete the new schedule when the current run's result expires."""
    if on_startup and any(j.startswith(TICK_JOB_PREFIX) for j in pending_job_ids('maintenance')):
        return
    delay = STARTUP_DELAY_SECONDS if on_startup else TICK_SECONDS
    schedule_untracked('maintenance', drive_sync_tick, delay, f'{TICK_JOB_PREFIX}-{time.time_ns()}')
