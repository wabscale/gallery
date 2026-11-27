"""TOTP two-factor authentication (RFC 6238) with single-use recovery codes."""
import hashlib
import hmac
import io
import secrets
import time
from datetime import datetime

import pyotp
import segno
from flask import current_app

RECOVERY_CODE_COUNT = 10
STEP = 30


def new_secret():
    return pyotp.random_base32()


def issuer_for(admin):
    configured = current_app.config.get('TOTP_ISSUER')
    if configured:
        return configured
    return admin.organization.name if admin.organization else current_app.config['MAIL_FROM_NAME']


def provisioning_uri(secret, admin):
    return pyotp.TOTP(secret).provisioning_uri(name=admin.email or admin.username, issuer_name=issuer_for(admin))


def qr_svg(uri):
    buffer = io.BytesIO()
    segno.make(uri, error='m').save(buffer, kind='svg', scale=6, border=2, dark='#111111', light='#ffffff',
                                    xmldecl=False, svgns=True)
    return buffer.getvalue().decode()


def _normalize(code):
    return ''.join(ch for ch in (code or '') if ch.isalnum()).lower()


def matching_counter(secret, code, last_counter=None, now=None):
    """Time step the code belongs to (allowing one step of clock drift), or None.

    Steps at or before last_counter are rejected so a code can't be replayed.
    """
    code = _normalize(code)
    if len(code) != 6 or not code.isdigit():
        return None
    totp = pyotp.TOTP(secret)
    current = int((now or time.time()) // STEP)
    for counter in (current - 1, current, current + 1):
        if last_counter is not None and counter <= last_counter:
            continue
        if hmac.compare_digest(totp.at(counter * STEP), code):
            return counter
    return None


def verify_totp(admin, code):
    """Check a code against an enrolled account and record it as used."""
    counter = matching_counter(admin.totp_secret, code, admin.totp_last_counter)
    if counter is None:
        return False
    admin.totp_last_counter = counter
    return True


def _hash_code(code):
    return hashlib.sha256(_normalize(code).encode()).hexdigest()


def generate_recovery_codes(admin):
    """Fresh codes (shown once); only hashes are stored."""
    codes = [f'{secrets.token_hex(4)[:4]}-{secrets.token_hex(4)[:4]}' for _ in range(RECOVERY_CODE_COUNT)]
    admin.recovery_codes = [_hash_code(c) for c in codes]
    return codes


def use_recovery_code(admin, code):
    hashed = _hash_code(code)
    stored = list(admin.recovery_codes or [])
    match = next((h for h in stored if hmac.compare_digest(h, hashed)), None)
    if match is None:
        return False
    stored.remove(match)
    admin.recovery_codes = stored
    return True


def enable(admin, secret, counter):
    admin.totp_secret = secret
    admin.totp_enabled = True
    admin.totp_enabled_at = datetime.utcnow()
    admin.totp_last_counter = counter
    return generate_recovery_codes(admin)


def reset(admin):
    admin.totp_secret = None
    admin.totp_enabled = False
    admin.totp_enabled_at = None
    admin.totp_last_counter = None
    admin.recovery_codes = None


def rotate_session_token(admin):
    """Invalidate every existing login (session and remember cookies)."""
    admin.session_token = secrets.token_hex(16)
