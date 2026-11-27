from app.models import Organization
from tests.conftest import make_admin, make_gallery, login


def test_views_flow_into_org_and_platform_analytics(app, client):
    with app.app_context():
        org = Organization.query.filter_by(is_default=True).one()
        boss = make_admin('boss', org, super_admin=True)
        make_gallery(org, boss, 'Portraits', is_public=True)

    client.post('/api/track', json={'kind': 'landing', 'ref': 'https://www.google.com/search'})
    client.get('/api/galleries/portraits?track=1')
    client.get('/api/galleries/portraits?track=1')

    login(client, 'boss')
    data = client.get('/api/admin/analytics?days=7&tz=America/New_York').json
    assert data['totals']['page_views'] == 3
    assert data['totals']['gallery_views'] == 2
    assert data['totals']['visitors'] == 1
    assert len(data['series']) == 7 and data['series'][-1]['page_views'] == 3
    assert data['top_galleries'][0]['name'] == 'Portraits'
    assert {'source': 'google.com', 'count': 1} in data['referrers']

    platform = client.get('/api/platform/analytics?days=7&tz=UTC').json
    assert platform['totals']['page_views'] == 3
    assert platform['organizations'][0]['daily_views'][-1] == 3

    # Logged-in admins do not count as visitors
    client.post('/api/track', json={'kind': 'landing'})
    assert client.get('/api/admin/analytics?days=7&tz=UTC').json['totals']['page_views'] == 3
