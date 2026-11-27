"""Create, update and remove admin accounts.

Used by organization admins (for their own team) and by super admins (for
any organization). Errors are raised as MemberError(message, status) so the
blueprints can translate them into JSON responses.
"""
from flask_login import current_user

from app import bcrypt
from app.models import db, Admin, Gallery, Image
from app.utils.helpers import to_utc_iso

MIN_PASSWORD = 8


class MemberError(ValueError):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def serialize_member(admin):
    org = admin.organization
    return {
        'id': admin.id,
        'username': admin.username,
        'email': admin.email,
        'role': admin.role,
        'is_active': admin.is_active,
        'is_super_admin': admin.is_super_admin,
        'organization_id': admin.organization_id,
        'organization_name': org.name if org else None,
        'last_login_at': to_utc_iso(admin.last_login_at),
        'created_at': to_utc_iso(admin.created_at),
        'gallery_count': admin.galleries.count(),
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


def create_member(org_id, data, allow_super=False):
    username = (data.get('username') or '').strip()
    email = (data.get('email') or '').strip()
    password = data.get('password') or ''
    if not username or not email or not password:
        raise MemberError('Username, email, and password are required')
    _check_password(password)
    _check_unique('username', username)
    _check_unique('email', email)

    admin = Admin(
        username=username,
        email=email,
        password_hash=bcrypt.generate_password_hash(password).decode('utf-8'),
        is_active=data.get('is_active', True),
        organization_id=org_id,
        role=data.get('role') if data.get('role') in Admin.ROLES else 'admin',
        is_super_admin=bool(data.get('is_super_admin')) if allow_super else False,
    )
    db.session.add(admin)
    db.session.commit()
    return admin


def update_member(admin, data, allow_super=False):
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
    if 'role' in data and data['role'] in Admin.ROLES:
        if admin.id == current_user.id and data['role'] != 'admin' and not admin.is_super_admin:
            raise MemberError('You cannot remove your own admin role')
        admin.role = data['role']
    if 'is_active' in data:
        if admin.id == current_user.id and not data['is_active']:
            raise MemberError('Cannot deactivate your own account')
        admin.is_active = bool(data['is_active'])
    if allow_super:
        _apply_super_fields(admin, data)
    db.session.commit()
    return admin


def _apply_super_fields(admin, data):
    if 'is_super_admin' in data:
        if admin.id == current_user.id and not data['is_super_admin']:
            raise MemberError('You cannot remove your own super admin access')
        admin.is_super_admin = bool(data['is_super_admin'])
    if 'organization_id' in data:
        admin.organization_id = data['organization_id'] or None


def delete_member(admin):
    """Delete an account; its galleries and uploads pass to the acting admin."""
    if admin.id == current_user.id:
        raise MemberError('Cannot delete your own account')
    Gallery.query.filter_by(owner_id=admin.id).update({'owner_id': current_user.id})
    Image.query.filter_by(uploaded_by=admin.id).update({'uploaded_by': current_user.id})
    db.session.delete(admin)
    db.session.commit()
