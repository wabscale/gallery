"""Delivering a rendered message: Gmail API first, SMTP as a fallback.

The Gmail account is connected by a super admin through Google OAuth
(scope gmail.send only). Access tokens are refreshed from the stored,
encrypted refresh token as needed.
"""
import base64
import json
import smtplib
import ssl
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta
from email.message import EmailMessage
from email.utils import formataddr, make_msgid

from flask import current_app

from app.models import db, MailAccount
from app.services.secret_box import encrypt, decrypt

GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
GOOGLE_REVOKE_URL = 'https://oauth2.googleapis.com/revoke'
GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo'
GMAIL_SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'
DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly'
GOOGLE_SCOPES = f'openid email profile https://www.googleapis.com/auth/gmail.send {DRIVE_SCOPE}'


class MailNotConfigured(RuntimeError):
    pass


class MailAccountRevoked(RuntimeError):
    pass


# -- Google OAuth ------------------------------------------------------------

def google_configured():
    return bool(current_app.config['GOOGLE_CLIENT_ID'] and current_app.config['GOOGLE_CLIENT_SECRET'])


def google_redirect_uri():
    return f"{current_app.config['PUBLIC_BASE_URL'].rstrip('/')}/api/platform/email/google/callback"


def google_authorize_url(state, login_hint=None):
    params = {
        'client_id': current_app.config['GOOGLE_CLIENT_ID'], 'redirect_uri': google_redirect_uri(),
        'response_type': 'code', 'scope': GOOGLE_SCOPES, 'access_type': 'offline',
        'prompt': 'consent', 'include_granted_scopes': 'true', 'state': state,
    }
    if login_hint:
        params['login_hint'] = login_hint
    return f'{GOOGLE_AUTH_URL}?{urllib.parse.urlencode(params)}'


def _http_json(url, data=None, headers=None, method=None):
    body = urllib.parse.urlencode(data).encode() if isinstance(data, dict) else data
    request = urllib.request.Request(url, data=body, headers=headers or {}, method=method)
    with urllib.request.urlopen(request, timeout=20) as response:
        raw = response.read()
    return json.loads(raw) if raw else {}


def _google_error(error):
    """Readable message from a Google HTTPError body."""
    try:
        payload = json.loads(error.read() or b'{}')
    except ValueError:
        payload = {}
    detail = payload.get('error_description') or payload.get('error')
    if isinstance(detail, dict):
        detail = detail.get('message')
    return payload.get('error') if isinstance(payload.get('error'), str) else None, detail or str(error)


def exchange_code(code):
    """Trade an OAuth code for tokens and the account's identity."""
    tokens = _http_json(GOOGLE_TOKEN_URL, {
        'code': code, 'client_id': current_app.config['GOOGLE_CLIENT_ID'],
        'client_secret': current_app.config['GOOGLE_CLIENT_SECRET'],
        'redirect_uri': google_redirect_uri(), 'grant_type': 'authorization_code',
    })
    if 'refresh_token' not in tokens:
        raise RuntimeError('Google did not return a refresh token. Remove the app from your Google account '
                           'permissions and connect again.')
    profile = _http_json(GOOGLE_USERINFO_URL, headers={'Authorization': f"Bearer {tokens['access_token']}"})
    return tokens, profile


def save_google_account(tokens, profile, admin_id):
    MailAccount.query.delete()
    account = MailAccount(
        provider='gmail', email=profile['email'], display_name=profile.get('name'),
        refresh_token_encrypted=encrypt(tokens['refresh_token']),
        access_token_encrypted=encrypt(tokens['access_token']),
        access_token_expires_at=datetime.utcnow() + timedelta(seconds=int(tokens.get('expires_in', 3600)) - 60),
        connected_by_id=admin_id,
        scopes=tokens.get('scope'),
    )
    db.session.add(account)
    db.session.commit()
    return account


def revoke_google_account(account):
    try:
        _http_json(GOOGLE_REVOKE_URL, {'token': decrypt(account.refresh_token_encrypted)})
    except urllib.error.HTTPError as error:
        # Already revoked or expired on Google's side; the local record goes either way.
        current_app.logger.warning('Google token revoke failed: %s', _google_error(error)[1])
    db.session.delete(account)
    db.session.commit()


