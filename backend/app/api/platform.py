"""Super admin endpoints: organizations, cross-organization users and analytics."""
import os
from flask import Blueprint, request, jsonify, current_app
from flask_login import current_user, logout_user
from app import cache
from app.models import db, Admin, AuditLog, Organization, OrganizationDomain, OrganizationMembership
from app.api.org_admin import org_payload, apply_org_profile
from app.services.analytics import platform_analytics, org_analytics
from app.services import notifications
from app.services.members import (
    MemberError, serialize_member, create_member, update_member, delete_member, reset_two_factor,
    add_membership, remove_from_org,
)
from app.services.org_assets import AssetError, save_asset, remove_asset
from app.services.org_settings import THEMES, clean_settings, normalize_domain, is_valid_domain
from app.services.tenancy import asset_url, org_asset_dir, ASSET_KINDS
from app.services.traefik_sync import sync_traefik_domains
from app.jobs.cleanup_jobs import discard
from app.utils.decorators import super_admin_required, audit_log
from app.utils.helpers import resolve_timezone, slugify, to_utc_iso

bp = Blueprint('platform', __name__, url_prefix='/api/platform')

RESERVED_SLUGS = {'admin', 'api', 'images', 'o', 'gallery', 'static', 'assets'}
ANALYTICS_CACHE_SECONDS = 120


def _org_or_404(org_id):
    return Organization.query.get_or_404(org_id)


def _tz_or_error():
    tz_name = request.args.get('tz', 'UTC')
    tz = resolve_timezone(tz_name)
    return tz_name, tz


def _clean_slug(value):
    slug = slugify(value or '')[:100]
    if not slug:
        return None, 'Slug is required'
    if slug in RESERVED_SLUGS:
        return None, f'"{slug}" is reserved'
    return slug, None


def _add_domain(org, raw, primary=False):
    domain = normalize_domain(raw)
    if not is_valid_domain(domain):
        return f'"{raw}" is not a valid domain'
    if OrganizationDomain.query.filter_by(domain=domain).first():
        return f'{domain} is already used by an organization'
    if primary or not org.domains:
        for d in org.domains:
            d.is_primary = False
        primary = True
    org.domains.append(OrganizationDomain(domain=domain, is_primary=primary))
    return None


# -- analytics -------------------------------------------------------------

@bp.route('/analytics', methods=['GET'])
@super_admin_required
def get_platform_analytics():
    days = request.args.get('days', 30, type=int)
    tz_name, tz = _tz_or_error()
    if tz is None:
        return jsonify({'error': 'Unknown timezone'}), 400
    key = f'platform-analytics:{days}:{tz_name}'
    data = cache.get(key)
    if data is None:
        data = platform_analytics(days, tz)
        cache.set(key, data, timeout=ANALYTICS_CACHE_SECONDS)
    return jsonify(data), 200


@bp.route('/organizations/<int:org_id>/analytics', methods=['GET'])
@super_admin_required
def get_organization_analytics(org_id):
    tz_name, tz = _tz_or_error()
    if tz is None:
        return jsonify({'error': 'Unknown timezone'}), 400
    return jsonify(org_analytics(_org_or_404(org_id), request.args.get('days', 30, type=int), tz)), 200


# -- organizations ---------------------------------------------------------

@bp.route('/organizations', methods=['GET'])
@super_admin_required
def list_organizations():
    orgs = Organization.query.order_by(Organization.is_default.desc(), Organization.name).all()
    return jsonify([org_payload(o) | {'members': o.memberships.count()} for o in orgs]), 200


