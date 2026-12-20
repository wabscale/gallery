"""Setup links: invites and account resets (see services/account_links).

Super admins manage links for anyone; organization admins invite into their
own organization and reset accounts that belong only to it (the same rule as
other account-wide changes). Opening a link needs no sign-in.
"""
from flask import Blueprint, request, jsonify
from flask_login import current_user, logout_user

from app.api.admin import _start_pending
from app.models import db, Admin, Organization
from app.services import account_links as links
from app.services.members import MemberError, belongs_only_to
from app.services.tenancy import admin_org
from app.utils.decorators import org_admin_required, super_admin_required, audit_log
from app.utils.helpers import to_utc_iso

bp = Blueprint('account_links', __name__, url_prefix='/api')


def _error(e):
    return jsonify({'error': str(e)}), e.status


def _created(link, url, status=201):
    return jsonify({'link': links.serialize(link), 'url': url}), status


# -- super admins -------------------------------------------------------------

@bp.route('/platform/invites', methods=['POST'])
@super_admin_required
@audit_log('invite', 'admin')
def platform_invite():
    data = request.get_json() or {}
    org_id = data.get('organization_id') or None
    if org_id and db.session.get(Organization, org_id) is None:
        return jsonify({'error': 'Organization not found'}), 404
    try:
        link, url = links.create_invite(data.get('email'), current_user, org_id, data.get('role'),
                                        bool(data.get('is_super_admin')), bool(data.get('send_email')))
    except MemberError as e:
        return _error(e)
    return _created(link, url)


@bp.route('/platform/links', methods=['GET'])
@super_admin_required
def platform_links():
    return jsonify({'links': [links.serialize(link) for link in links.visible_links()]}), 200


@bp.route('/platform/links/<int:link_id>', methods=['DELETE'])
@super_admin_required
@audit_log('revoke_link', 'admin')
def platform_revoke(link_id):
    link = next((link for link in links.visible_links() if link.id == link_id), None)
    if link is None:
        return jsonify({'error': 'That link is no longer open'}), 404
    links.revoke(link)
    return jsonify({'ok': True}), 200


@bp.route('/platform/users/<int:user_id>/reset-link', methods=['POST'])
@super_admin_required
@audit_log('reset_link', 'admin')
def platform_reset_link(user_id):
    user = Admin.query.get_or_404(user_id)
    try:
        link, url = links.create_reset(user, current_user, bool((request.get_json() or {}).get('send_email')))
    except MemberError as e:
        return _error(e)
    return _created(link, url)


# -- organization admins --------------------------------------------------------

@bp.route('/admin/invites', methods=['POST'])
@org_admin_required
@audit_log('invite', 'admin')
def org_invite():
    data = request.get_json() or {}
    try:
        link, url = links.create_invite(data.get('email'), current_user, admin_org().id, data.get('role'),
                                        send_email=bool(data.get('send_email')))
    except MemberError as e:
        return _error(e)
    return _created(link, url)


@bp.route('/admin/links', methods=['GET'])
@org_admin_required
def org_links():
    return jsonify({'links': [links.serialize(link) for link in links.visible_links(admin_org().id)]}), 200


@bp.route('/admin/links/<int:link_id>', methods=['DELETE'])
@org_admin_required
@audit_log('revoke_link', 'admin')
def org_revoke(link_id):
    link = next((link for link in links.visible_links(admin_org().id) if link.id == link_id), None)
    if link is None:
        return jsonify({'error': 'That link is no longer open'}), 404
    links.revoke(link)
    return jsonify({'ok': True}), 200


@bp.route('/admin/members/<int:user_id>/reset-link', methods=['POST'])
@org_admin_required
@audit_log('reset_link', 'admin')
def org_reset_link(user_id):
    org = admin_org()
    user = Admin.query.get_or_404(user_id)
    if user.membership_in(org.id) is None:
        return jsonify({'error': 'Not a member of this organization'}), 404
    if not current_user.is_super_admin and not belongs_only_to(user, org.id):
        return jsonify({'error': f'{user.username} also belongs to other organizations, so only a super admin '
                                 'can reset their account.'}), 403
    try:
        link, url = links.create_reset(user, current_user, bool((request.get_json() or {}).get('send_email')))
    except MemberError as e:
        return _error(e)
    return _created(link, url)


# -- the person opening the link ------------------------------------------------

def _invalid():
    return jsonify({'error': 'This link has expired or was already used. Ask an administrator for a new one.'}), 404


@bp.route('/auth/setup', methods=['GET'])
def link_details():
    link = links.find(request.args.get('token'))
    if link is None:
        return _invalid()
    org = link.organization
    return jsonify({'purpose': link.purpose, 'email': link.email, 'username': links.suggested_username(link),
                    'organization_name': org.name if org else None, 'expires_at': to_utc_iso(link.expires_at)}), 200


@bp.route('/auth/setup', methods=['POST'])
def redeem_link():
    """Set the password, then continue to two-factor setup like a first sign-in."""
    data = request.get_json() or {}
    link = links.find(data.get('token'))
    if link is None:
        return _invalid()
    try:
        admin = links.redeem(link, data.get('password'), data.get('username'))
    except MemberError as e:
        db.session.rollback()
        return _error(e)
    logout_user()
    _start_pending(admin)
    return jsonify({'status': 'two_factor_setup', 'username': admin.username}), 200

