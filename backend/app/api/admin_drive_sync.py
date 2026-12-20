"""An organization's watched Google Drive folder (see services/drive_sync)."""
from flask import Blueprint, request, jsonify
from flask_login import current_user

from app import cache
from app.models import db, DriveSyncFolder, DriveSyncSource, JobRun
from app.services import drive_sync as sync, google_drive, mail_transport
from app.services.gallery_access import clean_instagram
from app.services.gallery_defaults import clean_defaults, public_defaults
from app.services.tenancy import admin_org
from app.utils.decorators import admin_required, org_admin_required, audit_log

bp = Blueprint('admin_drive_sync', __name__, url_prefix='/api/admin/drive-sync')

PREVIEW_FOLDER_LIMIT = 60


def _payload(org):
    source = org.drive_source
    account = mail_transport.MailAccount.query.first()
    current = db.session.get(JobRun, source.current_run_id) if source and source.current_run_id else None
    return {
        'drive_enabled': mail_transport.drive_enabled(),
        'account_email': account.email if account else None,
        'photographer_instagram': org.photographer_instagram,
        'gallery_defaults': public_defaults(org.drive_gallery_defaults),
        'intervals': list(DriveSyncSource.INTERVALS),
        'source': sync.serialize_source(source),
        'run': sync.serialize_run(current),
        'folders': sync.serialize_folders(org.id),
        'history': sync.sync_history(org.id),
    }


def _drive_error(error):
    return jsonify({'error': str(error)}), error.status


def _apply_org_fields(org, data):
    if 'photographer_instagram' in data:
        org.photographer_instagram = clean_instagram(data['photographer_instagram'])
    if isinstance(data.get('gallery_defaults'), dict):
        org.drive_gallery_defaults = clean_defaults(data['gallery_defaults'], org.drive_gallery_defaults)


def _interval(data, default):
    value = data.get('interval_minutes', default)
    return value if value in DriveSyncSource.INTERVALS else default


@bp.route('', methods=['GET'])
@admin_required
def get_sync():
    return jsonify(_payload(admin_org())), 200


@bp.route('/preview', methods=['POST'])
@org_admin_required
def preview_folder():
    """What connecting this folder would do: subfolders that become galleries."""
    try:
        folder_id, resource_key = google_drive.parse_folder_link((request.get_json() or {}).get('url'))
        meta = google_drive.folder_info(folder_id, resource_key)
        subfolders = google_drive.list_subfolders(folder_id, resource_key)
        loose, _ = google_drive.list_images(folder_id, resource_key)
    except google_drive.DriveError as error:
        return _drive_error(error)
    rows = sync.folder_rows(admin_org().id)
    return jsonify({
        'name': meta['name'],
        'folder_count': len(subfolders),
        'folders': [{'name': f['name'], 'ignored': rows.get(f['id']) is not None and rows[f['id']].status == 'ignored'}
                    for f in subfolders[:PREVIEW_FOLDER_LIMIT]],
        'loose_photo_count': len(loose),
    }), 200


@bp.route('', methods=['POST'])
@org_admin_required
@audit_log('connect_drive_sync', 'organization')
def connect_folder():
    """Start watching a folder; the first sync starts right away."""
    org = admin_org()
    if org.drive_source is not None:
        return jsonify({'error': 'A Drive folder is already connected. Disconnect it first.'}), 409
    data = request.get_json() or {}
    try:
        folder_id, resource_key = google_drive.parse_folder_link(data.get('url'))
        meta = google_drive.folder_info(folder_id, resource_key)
    except google_drive.DriveError as error:
        return _drive_error(error)
    _apply_org_fields(org, data)
    source = DriveSyncSource(organization_id=org.id, folder_id=folder_id, resource_key=resource_key,
                             folder_name=meta['name'][:255], interval_minutes=_interval(data, 15),
                             created_by_id=current_user.id)
    db.session.add(source)
    db.session.commit()
    sync.start_sync(source, current_user.id, initial=True)
    cache.clear()
    return jsonify(_payload(org)), 201


@bp.route('', methods=['PUT'])
@org_admin_required
@audit_log('update_drive_sync', 'organization')
def update_sync():
    org = admin_org()
    data = request.get_json() or {}
    source = org.drive_source
    _apply_org_fields(org, data)
    if source is not None:
        if isinstance(data.get('enabled'), bool):
            source.enabled = data['enabled']
        source.interval_minutes = _interval(data, source.interval_minutes)
    db.session.commit()
    return jsonify(_payload(org)), 200


@bp.route('', methods=['DELETE'])
@org_admin_required
@audit_log('disconnect_drive_sync', 'organization')
def disconnect_folder():
    """Stop watching. Galleries stay, and so do do-not-import marks."""
    org = admin_org()
    if org.drive_source is None:
        return jsonify({'error': 'No Drive folder is connected'}), 404
    db.session.delete(org.drive_source)
    db.session.commit()
    return jsonify(_payload(org)), 200


@bp.route('/sync', methods=['POST'])
@org_admin_required
@audit_log('run_drive_sync', 'organization')
def sync_now():
    org = admin_org()
    if org.drive_source is None:
        return jsonify({'error': 'No Drive folder is connected'}), 404
    sync.start_sync(org.drive_source, current_user.id)
    return jsonify(_payload(org)), 202


@bp.route('/folders/<int:folder_id>/allow', methods=['POST'])
@org_admin_required
@audit_log('allow_drive_folder', 'organization')
def allow_folder(folder_id):
    """Undo do-not-import: the folder becomes a new gallery on the next sync (started now)."""
    org = admin_org()
    row = DriveSyncFolder.query.filter_by(id=folder_id, organization_id=org.id).first_or_404()
    if row.status != 'ignored':
        return jsonify({'error': 'That folder is already being imported'}), 400
    sync.allow_folder(row)
    db.session.commit()
    if org.drive_source is not None and org.drive_source.enabled:
        sync.start_sync(org.drive_source, current_user.id)
    return jsonify(_payload(org)), 200


@bp.route('/folders/<int:folder_id>/ignore', methods=['POST'])
@org_admin_required
@audit_log('ignore_drive_folder', 'organization')
def ignore_folder(folder_id):
    """Stop syncing a folder but keep its gallery as it is."""
    org = admin_org()
    row = DriveSyncFolder.query.filter_by(id=folder_id, organization_id=org.id).first_or_404()
    sync.mark_ignored(row, current_user.id)
    db.session.commit()
    return jsonify(_payload(org)), 200
