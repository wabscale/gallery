"""Gallery management for the admin's current organization."""
import os
import secrets
from flask import Blueprint, request, jsonify
from flask_login import current_user
from sqlalchemy.orm import joinedload
from app import bcrypt, cache
from app.models import db, Gallery, GalleryAccessLog, JobRun, Organization, PageView, ProofingSelection
from app.services.gallery_access import (
    apply_image_sort, serialize_credits, set_credits, gallery_dir, share_url, public_url,
    default_credits, free_slug, slug_taken,
)
from app.services import drive_sync, google_drive
from app.services.audit_logger import log_action
from app.services.tasks import enqueue
from app.jobs.import_jobs import import_drive_folder
from app.jobs.cleanup_jobs import discard
from app.jobs.regenerate_jobs import MODES as REBUILD_MODES, cancel_pending, queue_regeneration, schedule_regeneration
from app.api.jobs import serialize_run
from app.services.org_settings import THEMES, clean_settings, resolve_settings
from app.services.tenancy import admin_org, org_gallery_or_404
from app.utils.decorators import admin_required, audit_log
from app.utils.helpers import slugify, to_utc_iso

bp = Blueprint('admin_galleries', __name__, url_prefix='/api/admin/galleries')

# Settings copied straight from the request body onto the gallery.
PLAIN_FIELDS = (
    'is_public', 'allow_download', 'thumbnail_only', 'collect_emails', 'image_sort',
    'thumbnail_aspect_ratio', 'watermark_enabled', 'watermark_opacity', 'watermark_position',
    'watermark_position_thumbnail', 'watermark_color', 'watermark_font', 'watermark_font_size',
    'watermark_type', 'watermark_repeat', 'watermark_spacing', 'watermark_grid_angle',
    'watermark_quality', 'thumbnail_quality', 'hover_animation', 'cover_image_id',
    'is_featured', 'lock_cover', 'proofing_enabled',
)
WATERMARK_FIELDS = {f for f in PLAIN_FIELDS if f.startswith('watermark_')} | {'watermark_text'}
# Settings baked into cached files: changing them schedules a rebuild.
REBUILD_FIELDS = WATERMARK_FIELDS | {'thumbnail_quality'}


def _summary(g, synced_ids=None):
    synced = synced_ids if synced_ids is not None else drive_sync.synced_gallery_ids(g.organization_id)
    return {
        'id': g.id,
        'name': g.name,
        'slug': g.slug,
        'category': g.category,
        'is_public': g.is_public,
        'is_featured': g.is_featured,
        'has_password': bool(g.password_hash),
        'allow_download': g.allow_download,
        'collect_emails': g.collect_emails,
        'watermark_enabled': g.watermark_enabled,
        'proofing_enabled': g.proofing_enabled,
        'hover_animation': g.hover_animation,
        'cover_image_id': g.cover_image_id,
        'image_count': g.image_count,
        'owner_id': g.owner_id,
        'public_url': public_url(g),
        'share_url': share_url(g),
        'drive_synced': g.id in synced,
        'created_at': to_utc_iso(g.created_at),
        'updated_at': to_utc_iso(g.updated_at),
    }


def _detail(gallery):
    images = apply_image_sort(gallery.images, gallery.image_sort).all()
    settings = {field: getattr(gallery, field) for field in PLAIN_FIELDS}
    return {
        **_summary(gallery),
        **settings,
        'description': gallery.description,
        'credits': serialize_credits(gallery),
        'display_theme': gallery.display_theme,
        'proofing_limit': gallery.proofing_limit,
        'share_url': share_url(gallery),
        'watermark_text': gallery.watermark_text,
        'has_watermark_image': gallery.watermark_image_path is not None,
        'proofing_count': gallery.selections.count(),
        'images': [{
            'id': img.id,
            'filename': img.filename,
            'original_filename': img.original_filename,
            'width': img.width,
            'height': img.height,
            'is_hidden': img.is_hidden,
            'order': img.order,
            'uploaded_at': to_utc_iso(img.uploaded_at),
            'modified_at': to_utc_iso(img.file_modified_at),
        } for img in images],
    }


@bp.route('', methods=['GET'])
@admin_required
def list_galleries():
    org = admin_org()
    galleries = Gallery.query.filter_by(organization_id=org.id).order_by(Gallery.created_at.desc()).all()
    synced = drive_sync.synced_gallery_ids(org.id)
    return jsonify([_summary(g, synced) for g in galleries]), 200


