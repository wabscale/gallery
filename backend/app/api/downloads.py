"""Whole-gallery ZIP downloads, built by the worker (see app/jobs/zip_jobs)."""
import os
import secrets
from flask import Blueprint, request, jsonify, send_file, current_app
from flask_login import current_user
from app.models import db, GalleryAccessLog
from app.jobs.zip_jobs import request_zip
from app.services import notifications
from app.services.analytics import record_view
from app.services.audit_logger import log_action
from app.services.gallery_access import find_public_gallery, has_session_access
from app.services.tasks import kv_get
from app.services.tenancy import can_manage_gallery

bp = Blueprint('downloads', __name__, url_prefix='/api')


def _log_download(gallery, is_manager, task_id, image_count):
    """Admins go to the audit log; visitors to analytics and, if known, the access log."""
    if is_manager:
        log_action(
            organization_id=gallery.organization_id,
            admin_id=current_user.id,
            action='download_request',
            resource_type='gallery',
            resource_id=gallery.id,
            details={'task_id': task_id, 'image_count': image_count},
            ip_address=request.remote_addr
        )
        return

    record_view(gallery.organization, 'download', gallery)
    visitor_email = request.cookies.get(f'gallery_email_{gallery.id}')
    if gallery.collect_emails and visitor_email:
        db.session.add(GalleryAccessLog(
            gallery_id=gallery.id,
            email=visitor_email,
            action='download_gallery',
            ip_address=request.remote_addr
        ))
        db.session.commit()
        notifications.gallery_downloaded(gallery, visitor_email)


@bp.route('/galleries/<slug>/download', methods=['POST'])
def request_zip_download(slug):
    gallery = find_public_gallery(slug)
    if not gallery:
        return jsonify({'error': 'Gallery not found'}), 404

    is_manager = can_manage_gallery(gallery)
    if not has_session_access(gallery):
        return jsonify({'error': 'Authentication required'}), 401
    if not gallery.allow_download and not is_manager:
        return jsonify({'error': 'Downloads not allowed for this gallery'}), 403

    image_count = gallery.images.filter_by(is_hidden=False).count()
    if not image_count:
        return jsonify({'error': 'No images in gallery'}), 404

    task_id = secrets.token_urlsafe(16)
    request_zip(gallery, task_id)
    _log_download(gallery, is_manager, task_id, image_count)
    state = kv_get(f'zip-task:{task_id}') or {'status': 'pending'}
    return jsonify({'task_id': task_id, **_public_state(state)}), 202


def _public_state(state):
    return {key: state[key] for key in ('status', 'progress', 'error') if key in state}


@bp.route('/downloads/<task_id>/status', methods=['GET'])
def get_zip_status(task_id):
    state = kv_get(f'zip-task:{task_id}')
    if not state:
        return jsonify({'error': 'Download not found or expired'}), 404
    return jsonify(_public_state(state)), 500 if state['status'] == 'error' else 200


@bp.route('/downloads/<task_id>/file', methods=['GET'])
def download_zip_file(task_id):
    state = kv_get(f'zip-task:{task_id}')
    if not state:
        return jsonify({'error': 'Download not found or expired'}), 404
    if state['status'] != 'ready':
        return jsonify({'error': 'ZIP file not ready'}), 400
    zip_path = os.path.join(current_app.config['ZIP_OUTPUT_PATH'], os.path.basename(state['filename']))
    if not os.path.exists(zip_path):
        return jsonify({'error': 'ZIP file not found'}), 404
    return send_file(zip_path, mimetype='application/zip', as_attachment=True, download_name=state['download_name'])