def _create_org(data):
    """Build and validate a new organization; returns (org, error)."""
    name = (data.get('name') or '').strip()
    if not name:
        return None, 'Name is required'
    slug, error = _clean_slug(data.get('slug') or name)
    if error:
        return None, error
    if Organization.query.filter_by(slug=slug).first():
        return None, f'Slug "{slug}" is already taken'

    org = Organization(name=name[:200], slug=slug,
                       theme=data.get('theme') if data.get('theme') in THEMES else 'editorial',
                       settings=clean_settings({}))
    apply_org_profile(org, {k: v for k, v in data.items() if k in ('tagline', 'contact_email', 'accent_color')})
    for raw in data.get('domains') or []:
        if raw and (error := _add_domain(org, raw)):
            return None, error
    return org, None


@bp.route('/organizations', methods=['POST'])
@super_admin_required
@audit_log('create', 'organization')
def create_organization():
    data = request.get_json() or {}
    org, error = _create_org(data)
    if error:
        return jsonify({'error': error}), 400
    db.session.add(org)
    db.session.flush()

    owner = data.get('admin')
    if owner and owner.get('username'):
        try:
            create_member(org.id, {**owner, 'role': 'admin'})
        except MemberError as e:
            db.session.rollback()
            return jsonify({'error': f'Admin account: {e}'}), e.status
    db.session.commit()
    sync_traefik_domains()
    return jsonify(org_payload(org)), 201


@bp.route('/organizations/<int:org_id>', methods=['GET'])
@super_admin_required
def get_organization(org_id):
    org = _org_or_404(org_id)
    members = [m.admin for m in org.memberships.order_by(OrganizationMembership.created_at.desc()).all()]
    return jsonify(org_payload(org) | {'members': [serialize_member(m, org.id) for m in members]}), 200


def _apply_platform_fields(org, data):
    if 'slug' in data:
        slug, error = _clean_slug(data['slug'])
        if error:
            return error
        if Organization.query.filter(Organization.slug == slug, Organization.id != org.id).first():
            return f'Slug "{slug}" is already taken'
        org.slug = slug
    if 'is_active' in data:
        if org.is_default and not data['is_active']:
            return 'The default organization cannot be suspended'
        org.is_active = bool(data['is_active'])
    if 'storage_quota_mb' in data:
        quota = data['storage_quota_mb']
        org.storage_quota_mb = int(quota) if isinstance(quota, int) and quota > 0 else None
    if data.get('is_default'):
        Organization.query.filter(Organization.id != org.id).update({'is_default': False})
        org.is_default = True
        org.is_active = True
    return None


@bp.route('/organizations/<int:org_id>', methods=['PUT'])
@super_admin_required
@audit_log('update', 'organization')
def update_organization(org_id):
    org = _org_or_404(org_id)
    data = request.get_json() or {}
    was_active = org.is_active
    error = apply_org_profile(org, data) or _apply_platform_fields(org, data)
    if error:
        db.session.rollback()
        return jsonify({'error': error}), 400
    db.session.commit()
    if was_active != org.is_active:
        notifications.org_status_changed(org, org.is_active, current_user)
    cache.clear()
    return jsonify(org_payload(org)), 200


@bp.route('/organizations/<int:org_id>', methods=['DELETE'])
@super_admin_required
@audit_log('delete', 'organization')
def delete_organization(org_id):
    org = _org_or_404(org_id)
    if org.is_default:
        return jsonify({'error': 'The default organization cannot be deleted'}), 400
    if (request.get_json(silent=True) or {}).get('confirm') != org.slug:
        return jsonify({'error': 'Type the organization slug to confirm deletion'}), 400

    org_name = org.name
    gallery_root = current_app.config['GALLERY_DATA_PATH']
    gallery_dirs = [os.path.join(gallery_root, str(g.id)) for g in org.galleries.all()]
    for membership in org.memberships.all():
        member = membership.admin
        member.memberships.remove(membership)
        # Accounts that belong nowhere else go with the organization.
        if not member.memberships and not member.is_super_admin and member.id != current_user.id:
            delete_member(member)
        elif member.organization_id == org.id:
            member.organization_id = member.memberships[0].organization_id if member.memberships else None
    db.session.flush()
    db.session.delete(org)
    db.session.commit()

    discard(gallery_dirs + [org_asset_dir(org_id)], f'Remove files of deleted organization {org_name}')
    sync_traefik_domains()
    cache.clear()
    return jsonify({'message': 'Organization deleted'}), 200