@bp.route('', methods=['POST'])
@admin_required
@audit_log('create', 'gallery')
def create_gallery():
    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    if not name:
        return jsonify({'error': 'Name is required'}), 400

    org = admin_org()
    slug = slugify(name)
    if not slug:
        return jsonify({'error': 'Name must contain letters or numbers'}), 400
    if slug_taken(org.id, slug):
        return jsonify({'error': 'Gallery with this name already exists'}), 409

    gallery = Gallery(name=name, slug=slug, organization_id=org.id, owner_id=current_user.id,
                      description=data.get('description'))
    _apply_fields(gallery, {k: v for k, v in data.items() if k not in ('name', 'slug', 'description')})
    if 'credits' not in data:
        set_credits(gallery, default_credits(org))

    db.session.add(gallery)
    db.session.commit()

    base = gallery_dir(gallery.id)
    os.makedirs(os.path.join(base, 'originals'), exist_ok=True)
    os.makedirs(os.path.join(base, 'thumbnails'), exist_ok=True)

    return jsonify({'id': gallery.id, 'name': gallery.name, 'slug': gallery.slug,
                    'message': 'Gallery created successfully'}), 201


@bp.route('/<int:id>', methods=['GET'])
@admin_required
def get_gallery(id):
    return jsonify(_detail(org_gallery_or_404(id))), 200


def _apply_fields(gallery, data):
    for field in PLAIN_FIELDS:
        if field in data:
            setattr(gallery, field, data[field])
    if 'watermark_text' in data:
        gallery.watermark_text = data['watermark_text'] or None
    if 'category' in data:
        gallery.category = (data['category'] or '').strip()[:100] or None
    if 'display_theme' in data:
        gallery.display_theme = data['display_theme'] if data['display_theme'] in THEMES else None
    if 'proofing_limit' in data:
        limit = data['proofing_limit']
        gallery.proofing_limit = int(limit) if isinstance(limit, int) and limit > 0 else None
    if 'credits' in data:
        set_credits(gallery, data['credits'])
    if 'password' in data:
        password = data['password']
        gallery.password_hash = bcrypt.generate_password_hash(password).decode('utf-8') if password else None


def _apply_identity(gallery, data):
    """Name/slug/description changes; returns an error tuple or None."""
    if 'name' in data:
        gallery.name = data['name']
        if 'slug' not in data:
            gallery.slug = slugify(data['name']) or gallery.slug
    if 'description' in data:
        gallery.description = data['description'] or None
    if 'slug' in data:
        new_slug = slugify(data['slug'])
        if not new_slug:
            return jsonify({'error': 'Slug cannot be empty'}), 400
        gallery.slug = new_slug
    if slug_taken(gallery.organization_id, gallery.slug, gallery.id):
        return jsonify({'error': 'A gallery with this slug already exists'}), 409
    return None


def _rebuild_settings(gallery):
    return {field: getattr(gallery, field) for field in REBUILD_FIELDS}


def _schedule_rebuild(gallery, before):
    """Cached copies made with the old settings are rebuilt shortly after the last change."""
    changed = {field for field, value in before.items() if getattr(gallery, field) != value}
    watermarks = bool(changed & WATERMARK_FIELDS) and (gallery.watermark_enabled or before['watermark_enabled'])
    thumbnails = 'thumbnail_quality' in changed
    if not (watermarks or thumbnails):
        return
    what = 'all' if watermarks and thumbnails else ('watermarks' if watermarks else 'thumbnails')
    reason = {'all': 'Thumbnail and watermark settings changed', 'watermarks': 'Watermark settings changed',
              'thumbnails': 'Thumbnail quality changed'}[what]
    schedule_regeneration(gallery, what, reason)


@bp.route('/<int:id>', methods=['PUT'])
@admin_required
@audit_log('update', 'gallery')
def update_gallery(id):
    gallery = org_gallery_or_404(id)
    data = request.get_json() or {}

    error = _apply_identity(gallery, data)
    if error:
        db.session.rollback()
        return error
    before = _rebuild_settings(gallery)
    _apply_fields(gallery, data)
    db.session.commit()
    _schedule_rebuild(gallery, before)
    cache.clear()
    return jsonify({'message': 'Gallery updated successfully'}), 200


@bp.route('/<int:id>', methods=['DELETE'])
@admin_required
@audit_log('delete', 'gallery')
def delete_gallery(id):
    gallery = org_gallery_or_404(id)
    # A gallery synced from the organization's Drive folder is not re-imported.
    was_synced = drive_sync.forget_gallery(gallery, current_user.id)
    gallery_id, org_id, name = gallery.id, gallery.organization_id, gallery.name
    cancel_pending(gallery_id)
    db.session.delete(gallery)
    db.session.commit()
    discard([gallery_dir(gallery_id)], f'Remove files of deleted gallery {name}', org_id=org_id)
    cache.clear()
    return jsonify({'message': 'Gallery deleted successfully', 'drive_ignored': was_synced}), 200


