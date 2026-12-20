import os
import shutil
import tempfile
import time

import pyotp

import pytest

_DATA = tempfile.mkdtemp(prefix='gallery-test-')
os.environ['GALLERY_TEST_DATA'] = _DATA

from app import create_app, bcrypt  # noqa: E402
from app.models import db, Admin, Organization, OrganizationDomain, OrganizationMembership, Gallery  # noqa: E402


@pytest.fixture
def app():
    app = create_app('test')
    yield app
    with app.app_context():
        db.session.remove()
        db.drop_all()
    shutil.rmtree(_DATA, ignore_errors=True)
    os.makedirs(_DATA, exist_ok=True)


@pytest.fixture
def client(app):
    return app.test_client()


def all_notifications():
    """Opted in to every notification email (accounts are opted out by default)."""
    from app.services.notifications import EMAIL_ENABLED, PREFERENCES
    return {EMAIL_ENABLED: True, **{key: True for key in PREFERENCES}}


def make_admin(username, org=None, super_admin=False, role='admin', password='password123', two_factor=True,
               notifications=True):
    admin = Admin(username=username, email=f'{username}@example.com',
                  notification_prefs=all_notifications() if notifications else None,
                  password_hash=bcrypt.generate_password_hash(password).decode('utf-8'),
                  organization_id=org.id if org else None, is_super_admin=super_admin, role=role,
                  totp_secret=pyotp.random_base32() if two_factor else None, totp_enabled=two_factor)
    if org:
        admin.memberships.append(OrganizationMembership(organization_id=org.id, role=role))
    db.session.add(admin)
    db.session.commit()
    return admin


def make_org(slug, domain=None, **kwargs):
    org = Organization(name=slug.title(), slug=slug, **kwargs)
    if domain:
        org.domains.append(OrganizationDomain(domain=domain, is_primary=True))
    db.session.add(org)
    db.session.commit()
    return org


def make_gallery(org, owner, name, **kwargs):
    from app.utils.helpers import slugify
    gallery = Gallery(name=name, slug=slugify(name), organization_id=org.id, owner_id=owner.id, **kwargs)
    db.session.add(gallery)
    db.session.commit()
    return gallery


def totp_code(username):
    """A valid, not-yet-used code for an enrolled admin (codes can't be replayed)."""
    admin = Admin.query.filter_by(username=username).one()
    counter = max(int(time.time() // 30), (admin.totp_last_counter or 0) + 1)
    return pyotp.TOTP(admin.totp_secret).at(counter * 30)


def login(client, username, password='password123', headers=None):
    response = client.post('/api/auth/login', json={'username': username, 'password': password}, headers=headers)
    assert response.status_code == 200, response.json
    assert response.json['status'] == 'two_factor', response.json
    with client.application.app_context():
        code = totp_code(username)
    response = client.post('/api/auth/2fa/verify', json={'code': code}, headers=headers)
    assert response.status_code == 200, response.json
    return response