@bp.route('/organizations/<int:org_id>/domains', methods=['POST'])
@super_admin_required
@audit_log('add_domain', 'organization')
def add_domain(org_id):
    org = _org_or_404(org_id)
    data = request.get_json() or {}
    error = _add_domain(org, data.get('domain'), bool(data.get('is_primary')))
    if error:
        return jsonify({'error': error}), 400
    db.session.commit()
    notifications.domain_added(org, normalize_domain(data.get('domain')))
    sync_traefik_domains()
    return jsonify(org_payload(org)), 201


@bp.route('/organizations/<int:org_id>/domains/<int:domain_id>', methods=['PUT'])
@super_admin_required
def make_primary_domain(org_id, domain_id):
    org = _org_or_404(org_id)
    for d in org.domains:
        d.is_primary = d.id == domain_id
    db.session.commit()
    return jsonify(org_payload(org)), 200


@bp.route('/organizations/<int:org_id>/domains/<int:domain_id>', methods=['DELETE'])
@super_admin_required
@audit_log('remove_domain', 'organization')
def remove_domain(org_id, domain_id):
    org = _org_or_404(org_id)
    domain = OrganizationDomain.query.filter_by(id=domain_id, organization_id=org.id).first_or_404()
    was_primary = domain.is_primary
    org.domains.remove(domain)
    if was_primary and org.domains:
        org.domains[0].is_primary = True
    db.session.commit()
    sync_traefik_domains()
    return jsonify(org_payload(org)), 200


@bp.route('/organizations/<int:org_id>/assets/<kind>', methods=['POST', 'DELETE'])
@super_admin_required
def manage_asset(org_id, kind):
    if kind not in ASSET_KINDS:
        return jsonify({'error': 'Unknown asset'}), 404
    org = _org_or_404(org_id)
    if request.method == 'DELETE':
        remove_asset(org, kind)
    else:
        try:
            save_asset(org, kind, request.files.get('file'))
        except AssetError as e:
            return jsonify({'error': str(e)}), 400
    db.session.commit()
    return jsonify({'url': asset_url(org, kind)}), 200


# -- users -----------------------------------------------------------------

@bp.route('/users', methods=['GET'])
@super_admin_required
def list_users():
    users = Admin.query.order_by(Admin.created_at.desc()).all()
    return jsonify([serialize_member(u) for u in users]), 200


@bp.route('/users', methods=['POST'])
@super_admin_required
@audit_log('create', 'admin')
def create_user():
    data = request.get_json() or {}
    memberships = data.get('memberships') or (
        [{'organization_id': data['organization_id'], 'role': data.get('role')}] if data.get('organization_id') else [])
    if any(not db.session.get(Organization, m.get('organization_id') or 0) for m in memberships):
        return jsonify({'error': 'Organization not found'}), 404
    if not memberships and not data.get('is_super_admin'):
        return jsonify({'error': 'Choose an organization or make the user a super admin'}), 400
    first = memberships[0] if memberships else {}
    try:
        user = create_member(first.get('organization_id'), {**data, 'role': first.get('role')}, allow_super=True)
        for extra in memberships[1:]:
            add_membership(user, extra['organization_id'], extra.get('role'))
        db.session.commit()
    except MemberError as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), e.status
    return jsonify(serialize_member(user)), 201


@bp.route('/users/<int:user_id>', methods=['PUT'])
@super_admin_required
@audit_log('update', 'admin')
def update_user(user_id):
    user = Admin.query.get_or_404(user_id)
    try:
        update_member(user, request.get_json() or {}, allow_super=True)
    except MemberError as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), e.status
    return jsonify(serialize_member(user)), 200