def _move_related(gallery, target):
    """History and ownership follow the gallery into its new organization."""
    PageView.query.filter_by(gallery_id=gallery.id).update({'organization_id': target.id})
    JobRun.query.filter_by(gallery_id=gallery.id).update({'organization_id': target.id})
    if gallery.owner_id and (gallery.owner is None or gallery.owner.role_in(target.id) is None):
        gallery.owner_id = current_user.id
    source = gallery.organization
    settings = resolve_settings(source.settings)
    if gallery.id in settings['banner']['gallery_ids']:
        banner = {**settings['banner'], 'gallery_ids': [i for i in settings['banner']['gallery_ids'] if i != gallery.id]}
        source.settings = clean_settings({'banner': banner}, source.settings)


@bp.route('/<int:id>/move', methods=['POST'])
@admin_required
@audit_log('move_out', 'gallery')
def move_gallery(id):
    """Move a gallery to another organization the user administers."""
    gallery = org_gallery_or_404(id)
    target = db.session.get(Organization, (request.get_json() or {}).get('organization_id') or 0)
    if target is None or target.id == gallery.organization_id:
        return jsonify({'error': 'Choose a different organization'}), 400
    if not (current_user.is_admin_of(gallery.organization_id) and current_user.is_admin_of(target.id)):
        return jsonify({'error': 'You need admin access to both organizations to move a gallery'}), 403

    _move_related(gallery, target)
    drive_sync.forget_gallery(gallery, current_user.id)
    gallery.slug = free_slug(target.id, gallery.slug)
    gallery.organization_id = target.id
    db.session.commit()
    log_action(admin_id=current_user.id, action='move_in', resource_type='gallery', resource_id=gallery.id,
               details={'from_organization_id': admin_org().id}, ip_address=request.remote_addr,
               organization_id=target.id)
    cache.clear()
    return jsonify({**_summary(gallery), 'organization': {'id': target.id, 'name': target.name}}), 200


# -- Google Drive imports ---------------------------------------------------

def _drive_folder(url):
    """(folder metadata with resource key, image files, skipped count) or raises DriveError."""
    folder_id, resource_key = google_drive.parse_folder_link(url)
    meta = google_drive.folder_info(folder_id, resource_key)
    files, other = google_drive.list_images(folder_id, resource_key)
    return {**meta, 'resource_key': resource_key}, files, other


def _start_import(gallery, folder):
    return enqueue('imports', import_drive_folder, gallery.id, folder['id'], folder.get('resource_key'), current_user.id,
                   kind='import', title=f"Import \"{folder['name']}\" from Google Drive",
                   org_id=gallery.organization_id, gallery_id=gallery.id, meta={'folder': folder['name']})


@bp.route('/drive-preview', methods=['POST'])
@admin_required
def drive_preview():
    """Folder title and photo count, so the admin can confirm before importing."""
    try:
        folder, files, other = _drive_folder((request.get_json() or {}).get('url'))
    except google_drive.DriveError as e:
        return jsonify({'error': str(e)}), e.status
    return jsonify({'name': folder['name'], 'photo_count': len(files), 'other_count': other,
                    'total_bytes': sum(int(f.get('size') or 0) for f in files),
                    'samples': [f['name'] for f in files[:5]]}), 200


@bp.route('/import-drive', methods=['POST'])
@admin_required
@audit_log('import_drive', 'gallery')
def create_from_drive():
    """New gallery named after the Drive folder, filled in the background."""
    data = request.get_json() or {}
    try:
        folder, files, _ = _drive_folder(data.get('url'))
    except google_drive.DriveError as e:
        return jsonify({'error': str(e)}), e.status
    if not files:
        return jsonify({'error': 'That folder has no photos (JPEG, PNG, GIF or WebP)'}), 400
    org = admin_org()
    name = (data.get('name') or folder['name']).strip()[:200]
    gallery = Gallery(name=name, slug=free_slug(org.id, slugify(name) or 'gallery'), organization_id=org.id,
                      owner_id=current_user.id, is_public=bool(data.get('is_public', False)))
    set_credits(gallery, default_credits(org))
    db.session.add(gallery)
    db.session.commit()
    run = _start_import(gallery, folder)
    return jsonify({'id': gallery.id, 'name': gallery.name, 'slug': gallery.slug, 'job_id': run.id,
                    'photo_count': len(files)}), 201


@bp.route('/<int:id>/import-drive', methods=['POST'])
@admin_required
@audit_log('import_drive', 'gallery')
def import_into_gallery(id):
    gallery = org_gallery_or_404(id)
    try:
        folder, files, _ = _drive_folder((request.get_json() or {}).get('url'))
    except google_drive.DriveError as e:
        return jsonify({'error': str(e)}), e.status
    run = _start_import(gallery, folder)
    return jsonify({'job_id': run.id, 'photo_count': len(files), 'folder': folder['name']}), 202


