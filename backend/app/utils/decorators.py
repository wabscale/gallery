from functools import wraps
from flask import request, jsonify, g
from flask_login import current_user
from app.services.audit_logger import log_action
from app.services.tenancy import admin_org


def _auth_error():
    """Error response when the current user may not use the admin API at all."""
    if not current_user.is_authenticated:
        return jsonify({'error': 'Authentication required'}), 401
    if not current_user.is_active:
        return jsonify({'error': 'Account is inactive'}), 403
    if not current_user.is_super_admin:
        if not current_user.memberships:
            return jsonify({'error': 'Account is not a member of any organization'}), 403
        if not admin_org().is_active:
            return jsonify({'error': 'Organization is suspended', 'org_inactive': True}), 403
    return None


def admin_required(f):
    """Any active admin user (editor or above) of an active organization."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        error = _auth_error()
        if error:
            return error
        return f(*args, **kwargs)
    return decorated_function


def org_admin_required(f):
    """Organization administrators (and super admins): settings, team, branding."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        error = _auth_error()
        if error:
            return error
        if not current_user.is_admin_of(admin_org().id):
            return jsonify({'error': 'Organization admin access required'}), 403
        return f(*args, **kwargs)
    return decorated_function


def super_admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        error = _auth_error()
        if error:
            return error
        if not current_user.is_super_admin:
            return jsonify({'error': 'Super admin access required'}), 403
        return f(*args, **kwargs)
    return decorated_function


def audit_log(action, resource_type):
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            result = f(*args, **kwargs)

            if current_user.is_authenticated:
                resource_id = (kwargs.get('id') or kwargs.get('gallery_id') or kwargs.get('image_id')
                               or kwargs.get('org_id') or kwargs.get('user_id'))
                details = {'endpoint': request.endpoint, 'method': request.method}
                org = g.get('admin_org')

                log_action(
                    admin_id=current_user.id,
                    action=action,
                    resource_type=resource_type,
                    resource_id=resource_id,
                    details=details,
                    ip_address=request.remote_addr,
                    organization_id=kwargs.get('org_id') or (org.id if org else current_user.organization_id),
                )

            return result
        return decorated_function
    return decorator
