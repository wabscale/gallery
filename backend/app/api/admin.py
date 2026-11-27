"""Admin authentication: password, then two-factor (enrolling if needed)."""
import secrets
from datetime import datetime
from flask import Blueprint, request, jsonify, session, current_app
from flask_login import login_user, logout_user, current_user
from app import bcrypt
from app.models import db, Admin
from app.services import notifications, two_factor
from app.services.tasks import kv_get, kv_set, kv_pop
from app.services.tenancy import admin_org, org_summary, available_orgs
from app.utils.decorators import admin_required
from app.utils.helpers import to_utc_iso

bp = Blueprint('admin', __name__, url_prefix='/api/auth')


def me_payload(admin):
    org = admin_org() if (admin.is_super_admin or admin.memberships) else None
    role = admin.role_in(org.id) if org else None
    return {
        'id': admin.id,
        'username': admin.username,
        'email': admin.email,
        # Role and admin rights in the organization currently selected in
        # the admin panel (X-Org-Context); they differ per organization.
        'role': role,
        'is_super_admin': admin.is_super_admin,
        'is_org_admin': role == 'admin',
        'two_factor_enabled': admin.totp_enabled,
        'organization': org_summary(org),
        'organizations': [{**org_summary(m.organization), 'role': m.role} for m in admin.memberships],
        'created_at': to_utc_iso(admin.created_at),
    }


def _account_error(admin):
    if not admin.is_active:
        return 'Account is inactive'
    if not admin.is_super_admin:
        orgs = [m.organization for m in admin.memberships]
        if not orgs:
            return 'Account is not a member of any organization'
        if not any(o.is_active for o in orgs):
            return 'Your organization is suspended. Contact the site administrator.'
    return None


# -- pending sign-in (between password and second factor) ------------------

def _start_pending(admin):
    token = secrets.token_urlsafe(24)
    state = {'uid': admin.id, 'attempts': 0}
    if not admin.totp_enabled:
        state['secret'] = two_factor.new_secret()
    kv_set(f'pending-auth:{token}', state, current_app.config['TWO_FACTOR_PENDING_SECONDS'])
    session['pending_auth'] = token
    return state


def _pending():
    token = session.get('pending_auth')
    state = kv_get(f'pending-auth:{token}') if token else None
    admin = db.session.get(Admin, state['uid']) if state else None
    if admin is None or _account_error(admin):
        return None, None, None
    return token, state, admin


def _clear_pending(token):
    kv_pop(f'pending-auth:{token}')
    session.pop('pending_auth', None)


def _pending_error():
    return jsonify({'error': 'Your sign-in expired. Enter your password again.', 'restart': True}), 401


def _complete_login(admin, token):
    _clear_pending(token)
    if not admin.session_token:
        two_factor.rotate_session_token(admin)
    login_user(admin, remember=True)
    # Lasts PERMANENT_SESSION_LIFETIME (renewed on each request) rather than
    # ending when the browser discards session cookies.
    session.permanent = True
    admin.last_login_at = datetime.utcnow()
    db.session.commit()


def _failed_attempt(token, state, admin):
    state['attempts'] += 1
    if state['attempts'] >= current_app.config['TWO_FACTOR_MAX_ATTEMPTS']:
        _clear_pending(token)
        notifications.two_factor_lockout(admin)
        return jsonify({'error': 'Too many incorrect codes. Sign in again.', 'restart': True}), 429
    kv_set(f'pending-auth:{token}', state, current_app.config['TWO_FACTOR_PENDING_SECONDS'])
    left = current_app.config['TWO_FACTOR_MAX_ATTEMPTS'] - state['attempts']
    return jsonify({'error': f'That code is not right. {left} {"try" if left == 1 else "tries"} left.'}), 401


# -- routes ------------------------------------------------------------------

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
    error = _account_error(admin)
    if error:
        return jsonify({'error': error}), 403

    logout_user()
    _start_pending(admin)
    step = 'two_factor' if admin.totp_enabled else 'two_factor_setup'
    return jsonify({'status': step, 'username': admin.username}), 200


@bp.route('/2fa/pending', methods=['GET'])
def pending_status():
    """Lets the login page resume an interrupted two-factor step after a reload."""
    token, state, admin = _pending()
    if not admin:
        return jsonify({'status': None}), 200
    return jsonify({'status': 'two_factor_setup' if 'secret' in state else 'two_factor',
                    'username': admin.username}), 200


@bp.route('/2fa/setup', methods=['GET'])
def setup_details():
    token, state, admin = _pending()
    if not admin or 'secret' not in state:
        return _pending_error()
    uri = two_factor.provisioning_uri(state['secret'], admin)
    return jsonify({'secret': state['secret'], 'otpauth_uri': uri, 'qr_svg': two_factor.qr_svg(uri),
                    'account': admin.email or admin.username, 'issuer': two_factor.issuer_for(admin)}), 200


@bp.route('/2fa/setup', methods=['POST'])
def confirm_setup():
    token, state, admin = _pending()
    if not admin or 'secret' not in state:
        return _pending_error()
    counter = two_factor.matching_counter(state['secret'], (request.get_json() or {}).get('code'))
    if counter is None:
        return _failed_attempt(token, state, admin)
    codes = two_factor.enable(admin, state['secret'], counter)
    _complete_login(admin, token)
    notifications.two_factor_enabled(admin)
    return jsonify({'status': 'ok', 'admin': me_payload(admin), 'recovery_codes': codes}), 200


@bp.route('/2fa/verify', methods=['POST'])
def verify_second_factor():
    token, state, admin = _pending()
    if not admin or 'secret' in state:
        return _pending_error()
    data = request.get_json() or {}
    if data.get('recovery_code'):
        if not two_factor.use_recovery_code(admin, data['recovery_code']):
            return _failed_attempt(token, state, admin)
        _complete_login(admin, token)
        notifications.recovery_code_used(admin, len(admin.recovery_codes or []))
        return jsonify({'status': 'ok', 'admin': me_payload(admin)}), 200
    if not two_factor.verify_totp(admin, data.get('code')):
        return _failed_attempt(token, state, admin)
    _complete_login(admin, token)
    return jsonify({'status': 'ok', 'admin': me_payload(admin)}), 200


@bp.route('/logout', methods=['POST'])
@admin_required
def logout():
    logout_user()
    return jsonify({'message': 'Logout successful'}), 200


@bp.route('/me', methods=['GET'])
@admin_required
def get_current_admin():
    return jsonify(me_payload(current_user)), 200


@bp.route('/context', methods=['GET'])
@admin_required
def get_context():
    """The organization the admin is working in, plus the ones they can switch to."""
    current = admin_org()
    return jsonify({
        'current': {**org_summary(current), 'role': current_user.role_in(current.id)},
        'available': [{**org_summary(o), 'role': current_user.role_in(o.id)} for o in available_orgs(current_user)],
    }), 200
