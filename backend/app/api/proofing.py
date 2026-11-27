"""Client proofing: visitors pick favorites the photographer can review.

A client starts a selection with their name and email; the selection token
is kept in an httponly cookie scoped to the gallery so they can come back and
keep editing until they submit.
"""
import secrets
from datetime import datetime
from flask import Blueprint, request, jsonify, make_response
from app.models import db, Image, ProofingSelection, ProofingFavorite
from app.services import notifications
from app.services.gallery_access import find_public_gallery, access_error, visitor_email
from app.utils.helpers import to_utc_iso

bp = Blueprint('proofing', __name__, url_prefix='/api/galleries/<slug>/proofing')

COOKIE_AGE = 60 * 60 * 24 * 180


def _cookie_name(gallery):
    return f'proof_{gallery.id}'


def _load(slug):
    """(gallery, selection, error) for a proofing-enabled gallery the visitor can open."""
    gallery = find_public_gallery(slug)
    if gallery is None:
        return None, None, (jsonify({'error': 'Gallery not found'}), 404)
    error = access_error(gallery)
    if error:
        return None, None, error
    if not gallery.proofing_enabled:
        return None, None, (jsonify({'error': 'Proofing is not enabled for this gallery'}), 400)
    token = request.cookies.get(_cookie_name(gallery))
    selection = ProofingSelection.query.filter_by(gallery_id=gallery.id, token=token).first() if token else None
    return gallery, selection, None


def _payload(gallery, selection):
    base = {'limit': gallery.proofing_limit, 'suggested_email': visitor_email(gallery)}
    if selection is None:
        return {**base, 'selection': None}
    return {**base, 'selection': {
        'client_name': selection.client_name,
        'client_email': selection.client_email,
        'note': selection.note,
        'submitted_at': to_utc_iso(selection.submitted_at),
        'favorites': {str(f.image_id): {'note': f.note} for f in selection.favorites},
    }}


@bp.route('', methods=['GET'])
def get_selection(slug):
    gallery, selection, error = _load(slug)
    if error:
        return error
    return jsonify(_payload(gallery, selection)), 200


@bp.route('/start', methods=['POST'])
def start_selection(slug):
    gallery, selection, error = _load(slug)
    if error:
        return error
    data = request.get_json() or {}
    name = (data.get('name') or '').strip()[:200]
    email = (data.get('email') or '').strip().lower()[:255]
    if not name or '@' not in email:
        return jsonify({'error': 'Your name and a valid email are required'}), 400

    if selection is None:
        selection = ProofingSelection(gallery_id=gallery.id, token=secrets.token_urlsafe(32))
        db.session.add(selection)
    selection.client_name = name
    selection.client_email = email
    db.session.commit()

    response = make_response(jsonify(_payload(gallery, selection)), 200)
    response.set_cookie(_cookie_name(gallery), selection.token, max_age=COOKIE_AGE,
                        httponly=True, samesite='Lax', secure=request.is_secure)
    return response


def _editable(slug):
    gallery, selection, error = _load(slug)
    if error:
        return None, None, error
    if selection is None:
        return None, None, (jsonify({'error': 'Start a selection first', 'requires_identity': True}), 409)
    if selection.submitted_at:
        return None, None, (jsonify({'error': 'This selection has been submitted'}), 409)
    return gallery, selection, None


@bp.route('/favorites/<int:image_id>', methods=['PUT'])
def put_favorite(slug, image_id):
    gallery, selection, error = _editable(slug)
    if error:
        return error
    image = Image.query.filter_by(id=image_id, gallery_id=gallery.id, is_hidden=False).first()
    if image is None:
        return jsonify({'error': 'Photo not found'}), 404

    favorite = next((f for f in selection.favorites if f.image_id == image_id), None)
    if favorite is None:
        if gallery.proofing_limit and len(selection.favorites) >= gallery.proofing_limit:
            return jsonify({'error': f'You can pick up to {gallery.proofing_limit} photos'}), 409
        favorite = ProofingFavorite(image_id=image_id)
        selection.favorites.append(favorite)
    note = (request.get_json(silent=True) or {}).get('note')
    if note is not None:
        favorite.note = note.strip()[:500] or None
    selection.updated_at = datetime.utcnow()
    db.session.commit()
    return jsonify(_payload(gallery, selection)), 200


@bp.route('/favorites/<int:image_id>', methods=['DELETE'])
def delete_favorite(slug, image_id):
    gallery, selection, error = _editable(slug)
    if error:
        return error
    selection.favorites = [f for f in selection.favorites if f.image_id != image_id]
    selection.updated_at = datetime.utcnow()
    db.session.commit()
    return jsonify(_payload(gallery, selection)), 200


@bp.route('', methods=['PUT'])
def update_note(slug):
    gallery, selection, error = _editable(slug)
    if error:
        return error
    selection.note = ((request.get_json() or {}).get('note') or '').strip()[:5000] or None
    db.session.commit()
    return jsonify(_payload(gallery, selection)), 200


@bp.route('/submit', methods=['POST'])
def submit_selection(slug):
    gallery, selection, error = _editable(slug)
    if error:
        return error
    if not selection.favorites:
        return jsonify({'error': 'Pick at least one photo before submitting'}), 400
    selection.submitted_at = datetime.utcnow()
    db.session.commit()
    notifications.selection_submitted(selection)
    return jsonify(_payload(gallery, selection)), 200
