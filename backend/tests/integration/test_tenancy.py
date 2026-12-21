from app.models import db, Organization, Gallery
from tests.conftest import make_admin, make_org, make_gallery, login


def test_startup_creates_default_organization(app):
    with app.app_context():
        org = Organization.query.filter_by(is_default=True).one()
        assert org.theme == 'neon'


def _two_orgs(app):
    with app.app_context():
        default = Organization.query.filter_by(is_default=True).one()
        acme = make_org('acme', domain='acme.example.com', theme='editorial')
        boss = make_admin('boss', default, super_admin=True)
        alice = make_admin('alice', acme)
        make_gallery(default, boss, 'Shared Name', is_public=True)
        make_gallery(acme, alice, 'Shared Name', is_public=True)
        make_gallery(acme, alice, 'Acme Only', is_public=True)
        return default.id, acme.id


def test_public_site_resolves_by_host_and_slug(app, client):
    _, acme_id = _two_orgs(app)
    by_host = client.get('/api/site', headers={'Host': 'acme.example.com'}).json
    assert by_host['id'] == acme_id and by_host['theme'] == 'editorial'
    by_slug = client.get('/api/site', headers={'X-Org-Slug': 'acme'}).json
    assert by_slug['id'] == acme_id
    assert client.get('/api/site', headers={'X-Org-Slug': 'nope'}).status_code == 404


def test_gallery_slugs_are_scoped_per_org(app, client):
    _two_orgs(app)
    acme = client.get('/api/galleries', headers={'Host': 'acme.example.com'}).json
    default = client.get('/api/galleries').json
    assert {g['name'] for g in acme} == {'Shared Name', 'Acme Only'}
    assert {g['name'] for g in default} == {'Shared Name'}
    assert client.get('/api/galleries/acme-only').status_code == 404


def test_org_admin_cannot_reach_other_org(app, client):
    default_id, _ = _two_orgs(app)
    login(client, 'alice')
    names = {g['name'] for g in client.get('/api/admin/galleries').json}
    assert names == {'Shared Name', 'Acme Only'}
    with app.app_context():
        foreign = Gallery.query.filter_by(organization_id=default_id).first().id
    assert client.get(f'/api/admin/galleries/{foreign}').status_code == 404
    # Context header is ignored for non super admins
    names = {g['name'] for g in client.get('/api/admin/galleries', headers={'X-Org-Context': str(default_id)}).json}
    assert 'Acme Only' in names
    assert client.get('/api/platform/organizations').status_code == 403


def test_super_admin_switches_context(app, client):
    _, acme_id = _two_orgs(app)
    login(client, 'boss')
    names = {g['name'] for g in client.get('/api/admin/galleries', headers={'X-Org-Context': str(acme_id)}).json}
    assert 'Acme Only' in names
    assert len(client.get('/api/platform/organizations').json) == 2


def test_suspended_org_blocks_site_and_login(app, client):
    _, acme_id = _two_orgs(app)
    with app.app_context():
        db.session.get(Organization, acme_id).is_active = False
        db.session.commit()
    assert client.get('/api/site', headers={'X-Org-Slug': 'acme'}).status_code == 410
    response = client.post('/api/auth/login', json={'username': 'alice', 'password': 'password123'})
    assert response.status_code == 403


def test_platform_creates_org_with_admin_and_domain(app, client):
    _two_orgs(app)
    login(client, 'boss')
    response = client.post('/api/platform/organizations', json={
        'name': 'Jane Doe Photo', 'domains': ['https://JaneDoe.photo/'], 'theme': 'atelier',
        'admin': {'username': 'jane', 'email': 'jane@example.com', 'password': 'longenough'},
    })
    assert response.status_code == 201, response.json
    assert response.json['slug'] == 'jane-doe-photo'
    assert response.json['domains'][0]['domain'] == 'janedoe.photo'
    duplicate = client.post('/api/platform/organizations/%d/domains' % response.json['id'],
                            json={'domain': 'acme.example.com'})
    assert duplicate.status_code == 400


def test_delete_org_requires_confirmation(app, client):
    _, acme_id = _two_orgs(app)
    login(client, 'boss')
    assert client.delete(f'/api/platform/organizations/{acme_id}', json={}).status_code == 400
    assert client.delete(f'/api/platform/organizations/{acme_id}', json={'confirm': 'acme'}).status_code == 200
    with app.app_context():
        assert db.session.get(Organization, acme_id) is None
        assert Gallery.query.filter_by(organization_id=acme_id).count() == 0


def test_org_settings_are_cleaned(app, client):
    _two_orgs(app)
    login(client, 'alice')
    response = client.put('/api/admin/org', json={
        'theme': 'cinema', 'accent_color': 'red',
        'settings': {'banner': {'style': 'bogus', 'interval': 999, 'zoom': 'wild'}, 'unknown': 1,
                     'sections': [{'id': 'about', 'enabled': True}]},
    })
    settings = response.json['settings']
    assert response.json['theme'] == 'cinema' and response.json['accent_color'] is None
    assert settings['banner']['style'] == 'slideshow' and settings['banner']['interval'] == 20
    assert settings['banner']['zoom'] == 'standard'
    response = client.put('/api/admin/org', json={'settings': {'banner': {'zoom': 'subtle'}}})
    assert response.json['settings']['banner']['zoom'] == 'subtle'
    assert settings['sections'][0] == {'id': 'about', 'enabled': True}
    assert 'unknown' not in settings


def test_editor_cannot_change_org_settings(app, client):
    with app.app_context():
        acme = make_org('acme')
        make_admin('ed', acme, role='editor')
    login(client, 'ed')
    assert client.put('/api/admin/org', json={'name': 'x'}).status_code == 403
    assert client.get('/api/admin/galleries').status_code == 200
