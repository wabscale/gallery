import os
import shutil
import tempfile

import pytest

_DATA = tempfile.mkdtemp(prefix='gallery-test-')
os.environ['GALLERY_TEST_DATA'] = _DATA

from app import create_app, bcrypt  # noqa: E402
from app.models import db, Admin, Organization, OrganizationDomain, Gallery  # noqa: E402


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


def make_admin(username, org=None, super_admin=False, role='admin', password='password123'):
    admin = Admin(username=username, email=f'{username}@example.com',
                  password_hash=bcrypt.generate_password_hash(password).decode('utf-8'),
                  organization_id=org.id if org else None, is_super_admin=super_admin, role=role)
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


def login(client, username, password='password123'):
    response = client.post('/api/auth/login', json={'username': username, 'password': password})
    assert response.status_code == 200, response.json
    return response
