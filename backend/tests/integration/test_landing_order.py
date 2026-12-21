"""Org admins choose the order galleries appear in on their landing page."""
from datetime import datetime, timedelta

from app.models import db, Gallery, Organization
from tests.conftest import make_admin, make_org, make_gallery, login

ACME = {'Host': 'acme.example.com'}


def _setup(app):
    """Three public galleries and one private one; newest created last."""
    with app.app_context():
        acme = make_org('acme', domain='acme.example.com')
        default = Organization.query.filter_by(is_default=True).one()
        alice = make_admin('alice', acme)
        make_admin('eddie', acme, role='editor')
        start = datetime(2026, 1, 1)
        ids = {}
        for i, (name, public) in enumerate([('First', True), ('Second', True), ('Private', False), ('Third', True)]):
            ids[name] = make_gallery(acme, alice, name, is_public=public, created_at=start + timedelta(days=i)).id
        ids['Foreign'] = make_gallery(default, alice, 'Foreign').id
        return ids


def _public_names(client):
    return [g['name'] for g in client.get('/api/galleries', headers=ACME).json]


def test_default_order_is_newest_first(app, client):
    _setup(app)
    assert _public_names(client) == ['Third', 'Second', 'First']
    login(client, 'alice')
    data = client.get('/api/admin/landing-order').json
    assert [g['name'] for g in data['galleries']] == ['Third', 'Private', 'Second', 'First']
    assert data['customized'] is False


def test_saved_order_drives_public_landing(app, client):
    ids = _setup(app)
    login(client, 'alice')
    with app.app_context():
        before = db.session.get(Gallery, ids['First']).updated_at
    response = client.put('/api/admin/landing-order', json={'gallery_ids': [ids['First'], ids['Third']]})
    assert response.status_code == 200, response.json
    assert response.json['customized'] is True
    assert [g['landing_position'] for g in response.json['galleries']][:2] == [0, 1]
    # Unplaced galleries follow the placed ones in the default order.
    assert _public_names(client) == ['First', 'Third', 'Second']
    with app.app_context():
        assert db.session.get(Gallery, ids['First']).updated_at == before


def test_new_gallery_lands_after_ordered_ones(app, client):
    ids = _setup(app)
    login(client, 'alice')
    client.put('/api/admin/landing-order', json={'gallery_ids': [ids['First'], ids['Second'], ids['Third']]})
    with app.app_context():
        acme = Organization.query.filter_by(slug='acme').one()
        owner = db.session.get(Gallery, ids['First']).owner
        make_gallery(acme, owner, 'Brand New', is_public=True)
    assert _public_names(client) == ['First', 'Second', 'Third', 'Brand New']


def test_reset_restores_default_order(app, client):
    ids = _setup(app)
    login(client, 'alice')
    client.put('/api/admin/landing-order', json={'gallery_ids': [ids['First'], ids['Second']]})
    response = client.delete('/api/admin/landing-order')
    assert response.status_code == 200
    assert response.json['customized'] is False
    assert _public_names(client) == ['Third', 'Second', 'First']


def test_rejects_invalid_and_foreign_ids(app, client):
    ids = _setup(app)
    login(client, 'alice')
    for body in ({'gallery_ids': [ids['Foreign']]}, {'gallery_ids': [ids['First'], ids['First']]},
                 {'gallery_ids': 'nope'}, {'gallery_ids': [True]}, {}):
        assert client.put('/api/admin/landing-order', json=body).status_code == 400, body
    with app.app_context():
        assert db.session.get(Gallery, ids['Foreign']).landing_position is None


def test_editors_cannot_reorder(app, client):
    ids = _setup(app)
    login(client, 'eddie')
    assert client.get('/api/admin/landing-order').status_code == 403
    assert client.put('/api/admin/landing-order', json={'gallery_ids': [ids['First']]}).status_code == 403
    client.post('/api/auth/logout')
    assert client.get('/api/admin/landing-order').status_code in (401, 403)


def test_featured_order_is_separate_from_landing_order(app, client):
    ids = _setup(app)
    login(client, 'alice')
    with app.app_context():
        db.session.get(Gallery, ids['Second']).is_featured = True
        db.session.commit()
    response = client.put('/api/admin/landing-order/featured', json={'gallery_ids': [ids['First'], ids['Third']]})
    assert response.status_code == 200, response.json
    public = client.get('/api/galleries', headers=ACME).json
    featured = sorted((g for g in public if g['is_featured']), key=lambda g: g['featured_position'])
    assert [g['name'] for g in featured] == ['First', 'Third']  # Second was unfeatured
    assert [g['name'] for g in public] == ['Third', 'Second', 'First']  # grid order untouched
    assert client.put('/api/admin/landing-order/featured', json={'gallery_ids': []}).status_code == 200
    assert not any(g['is_featured'] for g in client.get('/api/galleries', headers=ACME).json)


def test_featured_order_rejects_private_and_too_many(app, client):
    ids = _setup(app)
    login(client, 'alice')
    put = lambda body: client.put('/api/admin/landing-order/featured', json=body)
    assert put({'gallery_ids': [ids['Private']]}).status_code == 400
    assert put({'gallery_ids': [ids['Foreign']]}).status_code == 400
    with app.app_context():
        acme = Organization.query.filter_by(slug='acme').one()
        from app.models import Admin
        owner = Admin.query.filter_by(username='alice').one()
        extra = [make_gallery(acme, owner, f'Extra {i}', is_public=True).id for i in range(3)]
    assert put({'gallery_ids': [ids['First'], ids['Second'], ids['Third'], *extra]}).status_code == 400
    login(client, 'eddie')
    assert put({'gallery_ids': []}).status_code == 403
