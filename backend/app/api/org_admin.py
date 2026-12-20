"""Endpoints an organization uses to run its own site: branding, team,
inquiries and analytics. Super admins reach the same endpoints for any
organization through the X-Org-Context header (see tenancy.admin_org)."""
from flask import Blueprint, request, jsonify
from flask_login import current_user
from app import cache
from app.models import db, Admin, AuditLog, Inquiry, Gallery, OrganizationMembership
from app.services.analytics import org_analytics
from app.services.gallery_access import clean_instagram
from app.services.members import MemberError, serialize_member, create_member, update_member, remove_from_org
from app.services.org_assets import AssetError, save_asset, remove_asset
from app.services.org_settings import THEMES, clean_settings, clean_accent, resolve_settings
from app.services.tenancy import admin_org, asset_url, org_summary, public_site_url, ASSET_KINDS
from app.utils.decorators import admin_required, org_admin_required, audit_log
from app.utils.helpers import resolve_timezone, to_utc_iso

bp = Blueprint('org_admin', __name__, url_prefix='/api/admin')

ANALYTICS_CACHE_SECONDS = 120


def org_payload(org):
    return {
        **org_summary(org),
        'tagline': org.tagline,
        'contact_email': org.contact_email,
        'favicon_url': asset_url(org, 'favicon'),
        'portrait_url': asset_url(org, 'portrait'),
        'storage_quota_mb': org.storage_quota_mb,
        'photographer_instagram': org.photographer_instagram,
        'domains': [{'id': d.id, 'domain': d.domain, 'is_primary': d.is_primary} for d in org.domains],
        'site_url': public_site_url(org),
        'settings': resolve_settings(org.settings),
        'galleries': [{'id': g.id, 'name': g.name, 'slug': g.slug, 'is_public': g.is_public,
                       'is_featured': g.is_featured, 'cover_image_id': g.cover_image_id, 'category': g.category}
                      for g in org.galleries.order_by(Gallery.created_at.desc()).all()],
        'created_at': to_utc_iso(org.created_at),
    }


def apply_org_profile(org, data):
    """Fields both org admins and super admins may edit."""
    if 'name' in data:
        name = (data['name'] or '').strip()
        if not name:
            return 'Name cannot be empty'
        org.name = name[:200]
    if 'tagline' in data:
        org.tagline = (data['tagline'] or '').strip()[:300] or None
    if 'contact_email' in data:
        org.contact_email = (data['contact_email'] or '').strip()[:255] or None
    if 'theme' in data and data['theme'] in THEMES:
        org.theme = data['theme']
    if 'accent_color' in data:
        org.accent_color = clean_accent(data['accent_color'])
    if 'photographer_instagram' in data:
        org.photographer_instagram = clean_instagram(data['photographer_instagram'])
    if 'settings' in data:
        org.settings = clean_settings(data['settings'], org.settings)
    return None


@bp.route('/org', methods=['GET'])
@admin_required
def get_org():
    return jsonify(org_payload(admin_org())), 200


@bp.route('/org', methods=['PUT'])
@org_admin_required
@audit_log('update', 'organization')
def update_org():
    org = admin_org()
    error = apply_org_profile(org, request.get_json() or {})
    if error:
        return jsonify({'error': error}), 400
    db.session.commit()
    cache.clear()
    return jsonify(org_payload(org)), 200


@bp.route('/org/assets/<kind>', methods=['POST'])
@org_admin_required
@audit_log('upload_asset', 'organization')
def upload_org_asset(kind):
    if kind not in ASSET_KINDS:
        return jsonify({'error': 'Unknown asset'}), 404
    org = admin_org()
    try:
        save_asset(org, kind, request.files.get('file'))
    except AssetError as e:
        return jsonify({'error': str(e)}), 400
    db.session.commit()
    return jsonify({'url': asset_url(org, kind)}), 200


@bp.route('/org/assets/<kind>', methods=['DELETE'])
@org_admin_required
@audit_log('delete_asset', 'organization')
def delete_org_asset(kind):
    if kind not in ASSET_KINDS:
        return jsonify({'error': 'Unknown asset'}), 404
    remove_asset(admin_org(), kind)
    db.session.commit()
    return jsonify({'url': None}), 200


# -- team ------------------------------------------------------------------

def _member_or_404(user_id):
    return Admin.query.join(OrganizationMembership, OrganizationMembership.admin_id == Admin.id)\
        .filter(Admin.id == user_id, OrganizationMembership.organization_id == admin_org().id).first_or_404()


@bp.route('/members', methods=['GET'])
@admin_required
def list_members():
    org_id = admin_org().id
    members = Admin.query.join(OrganizationMembership, OrganizationMembership.admin_id == Admin.id)\
        .filter(OrganizationMembership.organization_id == org_id).order_by(Admin.created_at.desc()).all()
    return jsonify([serialize_member(m, org_id) for m in members]), 200


