"""Admin authentication and session context."""
from datetime import datetime
from flask import Blueprint, request, jsonify, session
from flask_login import login_user, logout_user, current_user
from app import bcrypt
from app.models import db, Admin, Organization
from app.services.tenancy import admin_org, org_summary
from app.utils.decorators import admin_required
from app.utils.helpers import to_utc_iso

bp = Blueprint('admin', __name__, url_prefix='/api/auth')


def _me_payload(admin):
    return {
        'id': admin.id,
        'username': admin.username,
        'email': admin.email,
        'role': admin.role,
        'is_super_admin': admin.is_super_admin,
        'is_org_admin': admin.is_org_admin,
        'organization': org_summary(admin.organization),
        'created_at': to_utc_iso(admin.created_at),
    }


@bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    username = (data.get('username') or '').strip()
    password = data.get('password')

    if not username or not password:
        return jsonify({'error': 'Username and password required'}), 400

    admin = Admin.query.filter((Admin.username == username) | (Admin.email == username)).first()
    if not admin or not bcrypt.check_password_hash(admin.password_hash, password):
        return jsonify({'error': 'Invalid credentials'}), 401
    if not admin.is_active:
        return jsonify({'error': 'Account is inactive'}), 403
    if not admin.is_super_admin:
        if admin.organization is None:
            return jsonify({'error': 'Account is not assigned to an organization'}), 403
        if not admin.organization.is_active:
            return jsonify({'error': 'This organization is suspended. Contact the site administrator.'}), 403

    login_user(admin, remember=True)
    # Lasts PERMANENT_SESSION_LIFETIME (renewed on each request) rather than
    # ending when the browser discards session cookies.
    session.permanent = True
    admin.last_login_at = datetime.utcnow()
    db.session.commit()

    return jsonify({'message': 'Login successful', 'admin': _me_payload(admin)}), 200


@bp.route('/logout', methods=['POST'])
@admin_required
def logout():
    logout_user()
    return jsonify({'message': 'Logout successful'}), 200


@bp.route('/me', methods=['GET'])
@admin_required
def get_current_admin():
    return jsonify(_me_payload(current_user)), 200


@bp.route('/context', methods=['GET'])
@admin_required
def get_context():
    """The organization the admin is working in, plus the ones they can switch to."""
    if current_user.is_super_admin:
        available = Organization.query.order_by(Organization.is_default.desc(), Organization.name).all()
    else:
        available = [current_user.organization]
    return jsonify({
        'current': org_summary(admin_org()),
        'available': [org_summary(o) for o in available],
    }), 200