@bp.route('/<int:id>/regenerate', methods=['POST'])
@admin_required
@audit_log('regenerate', 'gallery')
def regenerate_cached_files(id):
    """Queue a background rebuild of thumbnails and/or watermarked copies; returns the JobRun."""
    gallery = org_gallery_or_404(id)
    what = (request.get_json(silent=True) or {}).get('what')
    if what not in REBUILD_MODES:
        return jsonify({'error': f"Choose what to rebuild: {', '.join(REBUILD_MODES)}"}), 400
    if not gallery.images.count():
        return jsonify({'error': 'This gallery has no photos yet'}), 400
    run = queue_regeneration(gallery, what)
    return jsonify(serialize_run(run)), 202


@bp.route('/<int:id>/access-logs', methods=['GET'])
@admin_required
def get_gallery_access_logs(id):
    gallery = org_gallery_or_404(id)
    page = request.args.get('page', 1, type=int)
    per_page = min(request.args.get('per_page', 50, type=int), 1000)

    query = GalleryAccessLog.query.filter_by(gallery_id=gallery.id)\
        .options(joinedload(GalleryAccessLog.image))\
        .order_by(GalleryAccessLog.created_at.desc(), GalleryAccessLog.id.desc())

    total = query.count()
    logs = query.offset((page - 1) * per_page).limit(per_page).all()

    return jsonify({
        'total': total,
        'page': page,
        'per_page': per_page,
        'logs': [{
            'id': log.id,
            'email': log.email,
            'action': log.action,
            'image_id': log.image_id,
            'image_filename': log.image.original_filename if log.image else None,
            'ip_address': log.ip_address,
            'created_at': to_utc_iso(log.created_at)
        } for log in logs]
    }), 200


# -- client sharing & proofing ---------------------------------------------

@bp.route('/<int:id>/share-link', methods=['POST'])
@admin_required
@audit_log('create_share_link', 'gallery')
def create_share_link(id):
    """Generate (or rotate) the private client link, optionally turning on proofing."""
    gallery = org_gallery_or_404(id)
    data = request.get_json(silent=True) or {}
    gallery.share_token = secrets.token_urlsafe(24)
    if data.get('enable_proofing'):
        gallery.proofing_enabled = True
    before = _rebuild_settings(gallery)
    if data.get('enable_watermark'):
        gallery.watermark_enabled = True
    db.session.commit()
    _schedule_rebuild(gallery, before)
    return jsonify({'share_url': share_url(gallery), 'proofing_enabled': gallery.proofing_enabled,
                    'watermark_enabled': gallery.watermark_enabled}), 200


@bp.route('/<int:id>/share-link', methods=['DELETE'])
@admin_required
@audit_log('revoke_share_link', 'gallery')
def revoke_share_link(id):
    gallery = org_gallery_or_404(id)
    gallery.share_token = None
    db.session.commit()
    return jsonify({'share_url': None}), 200


def _selection_payload(selection):
    return {
        'id': selection.id,
        'client_name': selection.client_name,
        'client_email': selection.client_email,
        'note': selection.note,
        'submitted_at': to_utc_iso(selection.submitted_at),
        'created_at': to_utc_iso(selection.created_at),
        'updated_at': to_utc_iso(selection.updated_at),
        'favorites': [{
            'image_id': fav.image_id,
            'original_filename': fav.image.original_filename,
            'note': fav.note,
            'created_at': to_utc_iso(fav.created_at),
        } for fav in selection.favorites],
    }


@bp.route('/<int:id>/proofing', methods=['GET'])
@admin_required
def list_proofing_selections(id):
    gallery = org_gallery_or_404(id)
    selections = gallery.selections.order_by(ProofingSelection.updated_at.desc()).all()
    return jsonify({
        'proofing_enabled': gallery.proofing_enabled,
        'proofing_limit': gallery.proofing_limit,
        'share_url': share_url(gallery),
        'selections': [_selection_payload(s) for s in selections],
    }), 200


def _selection_or_404(gallery, selection_id):
    return ProofingSelection.query.filter_by(id=selection_id, gallery_id=gallery.id).first_or_404()


@bp.route('/<int:id>/proofing/<int:selection_id>/reopen', methods=['POST'])
@admin_required
@audit_log('reopen_selection', 'gallery')
def reopen_selection(id, selection_id):
    selection = _selection_or_404(org_gallery_or_404(id), selection_id)
    selection.submitted_at = None
    db.session.commit()
    return jsonify(_selection_payload(selection)), 200


@bp.route('/<int:id>/proofing/<int:selection_id>', methods=['DELETE'])
@admin_required
@audit_log('delete_selection', 'gallery')
def delete_selection(id, selection_id):
    selection = _selection_or_404(org_gallery_or_404(id), selection_id)
    db.session.delete(selection)
    db.session.commit()
    return jsonify({'message': 'Selection deleted'}), 200
