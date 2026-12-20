"""Head tags, robots.txt, sitemap, icons and legal pages for public sites."""
import io

from PIL import Image as PILImage

from app.models import db, Organization
from app.services.org_settings import clean_settings
from tests.conftest import make_admin, make_gallery, make_org, login


def _setup(app):
    with app.app_context():
        org = make_org('studio', domain='studio.example.com', tagline='Weddings and portraits',
                       contact_email='hello@studio.example.com')
        owner = make_admin('owner', org)
        make_gallery(org, owner, 'Spring Wedding', is_public=True, description='A bright spring day by the lake.')
        make_gallery(org, owner, 'Secret Client Shoot', is_public=False)
        make_gallery(org, owner, 'Locked Party', is_public=True, password_hash='x')
        return org.id


def _head(client, path, host='studio.example.com'):
    response = client.get('/api/seo/head', query_string=None, base_url=f'http://{host}',
                          headers={}, environ_overrides={'QUERY_STRING': f'path={path}'})
    assert response.status_code == 200
    return response.get_data(as_text=True)


def test_landing_head_has_title_description_and_social_tags(app, client):
    _setup(app)
    html = _head(client, '/')
    assert '<title>Studio</title>' in html
    assert '<meta name="description" content="Weddings and portraits">' in html
    assert 'property="og:title" content="Studio"' in html
    assert '<link rel="canonical" href="https://studio.example.com">' in html
    assert 'rel="apple-touch-icon"' in html and 'rel="manifest"' in html
    assert 'noindex' not in html


def test_public_gallery_head(app, client):
    _setup(app)
    html = _head(client, '/gallery/spring-wedding')
    assert '<title>Spring Wedding | Studio</title>' in html
    assert 'A bright spring day by the lake.' in html
    assert 'https://studio.example.com/gallery/spring-wedding' in html


def test_private_gallery_reveals_nothing(app, client):
    _setup(app)
    html = _head(client, '/gallery/secret-client-shoot?key=abc&x=1')
    assert 'Secret' not in html
    assert 'noindex' in html
    assert '<title>Studio</title>' in html


def test_locked_gallery_is_noindex(app, client):
    _setup(app)
    html = _head(client, '/gallery/locked-party')
    assert 'Locked Party' in html and 'noindex' in html


def test_org_prefix_and_admin_paths(app, client):
    _setup(app)
    html = _head(client, '/o/studio/privacy', host='other.example.org')
    assert '<title>Privacy policy | Studio</title>' in html
    assert 'noindex' in _head(client, '/admin/galleries')
    assert 'Site not found' in _head(client, '/o/nope/')


def test_robots_and_sitemap(app, client):
    _setup(app)
    robots = client.get('/api/seo/robots.txt', base_url='http://studio.example.com').get_data(as_text=True)
    assert 'Disallow: /admin' in robots
    assert 'Sitemap: https://studio.example.com/sitemap.xml' in robots
    sitemap = client.get('/api/seo/sitemap.xml', base_url='http://studio.example.com').get_data(as_text=True)
    assert '<loc>https://studio.example.com/gallery/spring-wedding</loc>' in sitemap
    assert 'secret' not in sitemap and 'locked-party' not in sitemap
    assert '<loc>https://studio.example.com/privacy</loc>' in sitemap


def test_icons_monogram_and_manifest(app, client):
    org_id = _setup(app)
    response = client.get(f'/api/org-assets/{org_id}/icons/192.png')
    assert response.status_code == 200
    assert PILImage.open(io.BytesIO(response.data)).size == (192, 192)
    assert client.get(f'/api/org-assets/{org_id}/icons/77.png').status_code == 404
    manifest = client.get('/api/seo/manifest.webmanifest', base_url='http://studio.example.com').json
    assert manifest['start_url'] == '/' and len(manifest['icons']) == 2
    assert client.get('/api/favicon.ico', base_url='http://studio.example.com').mimetype == 'image/png'


def test_legal_pages_in_site_payload(app, client):
    org_id = _setup(app)
    site = client.get('/api/site', base_url='http://studio.example.com').json
    assert site['legal']['privacy']['enabled']
    assert 'hello@studio.example.com' in site['legal']['privacy']['body']
    assert '{org_name}' not in site['legal']['terms']['body']
    with app.app_context():
        org = db.session.get(Organization, org_id)
        org.settings = clean_settings({'legal': {'terms': {'template': 'custom', 'custom_body': 'Be nice to {org_name}.'},
                                                 'privacy': {'enabled': False}}}, org.settings)
        db.session.commit()
        assert org.settings['legal']['terms']['updated']
    site = client.get('/api/site', base_url='http://studio.example.com').json
    assert site['legal']['terms']['body'] == 'Be nice to Studio.'
    assert not site['legal']['privacy']['enabled'] and site['legal']['privacy']['body'] == ''


def test_legal_template_catalog_requires_admin(app, client):
    _setup(app)
    assert client.get('/api/admin/legal-templates').status_code == 401
    login(client, 'owner')
    data = client.get('/api/admin/legal-templates').json
    assert {t['id'] for t in data['templates']['privacy']} >= {'standard', 'minimal'}
    assert all('{org_name}' not in t['body'] for t in data['templates']['terms'])