@bp.route('/users/<int:user_id>/notifications', methods=['GET'])
@super_admin_required
def get_user_notifications(user_id):
    user = Admin.query.get_or_404(user_id)
    return jsonify({'notifications': notifications.serialize_prefs(user)}), 200


@bp.route('/users/<int:user_id>/notifications', methods=['PUT'])
@super_admin_required
@audit_log('update_notifications', 'admin')
def update_user_notifications(user_id):
    user = Admin.query.get_or_404(user_id)
    notifications.apply_prefs(user, request.get_json() or {})
    db.session.commit()
    return jsonify({'notifications': notifications.serialize_prefs(user)}), 200


# -- organization memberships ------------------------------------------------

@bp.route('/organizations/<int:org_id>/members', methods=['POST'])
@super_admin_required
@audit_log('add_member', 'organization')
def add_org_member(org_id):
    """Add an existing account to an organization."""
    org = _org_or_404(org_id)
    data = request.get_json() or {}
    user = Admin.query.get_or_404(data.get('user_id'))
    try:
        add_membership(user, org.id, data.get('role'))
    except MemberError as e:
        return jsonify({'error': str(e)}), e.status
    db.session.commit()
    notifications.access_changed(user, [(org.name, f'Added as {user.role_in(org.id)}')], current_user)
    return jsonify(serialize_member(user, org.id)), 201


@bp.route('/organizations/<int:org_id>/members/<int:user_id>', methods=['PUT'])
@super_admin_required
@audit_log('update_member', 'organization')
def update_org_member(org_id, user_id):
    user = Admin.query.get_or_404(user_id)
    try:
        update_member(user, {'role': (request.get_json() or {}).get('role')}, org_id=org_id)
    except MemberError as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), e.status
    return jsonify(serialize_member(user, org_id)), 200


@bp.route('/organizations/<int:org_id>/members/<int:user_id>', methods=['DELETE'])
@super_admin_required
@audit_log('remove_member', 'organization')
def remove_org_member(org_id, user_id):
    try:
        deleted = remove_from_org(Admin.query.get_or_404(user_id), org_id)
    except MemberError as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), e.status
    return jsonify({'account_deleted': deleted}), 200


@bp.route('/users/<int:user_id>/reset-2fa', methods=['POST'])
@super_admin_required
@audit_log('reset_two_factor', 'admin')
def reset_user_two_factor(user_id):
    user = Admin.query.get_or_404(user_id)
    reset_two_factor(user)
    if user.id == current_user.id:
        logout_user()
    return jsonify(serialize_member(user)), 200


@bp.route('/users/<int:user_id>', methods=['DELETE'])
@super_admin_required
@audit_log('delete', 'admin')
def delete_user(user_id):
    try:
        delete_member(Admin.query.get_or_404(user_id))
    except MemberError as e:
        return jsonify({'error': str(e)}), e.status
    return jsonify({'message': 'User deleted successfully'}), 200


@bp.route('/audit-logs', methods=['GET'])
@super_admin_required
def get_audit_logs():
    query = AuditLog.query
    org_id = request.args.get('organization_id', type=int)
    if org_id:
        query = query.filter_by(organization_id=org_id)
    page = request.args.get('page', 1, type=int)
    pagination = query.order_by(AuditLog.created_at.desc()).paginate(page=page, per_page=50, error_out=False)
    org_names = dict(db.session.query(Organization.id, Organization.name).all())
    return jsonify({
        'logs': [{
            'id': log.id, 'username': log.admin.username if log.admin else None,
            'organization_id': log.organization_id, 'organization_name': org_names.get(log.organization_id),
            'action': log.action, 'resource_type': log.resource_type, 'resource_id': log.resource_id,
            'created_at': to_utc_iso(log.created_at),
        } for log in pagination.items],
        'total': pagination.total, 'page': pagination.page, 'pages': pagination.pages,
    }), 200
