"""Admin accounts and their organization memberships.

An account can belong to several organizations with a role in each
(OrganizationMembership). Organization admins manage memberships of their
own organization; account-wide changes (identity, password, deactivation)
are only theirs to make when the person belongs to no other organization.
Super admins manage everything. Errors are raised as MemberError(message,
status) so the blueprints can translate them into JSON responses.
"""
from datetime import datetime

from flask_login import current_user, login_user

from app import bcrypt
from app.models import db, Admin, Gallery, Image, Organization, OrganizationMembership
from app.services import notifications, two_factor
from app.utils.helpers import to_utc_iso

MIN_PASSWORD = 8


class MemberError(ValueError):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def serialize_member(admin, org_id=None):
    """Account payload; with org_id, `role` is the role in that organization."""
    home = admin.organization
    return {
        'id': admin.id,
        'username': admin.username,
        'email': admin.email,
        'role': admin.role_in(org_id) if org_id else None,
        'is_active': admin.is_active,
        'is_super_admin': admin.is_super_admin,
        'organization_id': admin.organization_id,
        'organization_name': home.name if home else None,
        'memberships': [{'organization_id': m.organization_id, 'organization_name': m.organization.name,
                         'role': m.role} for m in admin.memberships],
        'last_login_at': to_utc_iso(admin.last_login_at),
        'created_at': to_utc_iso(admin.created_at),
        'gallery_count': admin.galleries.count(),
        'two_factor_enabled': admin.totp_enabled,
        'two_factor_enabled_at': to_utc_iso(admin.totp_enabled_at),
    }


def _check_unique(field, value, exclude_id=None):
    query = Admin.query.filter(getattr(Admin, field) == value)
    if exclude_id:
        query = query.filter(Admin.id != exclude_id)
    if query.first():
        raise MemberError(f'{field.capitalize()} already exists', 409)


def _check_password(password):
    if len(password) < MIN_PASSWORD:
        raise MemberError(f'Password must be at least {MIN_PASSWORD} characters')


def _clean_role(role):
    return role if role in OrganizationMembership.ROLES else 'admin'


def create_member(org_id, data, allow_super=False):
    """New account; org_id (if given) becomes its first membership and home."""
    username = (data.get('username') or '').strip()
    email = (data.get('email') or '').strip()
    password = data.get('password') or ''
    if not username or not email or not password:
        raise MemberError('Username, email, and password are required')
    _check_password(password)
    _check_unique('username', username)
    _check_unique('email', email)

    role = _clean_role(data.get('role'))
    admin = Admin(username=username, email=email, role=role, organization_id=org_id,
                  password_hash=bcrypt.generate_password_hash(password).decode('utf-8'),
                  is_active=data.get('is_active', True),
                  is_super_admin=bool(data.get('is_super_admin')) if allow_super else False)
    if org_id:
        admin.memberships.append(OrganizationMembership(organization_id=org_id, role=role))
    two_factor.rotate_session_token(admin)
    db.session.add(admin)
    db.session.commit()
    notifications.account_created(admin, current_user, db.session.get(Organization, org_id) if org_id else None)
    return admin


# -- memberships -------------------------------------------------------------

def set_role(admin, org_id, role):
    membership = admin.membership_in(org_id)
    if membership is None:
        raise MemberError('Not a member of this organization', 404)
    if admin.id == current_user.id and role != 'admin' and not admin.is_super_admin:
        raise MemberError('You cannot remove your own admin role')
    membership.role = _clean_role(role)


def _fix_home(admin):
    """Home organization must be one the account belongs to (or none)."""
    ids = [m.organization_id for m in admin.memberships]
    if admin.organization_id not in ids:
        admin.organization_id = ids[0] if ids else None


def add_membership(admin, org_id, role):
    if admin.membership_in(org_id):
        raise MemberError(f'{admin.username} is already a member', 409)
    admin.memberships.append(OrganizationMembership(organization_id=org_id, role=_clean_role(role)))
    _fix_home(admin)


def replace_memberships(admin, wanted):
    """Platform editor: make the account's memberships exactly `wanted` [(org_id, role)]."""
    wanted = {int(org_id): _clean_role(role) for org_id, role in wanted}
    for membership in list(admin.memberships):
        if membership.organization_id not in wanted:
            _hand_over_galleries(admin, membership.organization_id)
            admin.memberships.remove(membership)
    for org_id, role in wanted.items():
        existing = admin.membership_in(org_id)
        if existing:
            existing.role = role
        else:
            if db.session.get(Organization, org_id) is None:
                raise MemberError('Organization not found', 404)
            admin.memberships.append(OrganizationMembership(organization_id=org_id, role=role))
    _fix_home(admin)


def _hand_over_galleries(admin, org_id):
    """Galleries the account owned in an organization it is leaving pass to the actor."""
    Gallery.query.filter_by(owner_id=admin.id, organization_id=org_id).update({'owner_id': current_user.id})


