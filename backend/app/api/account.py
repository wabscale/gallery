"""The signed-in admin's own account: password, two-factor, notifications."""
from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_login import current_user, login_user
from app import bcrypt
from app.models import db
from app.services import notifications, two_factor
from app.services.members import MIN_PASSWORD
from app.utils.decorators import admin_required
from app.utils.helpers import to_utc_iso

bp = Blueprint('account', __name__, url_prefix='/api/account')


def _preferences(admin):
    prefs = notifications.resolved_prefs(admin)
    keys = [k for k in notifications.PREFERENCES if k != 'job_failures' or admin.is_super_admin]
    return [{'key': k, 'label': notifications.PREFERENCES[k][0], 'description': notifications.PREFERENCES[k][1],
             'enabled': prefs[k]} for k in keys]


@bp.route('', methods=['GET'])
@admin_required
def get_account():
    admin = current_user
    return jsonify({
        'username': admin.username,
        'email': admin.email,
        'is_super_admin': admin.is_super_admin,
        'organizations': [{'id': m.organization_id, 'name': m.organization.name, 'role': m.role}
                          for m in admin.memberships],
        'two_factor': {
            'enabled': admin.totp_enabled,
            'enabled_at': to_utc_iso(admin.totp_enabled_at),
            'recovery_codes_left': len(admin.recovery_codes or []),
        },
        'password_changed_at': to_utc_iso(admin.password_changed_at),
        'last_login_at': to_utc_iso(admin.last_login_at),
        'notifications': _preferences(admin),
    }), 200


@bp.route('/password', methods=['PUT'])
@admin_required
def change_password():
    data = request.get_json() or {}
    if not bcrypt.check_password_hash(current_user.password_hash, data.get('current_password') or ''):
        return jsonify({'error': 'Your current password is incorrect'}), 400
    new_password = data.get('new_password') or ''
    if len(new_password) < MIN_PASSWORD:
        return jsonify({'error': f'Use at least {MIN_PASSWORD} characters'}), 400
    admin = current_user._get_current_object()
    admin.password_hash = bcrypt.generate_password_hash(new_password).decode('utf-8')
    admin.password_changed_at = datetime.utcnow()
    two_factor.rotate_session_token(admin)  # signs out every other device
    db.session.commit()
    login_user(admin, remember=True)
    notifications.password_changed(admin)
    return jsonify({'message': 'Password changed. Other devices were signed out.'}), 200


@bp.route('/recovery-codes', methods=['POST'])
@admin_required
def regenerate_recovery_codes():
    admin = current_user._get_current_object()
    if not admin.totp_enabled:
        return jsonify({'error': 'Two-factor authentication is not set up'}), 400
    if not two_factor.verify_totp(admin, (request.get_json() or {}).get('code')):
        db.session.rollback()
        return jsonify({'error': 'That code is not right'}), 400
    codes = two_factor.generate_recovery_codes(admin)
    db.session.commit()
    return jsonify({'recovery_codes': codes}), 200


@bp.route('/notifications', methods=['PUT'])
@admin_required
def update_notifications():
    data = request.get_json() or {}
    admin = current_user._get_current_object()
    prefs = dict(admin.notification_prefs or {})
    for key in notifications.PREFERENCES:
        if isinstance(data.get(key), bool):
            prefs[key] = data[key]
    admin.notification_prefs = prefs
    db.session.commit()
    return jsonify({'notifications': _preferences(admin)}), 200