@bp.route('/members', methods=['POST'])
@org_admin_required
@audit_log('create', 'admin')
def create_org_member():
    try:
        member = create_member(admin_org().id, request.get_json() or {})
    except MemberError as e:
        return jsonify({'error': str(e)}), e.status
    return jsonify(serialize_member(member, admin_org().id)), 201


@bp.route('/members/<int:user_id>', methods=['PUT'])
@org_admin_required
@audit_log('update', 'admin')
def update_org_member(user_id):
    member = _member_or_404(user_id)
    if member.is_super_admin and not current_user.is_super_admin:
        return jsonify({'error': 'Super admin accounts can only be changed by a super admin'}), 403
    try:
        update_member(member, request.get_json() or {}, org_id=admin_org().id)
    except MemberError as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), e.status
    return jsonify(serialize_member(member, admin_org().id)), 200


@bp.route('/members/<int:user_id>', methods=['DELETE'])
@org_admin_required
@audit_log('delete', 'admin')
def delete_org_member(user_id):
    member = _member_or_404(user_id)
    if member.is_super_admin and not current_user.is_super_admin:
        return jsonify({'error': 'Super admin accounts can only be removed by a super admin'}), 403
    try:
        deleted = remove_from_org(member, admin_org().id)
    except MemberError as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), e.status
    return jsonify({'message': 'Account deleted' if deleted else 'Removed from this organization',
                    'account_deleted': deleted}), 200


# -- inquiries -------------------------------------------------------------

def _inquiry_payload(i):
    return {
        'id': i.id, 'name': i.name, 'email': i.email, 'phone': i.phone, 'service': i.service,
        'event_date': i.event_date, 'message': i.message, 'is_read': i.is_read,
        'is_archived': i.is_archived, 'created_at': to_utc_iso(i.created_at),
    }


@bp.route('/inquiries', methods=['GET'])
@admin_required
def list_inquiries():
    status = request.args.get('status', 'inbox')
    query = Inquiry.query.filter_by(organization_id=admin_org().id)
    query = query.filter_by(is_archived=(status == 'archived'))
    items = query.order_by(Inquiry.created_at.desc()).limit(500).all()
    unread = Inquiry.query.filter_by(organization_id=admin_org().id, is_read=False, is_archived=False).count()
    return jsonify({'inquiries': [_inquiry_payload(i) for i in items], 'unread': unread}), 200


@bp.route('/inquiries/<int:inquiry_id>', methods=['PUT'])
@admin_required
def update_inquiry(inquiry_id):
    inquiry = Inquiry.query.filter_by(id=inquiry_id, organization_id=admin_org().id).first_or_404()
    data = request.get_json() or {}
    for field in ('is_read', 'is_archived'):
        if field in data:
            setattr(inquiry, field, bool(data[field]))
    db.session.commit()
    return jsonify(_inquiry_payload(inquiry)), 200


@bp.route('/inquiries/<int:inquiry_id>', methods=['DELETE'])
@admin_required
@audit_log('delete', 'inquiry')
def delete_inquiry(inquiry_id):
    inquiry = Inquiry.query.filter_by(id=inquiry_id, organization_id=admin_org().id).first_or_404()
    db.session.delete(inquiry)
    db.session.commit()
    return jsonify({'message': 'Inquiry deleted'}), 200


# -- analytics & audit -----------------------------------------------------

@bp.route('/analytics', methods=['GET'])
@admin_required
def get_org_analytics():
    days = request.args.get('days', 30, type=int)
    tz_name = request.args.get('tz', 'UTC')
    tz = resolve_timezone(tz_name)
    if tz is None:
        return jsonify({'error': 'Unknown timezone'}), 400
    org = admin_org()
    key = f'org-analytics:{org.id}:{days}:{tz_name}'
    data = cache.get(key)
    if data is None:
        data = org_analytics(org, days, tz)
        cache.set(key, data, timeout=ANALYTICS_CACHE_SECONDS)
    return jsonify(data), 200


@bp.route('/audit-logs', methods=['GET'])
@org_admin_required
def get_audit_logs():
    page = request.args.get('page', 1, type=int)
    per_page = min(request.args.get('per_page', 50, type=int), 200)
    pagination = AuditLog.query.filter_by(organization_id=admin_org().id)\
        .order_by(AuditLog.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)
    return jsonify({
        'logs': [{
            'id': log.id, 'admin_id': log.admin_id, 'username': log.admin.username if log.admin else None,
            'action': log.action, 'resource_type': log.resource_type, 'resource_id': log.resource_id,
            'created_at': to_utc_iso(log.created_at),
        } for log in pagination.items],
        'total': pagination.total, 'page': pagination.page, 'pages': pagination.pages,
    }), 200