def remove_from_org(admin, org_id):
    """Leave one organization; the account is deleted if nothing else remains.

    Returns True when the account itself was deleted.
    """
    membership = admin.membership_in(org_id)
    if membership is None:
        raise MemberError('Not a member of this organization', 404)
    if admin.id == current_user.id:
        raise MemberError('You cannot remove yourself')
    _hand_over_galleries(admin, org_id)
    admin.memberships.remove(membership)
    if not admin.memberships and not admin.is_super_admin:
        delete_member(admin)
        return True
    _fix_home(admin)
    db.session.commit()
    return False


# -- account updates ---------------------------------------------------------

def belongs_only_to(admin, org_id):
    return [m.organization_id for m in admin.memberships] == [org_id] and not admin.is_super_admin


def _snapshot(admin):
    return {'is_active': admin.is_active, 'is_super_admin': admin.is_super_admin,
            'memberships': {m.organization_id: m.role for m in admin.memberships}}


def _org_name(org_id):
    org = db.session.get(Organization, org_id)
    return org.name if org else f'#{org_id}'


def _describe_changes(before, admin):
    """Human-readable access changes for the notification email."""
    changes = []
    if before['is_active'] != admin.is_active:
        changes.append(('Status', 'Reactivated' if admin.is_active else 'Deactivated'))
    if before['is_super_admin'] != admin.is_super_admin:
        changes.append(('Super admin', 'Granted' if admin.is_super_admin else 'Removed'))
    after = {m.organization_id: m.role for m in admin.memberships}
    for org_id in sorted(set(before['memberships']) | set(after)):
        old, new = before['memberships'].get(org_id), after.get(org_id)
        if old != new:
            text = f'Added as {new}' if not old else 'Removed' if not new else f'{old.title()} to {new.title()}'
            changes.append((_org_name(org_id), text))
    return changes


def _apply_identity(admin, data):
    if 'username' in data:
        username = data['username'].strip()
        _check_unique('username', username, admin.id)
        admin.username = username
    if 'email' in data:
        email = data['email'].strip()
        _check_unique('email', email, admin.id)
        admin.email = email
    if data.get('password'):
        _check_password(data['password'])
        admin.password_hash = bcrypt.generate_password_hash(data['password']).decode('utf-8')
        admin.password_changed_at = datetime.utcnow()


def _apply_active(admin, data):
    if 'is_active' in data:
        if admin.id == current_user.id and not data['is_active']:
            raise MemberError('Cannot deactivate your own account')
        admin.is_active = bool(data['is_active'])


def _apply_super_fields(admin, data):
    if 'is_super_admin' in data:
        if admin.id == current_user.id and not data['is_super_admin']:
            raise MemberError('You cannot remove your own super admin access')
        admin.is_super_admin = bool(data['is_super_admin'])
    if 'memberships' in data:
        replace_memberships(admin, [(m.get('organization_id'), m.get('role')) for m in data['memberships']])
    if not admin.is_super_admin and not admin.memberships:
        raise MemberError('Add at least one organization, or keep super admin access')


ACCOUNT_FIELDS = ('username', 'email', 'password', 'is_active')


def update_member(admin, data, org_id=None, allow_super=False):
    """Edit an account. org_id: an organization admin editing their team."""
    if not allow_super and any(f in data and data[f] not in (None, '') for f in ACCOUNT_FIELDS) \
            and not belongs_only_to(admin, org_id):
        raise MemberError('This person also belongs to other organizations. Only a platform admin can change '
                          'their account; you can change their role or remove them from your team.', 403)
    before = _snapshot(admin)
    password_changed = bool(data.get('password'))
    _apply_identity(admin, data)
    _apply_active(admin, data)
    if org_id and data.get('role'):
        set_role(admin, org_id, data['role'])
    if allow_super:
        _apply_super_fields(admin, data)
    _finish_update(admin, before, password_changed)
    return admin


def _finish_update(admin, before, password_changed):
    # New password or lost access: end every existing login for that account.
    if password_changed or (before['is_active'] and not admin.is_active):
        two_factor.rotate_session_token(admin)
    db.session.commit()
    if admin.id == current_user.id and password_changed:
        login_user(admin, remember=True)  # keep this browser signed in with the new token
    if password_changed:
        notifications.password_changed(admin, current_user)
    notifications.access_changed(admin, _describe_changes(before, admin), current_user)


def reset_two_factor(admin):
    """Super admin action: the user enrolls again at their next sign-in."""
    two_factor.reset(admin)
    two_factor.rotate_session_token(admin)
    db.session.commit()
    notifications.two_factor_reset(admin, current_user)


def delete_member(admin):
    """Delete an account; its galleries and uploads pass to the acting admin."""
    if admin.id == current_user.id:
        raise MemberError('Cannot delete your own account')
    Gallery.query.filter_by(owner_id=admin.id).update({'owner_id': current_user.id})
    Image.query.filter_by(uploaded_by=admin.id).update({'uploaded_by': current_user.id})
    db.session.delete(admin)
    db.session.commit()
