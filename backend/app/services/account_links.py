"""One-time setup links: invites (create an account) and resets (new password
and two-factor for an existing account).

Admins never choose or hold someone's password. They create a link, copy it
(it is shown once; only its SHA-256 hash is stored) and optionally have it
emailed. Opening it, the person chooses their password and goes straight on to
set up two-factor authentication. A reset changes nothing until it is used;
then the old password, two-factor and every session stop working.
"""
import hashlib
import secrets
from datetime import datetime, timedelta

from flask import current_app

from app import bcrypt
from app.models import db, AccountLink, Admin, Organization, OrganizationMembership
from app.services import notifications, two_factor
from app.services.email_render import admin_link
from app.services.members import MemberError, MIN_PASSWORD, add_membership
from app.utils.helpers import to_utc_iso

LIFETIME = {'invite': timedelta(days=7), 'reset': timedelta(days=2)}


def _hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def link_url(link, token):
    return admin_link(link.organization, f'/setup?token={token}')


def _open_query():
    return AccountLink.query.filter(AccountLink.used_at.is_(None), AccountLink.revoked_at.is_(None),
                                    AccountLink.expires_at > datetime.utcnow())


def _create(purpose, email, actor, **fields):
    token = secrets.token_urlsafe(32)
    link = AccountLink(token_hash=_hash(token), purpose=purpose, email=email.strip().lower(),
                       created_by_id=actor.id if actor else None,
                       expires_at=datetime.utcnow() + LIFETIME[purpose], **fields)
    db.session.add(link)
    db.session.commit()
    return link, token


def _deliver(link, token, send_email, actor):
    url = link_url(link, token)
    if send_email:
        notifications.setup_link(link, url, actor)
        link.emailed = True
        db.session.commit()
    return url


def create_invite(email, actor, org_id=None, role=None, is_super_admin=False, send_email=False):
    email = (email or '').strip().lower()
    if '@' not in email or len(email) > 120:
        raise MemberError('Enter a valid email address')
    if Admin.query.filter(db.func.lower(Admin.email) == email).first():
        raise MemberError('Someone already has an account with that email. Send them a reset link instead.', 409)
    if org_id is None and not is_super_admin:
        raise MemberError('Choose an organization or make them a super admin')
    role = role if role in OrganizationMembership.ROLES else 'editor'
    link, token = _create('invite', email, actor, organization_id=org_id, role=role if org_id else None,
                          is_super_admin=bool(is_super_admin))
    return link, _deliver(link, token, send_email, actor)


def create_reset(user, actor, send_email=False):
    """A new reset link for the account; earlier unused ones stop working."""
    if not user.is_active:
        raise MemberError('That account is inactive. Activate it first.')
    for old in _open_query().filter(AccountLink.purpose == 'reset', AccountLink.user_id == user.id):
        old.revoked_at = datetime.utcnow()
    link, token = _create('reset', user.email, actor, user_id=user.id, organization_id=user.organization_id)
    return link, _deliver(link, token, send_email, actor)


def find(token):
    """The open link for this token, or None (unknown, used, revoked or expired all look the same)."""
    if not token or len(token) > 200:
        return None
    return _open_query().filter(AccountLink.token_hash == _hash(token)).first()


def revoke(link):
    link.revoked_at = datetime.utcnow()
    db.session.commit()


def suggested_username(link):
    if link.purpose == 'reset':
        return link.user.username
    base = ''.join(c for c in link.email.split('@')[0] if c.isalnum() or c in '._-')[:60] or 'user'
    candidate, n = base, 2
    while Admin.query.filter_by(username=candidate).first():
        candidate, n = f'{base}{n}', n + 1
    return candidate


def _check_password(password):
    if len(password or '') < MIN_PASSWORD:
        raise MemberError(f'Password must be at least {MIN_PASSWORD} characters')
    if len(password) > 200:
        raise MemberError('Password is too long')


def _create_account(link, username, password_hash):
    username = (username or '').strip()
    if not username or len(username) > 80:
        raise MemberError('Choose a username')
    if Admin.query.filter_by(username=username).first():
        raise MemberError('That username is taken', 409)
    if Admin.query.filter(db.func.lower(Admin.email) == link.email).first():
        raise MemberError('An account with this email already exists. Ask for a reset link.', 409)
    admin = Admin(username=username, email=link.email, password_hash=password_hash, role=link.role or 'admin',
                  organization_id=link.organization_id, is_super_admin=link.is_super_admin)
    db.session.add(admin)
    if link.organization_id:
        add_membership(admin, link.organization_id, link.role)
    return admin


def redeem(link, password, username=None):
    """Set the password (creating the account for an invite). Returns the Admin."""
    _check_password(password)
    password_hash = bcrypt.generate_password_hash(password).decode('utf-8')
    if link.purpose == 'invite':
        admin = _create_account(link, username, password_hash)
    else:
        admin = link.user
        if admin is None or not admin.is_active:
            raise MemberError('This account is no longer active')
        admin.password_hash = password_hash
        two_factor.reset(admin)
    admin.password_changed_at = datetime.utcnow()
    two_factor.rotate_session_token(admin)
    link.used_at = datetime.utcnow()
    db.session.commit()
    current_app.logger.info('Setup link %s (%s) used by %s', link.id, link.purpose, admin.username)
    return admin


def visible_links(org_id=None):
    """Open links, newest first; for an organization: its invites and its members' resets."""
    query = _open_query()
    if org_id is not None:
        member_ids = db.session.query(OrganizationMembership.admin_id).filter_by(organization_id=org_id)
        query = query.filter((AccountLink.organization_id == org_id) | (AccountLink.user_id.in_(member_ids)))
    return query.order_by(AccountLink.created_at.desc()).all()


def serialize(link):
    creator = db.session.get(Admin, link.created_by_id) if link.created_by_id else None
    org = link.organization or (db.session.get(Organization, link.organization_id) if link.organization_id else None)
    return {
        'id': link.id, 'purpose': link.purpose, 'email': link.email, 'role': link.role,
        'is_super_admin': link.is_super_admin, 'organization_id': link.organization_id,
        'organization_name': org.name if org else None, 'user_id': link.user_id,
        'username': link.user.username if link.user else None, 'created_by': creator.username if creator else None,
        'created_at': to_utc_iso(link.created_at), 'expires_at': to_utc_iso(link.expires_at), 'emailed': link.emailed,
    }
