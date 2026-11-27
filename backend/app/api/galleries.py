"""Public gallery endpoints, scoped to the organization of the request."""
from flask import Blueprint, request, jsonify, make_response
from flask_login import current_user
from app import bcrypt
from app.models import db, Gallery, GalleryAccessLog
from app.services.analytics import record_view, external_referrer
from app.services.gallery_access import (
    apply_image_sort, find_public_gallery, access_error, has_session_access, grant_session_access,
    redeem_share_key, public_gallery_card, public_gallery_detail,
)
from app.services.tenancy import require_public_org

bp = Blueprint('galleries', __name__)

PREVIEW_LIMIT = 12


def _gallery_or_404(slug):
    gallery = find_public_gallery(slug)
    if gallery is None:
        return None, (jsonify({'error': 'Gallery not found'}), 404)
    return gallery, None


@bp.route('/api/galleries', methods=['GET'])
def list_public_galleries():
    org = require_public_org()
    galleries = Gallery.query.filter_by(organization_id=org.id, is_public=True)\
        .order_by(Gallery.created_at.desc()).all()
    return jsonify([public_gallery_card(g) for g in galleries]), 200


@bp.route('/api/galleries/<slug>', methods=['GET'])
def get_gallery_by_slug(slug):
    gallery, error = _gallery_or_404(slug)
    if error:
        return error

    redeem_share_key(gallery, request.args.get('key'))
    error = access_error(gallery)
    if error:
        return error

    images = apply_image_sort(gallery.images.filter_by(is_hidden=False), gallery.image_sort).all()

    # Admins previewing their own site are not visitors.
    if not current_user.is_authenticated and request.args.get('track') == '1':
        record_view(gallery.organization, 'gallery', gallery,
                    referrer=external_referrer(request.args.get('ref'), request.host))

    return jsonify(public_gallery_detail(gallery, images)), 200


@bp.route('/api/galleries/<slug>/preview', methods=['GET'])
def get_gallery_preview(slug):
    """A handful of image ids for hover animations on the landing page."""
    gallery, error = _gallery_or_404(slug)
    if error:
        return error
    if not has_session_access(gallery):
        return jsonify({'images': []}), 200
    images = apply_image_sort(gallery.images.filter_by(is_hidden=False), gallery.image_sort)\
        .limit(PREVIEW_LIMIT).all()
    return jsonify({'images': [{'id': img.id} for img in images]}), 200


@bp.route('/api/galleries/<slug>/authenticate', methods=['POST'])
def authenticate_gallery(slug):
    gallery, error = _gallery_or_404(slug)
    if error:
        return error

    data = request.get_json() or {}
    if redeem_share_key(gallery, data.get('key')):
        return jsonify({'message': 'Authentication successful'}), 200

    if gallery.is_public or not gallery.password_hash:
        return jsonify({'error': 'Gallery does not require password'}), 400

    password = data.get('password')
    if not password or not bcrypt.check_password_hash(gallery.password_hash, password):
        return jsonify({'error': 'Invalid password'}), 401

    grant_session_access(gallery)
    return jsonify({'message': 'Authentication successful'}), 200


def _valid_email(email):
    return bool(email) and '@' in email and '.' in email.split('@')[-1]


@bp.route('/api/galleries/<slug>/submit-email', methods=['POST'])
def submit_gallery_email(slug):
    gallery, error = _gallery_or_404(slug)
    if error:
        return error

    if not gallery.collect_emails:
        return jsonify({'error': 'Email collection not enabled'}), 400

    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    if not _valid_email(email):
        return jsonify({'error': 'Valid email address required'}), 400

    db.session.add(GalleryAccessLog(
        gallery_id=gallery.id, email=email, action='access', ip_address=request.remote_addr))
    db.session.commit()

    response = make_response(jsonify({'message': 'Email submitted successfully'}), 200)
    response.set_cookie(
        f'gallery_email_{gallery.id}',
        email,
        max_age=60 * 60 * 24 * 365,
        httponly=True,
        samesite='Lax',
        secure=request.is_secure
    )
    return response