def _access_token(account, force_refresh=False):
    fresh = account.access_token_expires_at and account.access_token_expires_at > datetime.utcnow()
    if fresh and not force_refresh:
        return decrypt(account.access_token_encrypted)
    try:
        tokens = _http_json(GOOGLE_TOKEN_URL, {
            'client_id': current_app.config['GOOGLE_CLIENT_ID'],
            'client_secret': current_app.config['GOOGLE_CLIENT_SECRET'],
            'refresh_token': decrypt(account.refresh_token_encrypted), 'grant_type': 'refresh_token',
        })
    except urllib.error.HTTPError as error:
        code, detail = _google_error(error)
        if code == 'invalid_grant':
            raise MailAccountRevoked('Google access was revoked or expired. Reconnect the email account.') from error
        raise RuntimeError(f'Google token refresh failed: {detail}') from error
    account.access_token_encrypted = encrypt(tokens['access_token'])
    account.access_token_expires_at = datetime.utcnow() + timedelta(seconds=int(tokens.get('expires_in', 3600)) - 60)
    db.session.commit()
    return tokens['access_token']


def drive_enabled(account=None):
    """Whether the connected Google account granted Drive read access."""
    account = account or MailAccount.query.first()
    return bool(account and google_configured() and DRIVE_SCOPE in (account.scopes or '').split())


def google_access_token(force_refresh=False):
    """Access token of the connected Google account (refreshed when expired)."""
    account = MailAccount.query.first()
    if account is None:
        raise MailNotConfigured('No Google account is connected. A super admin connects one under Platform > System.')
    return _access_token(account, force_refresh)


def _gmail_send(account, message):
    raw = base64.urlsafe_b64encode(message.as_bytes()).decode()
    body = json.dumps({'raw': raw}).encode()
    for attempt in range(2):
        token = _access_token(account, force_refresh=attempt > 0)
        headers = {'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'}
        try:
            return _http_json(GMAIL_SEND_URL, body, headers=headers, method='POST')
        except urllib.error.HTTPError as error:
            if error.code == 401 and attempt == 0:
                continue
            raise RuntimeError(f'Gmail API error {error.code}: {_google_error(error)[1]}') from error
    return None


# -- message building and delivery ------------------------------------------

def smtp_configured():
    return bool(current_app.config['SMTP_HOST'] and current_app.config['MAIL_FROM'])


def active_transport():
    """'gmail', 'smtp' or None."""
    if MailAccount.query.first() and google_configured():
        return 'gmail'
    return 'smtp' if smtp_configured() else None


def build_message(msg, from_address):
    message = EmailMessage()
    message['Subject'] = msg['subject']
    message['From'] = formataddr((msg.get('from_name') or current_app.config['MAIL_FROM_NAME'], from_address))
    message['To'] = msg['to']
    message['Message-ID'] = make_msgid(domain=from_address.split('@')[-1])
    if msg.get('reply_to'):
        message['Reply-To'] = msg['reply_to']
    message.set_content(msg['text'])
    message.add_alternative(msg['html'], subtype='html')
    return message


def _smtp_send(message):
    cfg = current_app.config
    if cfg['SMTP_SECURITY'] == 'ssl':
        server = smtplib.SMTP_SSL(cfg['SMTP_HOST'], cfg['SMTP_PORT'], timeout=cfg['SMTP_TIMEOUT'],
                                  context=ssl.create_default_context())
    else:
        server = smtplib.SMTP(cfg['SMTP_HOST'], cfg['SMTP_PORT'], timeout=cfg['SMTP_TIMEOUT'])
    with server:
        if cfg['SMTP_SECURITY'] == 'starttls':
            server.starttls(context=ssl.create_default_context())
        if cfg['SMTP_USERNAME']:
            server.login(cfg['SMTP_USERNAME'], cfg['SMTP_PASSWORD'])
        server.send_message(message)


def _record_gmail_result(account, error=None):
    if error:
        account.last_error, account.last_error_at = str(error)[:2000], datetime.utcnow()
    else:
        account.last_used_at, account.last_error = datetime.utcnow(), None
        account.sent_count += 1
    db.session.commit()


def deliver(msg):
    """Send a rendered message dict; raises on failure so the job can retry."""
    transport = active_transport()
    if transport is None:
        raise MailNotConfigured('No email account is connected. Connect one under Platform > System.')
    if transport == 'smtp':
        _smtp_send(build_message(msg, current_app.config['MAIL_FROM']))
        return 'smtp'
    account = MailAccount.query.first()
    try:
        _gmail_send(account, build_message(msg, account.email))
    except Exception as error:
        _record_gmail_result(account, error)
        raise
    _record_gmail_result(account)
    return 'gmail'
