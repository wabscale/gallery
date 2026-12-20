"""Public, organization-scoped site endpoints."""
import os
from flask import Blueprint, request, jsonify, send_file, abort
from flask_login import current_user
from app.models import db, Gallery, Inquiry, Organization
from app.services import notifications
from app.services.site_icons import ICON_SIZES, icon_path, icon_urls
from app.services.site_meta import legal_payload, manifest_url
from app.services.analytics import record_view, external_referrer
from app.services.org_settings import resolve_settings
from app.services.tenancy import (
    require_public_org, public_org, asset_url, org_asset_path, public_site_url, ASSET_KINDS,
)

bp = Blueprint('site', __name__, url_prefix='/api')

MAX_SLIDES = 12
ASSET_MIMETYPES = {
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
    '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
}


def _slide(gallery):
    version = gallery.cover_image_id
    return {
        'gallery_id': gallery.id,
        'name': gallery.name,
        'slug': gallery.slug,
        'category': gallery.category,
        'image_url': f'/images/cover/{gallery.id}?size=xlarge&v={version}',
        'preview_url': f'/images/cover/{gallery.id}?size=small&v={version}',
    }


def banner_slides(org, banner):
    query = Gallery.query.filter(
        Gallery.organization_id == org.id, Gallery.is_public.is_(True), Gallery.cover_image_id.isnot(None))
    if banner['source'] == 'selected' and banner['gallery_ids']:
        by_id = {g.id: g for g in query.filter(Gallery.id.in_(banner['gallery_ids'])).all()}
        galleries = [by_id[i] for i in banner['gallery_ids'] if i in by_id]
    elif banner['source'] == 'featured':
        galleries = query.filter(Gallery.is_featured.is_(True)).order_by(Gallery.created_at.desc()).all()
    else:
        galleries = query.order_by(Gallery.created_at.desc()).all()
    return [_slide(g) for g in galleries[:MAX_SLIDES]]


def _categories(org):
    rows = db.session.query(Gallery.category).filter(
        Gallery.organization_id == org.id, Gallery.is_public.is_(True), Gallery.category.isnot(None)
    ).distinct().all()
    return sorted({r.category for r in rows if r.category}, key=str.lower)


def site_payload(org):
    settings = resolve_settings(org.settings)
    contact = settings['contact']
    return {
        'id': org.id,
        'slug': org.slug,
        'name': org.name,
        'tagline': org.tagline,
        'theme': org.theme,
        'accent_color': org.accent_color,
        'logo_url': asset_url(org, 'logo'),
        'favicon_url': asset_url(org, 'favicon'),
        'icons': icon_urls(org),
        'manifest_url': manifest_url(org),
        'portrait_url': asset_url(org, 'portrait'),
        'contact_email': org.contact_email if contact['show_email'] else None,
        'site_url': public_site_url(org),
        'settings': settings,
        'categories': _categories(org),
        'banner_slides': banner_slides(org, settings['banner']) if settings['banner']['enabled'] else [],
        'legal': legal_payload(org, settings),
    }


@bp.route('/site', methods=['GET'])
def get_site():
    return jsonify(site_payload(require_public_org())), 200


@bp.route('/site-settings', methods=['GET'])
def get_legacy_site_settings():
    """Kept for clients cached before organizations existed."""
    org = require_public_org()
    settings = resolve_settings(org.settings)
    return jsonify({
        'site_title': settings['site_title'] or org.name,
        'site_heading': org.name,
        'gallery_card_aspect_ratio': settings['card_aspect_ratio'],
        'has_favicon': bool(org.favicon_filename),
    }), 200


@bp.route('/track', methods=['POST'])
def track_view():
    org = require_public_org()
    if current_user.is_authenticated:
        return '', 204
    data = request.get_json(silent=True) or {}
    if data.get('kind') != 'landing':
        return jsonify({'error': 'Unsupported event'}), 400
    record_view(org, 'landing', referrer=external_referrer(data.get('ref'), request.host))
    return '', 204


def _inquiry_error(data, contact):
    if not contact['enabled']:
        return 'Contact form is not enabled'
    if not (data.get('name') or '').strip() or not (data.get('message') or '').strip():
        return 'Name and message are required'
    email = (data.get('email') or '').strip()
    if '@' not in email or '.' not in email.split('@')[-1]:
        return 'A valid email address is required'
    return None


@bp.route('/inquiries', methods=['POST'])
def create_inquiry():
    org = require_public_org()
    data = request.get_json(silent=True) or {}
    # Honeypot: real visitors never see this field, bots fill everything in.
    if data.get('company_website'):
        return jsonify({'message': 'Thanks! Your message has been sent.'}), 201
    error = _inquiry_error(data, resolve_settings(org.settings)['contact'])
    if error:
        return jsonify({'error': error}), 400

    inquiry = Inquiry(
        organization_id=org.id,
        name=data['name'].strip()[:200],
        email=data['email'].strip().lower()[:255],
        phone=(data.get('phone') or '').strip()[:50] or None,
        service=(data.get('service') or '').strip()[:200] or None,
        event_date=(data.get('event_date') or '').strip()[:50] or None,
        message=data['message'].strip()[:5000],
        ip_address=request.remote_addr,
    )
    db.session.add(inquiry)
    db.session.commit()
    notifications.new_inquiry(inquiry)
    return jsonify({'message': 'Thanks! Your message has been sent.'}), 201


def _send_asset(org, kind):
    path = org_asset_path(org, kind) if org else None
    if not path or not os.path.exists(path):
        abort(404)
    ext = os.path.splitext(path)[1].lower()
    response = send_file(path, mimetype=ASSET_MIMETYPES.get(ext, 'application/octet-stream'), max_age=86400)
    if ext == '.svg':
        # Uploaded SVGs are rendered as images only, never as active documents.
        response.headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; sandbox"
    return response


@bp.route('/org-assets/<int:org_id>/<kind>', methods=['GET'])
def serve_org_asset(org_id, kind):
    if kind not in ASSET_KINDS:
        abort(404)
    return _send_asset(db.session.get(Organization, org_id), kind)


@bp.route('/org-assets/<int:org_id>/icons/<int:size>.png', methods=['GET'])
def serve_org_icon(org_id, size):
    org = db.session.get(Organization, org_id)
    if org is None or size not in ICON_SIZES:
        abort(404)
    return send_file(icon_path(org, size), mimetype='image/png', max_age=86400)


@bp.route('/favicon.ico', methods=['GET'])
def serve_favicon():
    org = public_org()
    if org is None:
        abort(404)
    if org.favicon_filename:
        return _send_asset(org, 'favicon')
    # Sites without an uploaded favicon still get their generated icon.
    return send_file(icon_path(org, 32), mimetype='image/png', max_age=86400)
