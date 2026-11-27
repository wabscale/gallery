"""Which organization a request belongs to.

Public requests resolve their organization from, in order:
  1. an explicit X-Org-Slug header (sent by the frontend on /o/<slug> paths),
  2. the request Host matched against organization_domains,
  3. the default organization.

Admin requests use the signed-in user's organization. Super admins can work
inside any organization by sending X-Org-Context: <organization id>; without
it they land in their home organization (or the default one).
"""
import os
from flask import g, request, current_app, abort, jsonify
from flask_login import current_user

from app.models import db, Organization, OrganizationDomain, Gallery
from app.services.org_settings import normalize_domain

ASSET_KINDS = ('logo', 'favicon', 'portrait')


def default_org():
    return Organization.query.filter_by(is_default=True).first() or Organization.query.order_by(Organization.id).first()


def _org_for_host(host):
    host = normalize_domain(host)
    if not host:
        return None
    candidates = [host, host[4:] if host.startswith('www.') else f'www.{host}']
    domain = OrganizationDomain.query.filter(OrganizationDomain.domain.in_(candidates)).first()
    return domain.organization if domain else None


def public_org():
    """Organization for a public request, or None if an explicit slug is unknown."""
    if 'public_org' in g:
        return g.public_org
    slug = request.headers.get('X-Org-Slug') or request.args.get('org')
    if slug:
        org = Organization.query.filter_by(slug=slug.strip().lower()).first()
    else:
        org = _org_for_host(request.host) or default_org()
    g.public_org = org
    return org


def require_public_org():
    """Public organization or an early JSON error response (raised via abort)."""
    org = public_org()
    if org is None:
        abort(_json_abort({'error': 'Site not found'}, 404))
    if not org.is_active:
        abort(_json_abort({'error': 'This site is currently unavailable', 'org_inactive': True}, 410))
    return org


def _json_abort(payload, status):
    response = jsonify(payload)
    response.status_code = status
    return response


def admin_org():
    """Organization an authenticated admin is currently working in."""
    if 'admin_org' in g:
        return g.admin_org
    org = None
    if current_user.is_super_admin:
        requested = request.headers.get('X-Org-Context', type=int)
        if requested:
            org = db.session.get(Organization, requested)
        org = org or current_user.organization or default_org()
    else:
        org = current_user.organization
    if org is None:
        abort(_json_abort({'error': 'No organization selected'}, 400))
    g.admin_org = org
    return org


def can_manage_gallery(gallery):
    if not current_user.is_authenticated or not current_user.is_active:
        return False
    return current_user.is_super_admin or current_user.organization_id == gallery.organization_id


def org_gallery_or_404(gallery_id):
    """Gallery inside the admin's current organization."""
    gallery = Gallery.query.filter_by(id=gallery_id, organization_id=admin_org().id).first()
    if gallery is None:
        abort(_json_abort({'error': 'Gallery not found'}, 404))
    return gallery


def org_asset_dir(org_id):
    return os.path.join(current_app.config['ORG_DATA_PATH'], str(org_id))


def org_asset_path(org, kind):
    filename = getattr(org, f'{kind}_filename')
    return os.path.join(org_asset_dir(org.id), filename) if filename else None


def asset_url(org, kind):
    filename = getattr(org, f'{kind}_filename')
    if not filename:
        return None
    version = int(org.updated_at.timestamp()) if org.updated_at else 0
    return f'/api/org-assets/{org.id}/{kind}?v={version}'


def org_summary(org):
    """Small identity payload used in switchers, lists and /me."""
    if org is None:
        return None
    primary = org.primary_domain
    return {
        'id': org.id,
        'name': org.name,
        'slug': org.slug,
        'is_active': org.is_active,
        'is_default': org.is_default,
        'theme': org.theme,
        'accent_color': org.accent_color,
        'logo_url': asset_url(org, 'logo'),
        'primary_domain': primary.domain if primary else None,
    }


def public_site_url(org):
    """Best absolute-ish URL for an organization's public site."""
    primary = org.primary_domain
    if primary:
        return f'https://{primary.domain}'
    return f'/o/{org.slug}'
