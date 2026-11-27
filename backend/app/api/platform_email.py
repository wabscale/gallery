"""Super admin: connect the Google account used to send platform email."""
import secrets
import urllib.error
from flask import Blueprint, request, jsonify, redirect, current_app
from flask_login import current_user
from app.models import db, Admin, MailAccount
from app.services import mail_transport as mt
from app.services.email_render import render_email
from app.services.tasks import kv_set, kv_pop
from app.utils.decorators import super_admin_required, audit_log
from app.utils.helpers import to_utc_iso

bp = Blueprint('platform_email', __name__, url_prefix='/api/platform/email')

STATE_TTL = 600
SYSTEM_PAGE = '/admin/platform/system'


def _account_payload(account):
    if account is None:
        return None
    connected_by = db.session.get(Admin, account.connected_by_id) if account.connected_by_id else None
    return {
        'email': account.email, 'display_name': account.display_name,
        'connected_at': to_utc_iso(account.connected_at),
        'connected_by': connected_by.username if connected_by else None,
        'last_used_at': to_utc_iso(account.last_used_at), 'sent_count': account.sent_count,
        'last_error': account.last_error, 'last_error_at': to_utc_iso(account.last_error_at),
    }


@bp.route('', methods=['GET'])
@super_admin_required
def email_status():
    return jsonify({
        'transport': mt.active_transport(),
        'google_configured': mt.google_configured(),
        'redirect_uri': mt.google_redirect_uri(),
        'account': _account_payload(MailAccount.query.first()),
        'drive_enabled': mt.drive_enabled(),
        'smtp_configured': mt.smtp_configured(),
        'smtp_host': current_app.config['SMTP_HOST'] or None,
    }), 200


@bp.route('/google/start', methods=['POST'])
@super_admin_required
def google_start():
    if not mt.google_configured():
        return jsonify({'error': 'Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server first'}), 400
    state = secrets.token_urlsafe(24)
    # Kept server-side: the callback may land on a different host than the one
    # the admin started from, where their session cookie isn't present.
    kv_set(f'google-oauth:{state}', {'admin_id': current_user.id}, STATE_TTL)
    return jsonify({'url': mt.google_authorize_url(state, (request.get_json(silent=True) or {}).get('login_hint'))}), 200


def _back(**params):
    query = '&'.join(f'{k}={v}' for k, v in params.items())
    return redirect(f"{current_app.config['PUBLIC_BASE_URL'].rstrip('/')}{SYSTEM_PAGE}?{query}")


@bp.route('/google/callback', methods=['GET'])
def google_callback():
    """Google redirects the browser here after consent."""
    pending = kv_pop(f"google-oauth:{request.args.get('state', '')}")
    if pending is None:
        return _back(email_error='expired')
    if request.args.get('error'):
        return _back(email_error='denied')
    try:
        tokens, profile = mt.exchange_code(request.args.get('code', ''))
    except (urllib.error.URLError, RuntimeError, KeyError) as error:
        current_app.logger.exception('Google account connection failed')
        return _back(email_error='exchange', detail=str(error)[:120].replace(' ', '+'))
    mt.save_google_account(tokens, profile, pending['admin_id'])
    return _back(email_connected='1')


@bp.route('/google', methods=['DELETE'])
@super_admin_required
@audit_log('disconnect_email', 'platform')
def google_disconnect():
    account = MailAccount.query.first()
    if account:
        mt.revoke_google_account(account)
    return jsonify({'message': 'Email account disconnected'}), 200


@bp.route('/test', methods=['POST'])
@super_admin_required
def send_test():
    """Send synchronously so the admin sees the real result immediately."""
    to = ((request.get_json(silent=True) or {}).get('to') or current_user.email or '').strip()
    if '@' not in to:
        return jsonify({'error': 'Enter a valid email address'}), 400
    org = current_user.organization
    msg = {**render_email({
        'subject': 'Test email from your gallery platform', 'eyebrow': 'Test',
        'heading': 'Email delivery is working',
        'paragraphs': ['This message confirms that notifications can be delivered.',
                       f'It is styled with the {org.name} theme.' if org else 'It uses the platform style.'],
        'details': [('Sent by', current_user.username)],
    }, org), 'to': to}
    try:
        transport = mt.deliver(msg)
    except Exception as error:
        current_app.logger.exception('Test email failed')
        return jsonify({'error': str(error)}), 502
    return jsonify({'message': f'Sent to {to} via {"Gmail" if transport == "gmail" else "SMTP"}'}), 200
