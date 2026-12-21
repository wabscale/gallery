"""Admins drag a gallery's photos into a custom order."""
import io

from PIL import Image as PILImage

from app.models import db, Admin, Gallery, Organization
from tests.conftest import make_admin, make_gallery, login


def _jpeg():
    buffer = io.BytesIO()
    PILImage.new('RGB', (40, 30), 'teal').save(buffer, 'JPEG')
    buffer.seek(0)
    return buffer


def _upload(client, gallery_id, name):
    response = client.post(f'/api/admin/galleries/{gallery_id}/images', data={'file': (_jpeg(), name)},
                           content_type='multipart/form-data')
    assert response.status_code == 201, response.json
    return response.json['id']


def _setup(app, client, names=('a.jpg', 'b.jpg', 'c.jpg', 'd.jpg')):
    """A public gallery sorted by name, with photos uploaded in the given order; returns (gallery_id, {name: id})."""
    with app.app_context():
        org = Organization.query.one()
        owner = make_admin('owner', org)
        gallery_id = make_gallery(org, owner, 'Trip', is_public=True, image_sort='name_asc').id
    login(client, 'owner')
    return gallery_id, {name: _upload(client, gallery_id, name) for name in names}


def _admin_names(client, gallery_id):
    return [img['original_filename'] for img in client.get(f'/api/admin/galleries/{gallery_id}').json['images']]


def _public_names(client):
    return [img['original_filename'] for img in client.get('/api/galleries/trip').json['images']]


def _save(client, gallery_id, image_ids):
    return client.put(f'/api/admin/galleries/{gallery_id}/images/order', json={'image_ids': image_ids})


def test_custom_order_drives_admin_and_public_lists(app, client):
    gallery_id, ids = _setup(app, client)
    with app.app_context():
        before = db.session.get(Gallery, gallery_id).updated_at
    order = [ids['c.jpg'], ids['a.jpg'], ids['d.jpg'], ids['b.jpg']]
    response = _save(client, gallery_id, order)
    assert response.status_code == 200, response.json
    assert response.json == {'image_sort': 'custom', 'image_ids': order}

    expected = ['c.jpg', 'a.jpg', 'd.jpg', 'b.jpg']
    assert _admin_names(client, gallery_id) == expected
    assert _public_names(client) == expected
    assert client.get(f'/api/admin/galleries/{gallery_id}').json['image_sort'] == 'custom'

    # Saving a new arrangement while already custom leaves updated_at alone.
    with app.app_context():
        switched = db.session.get(Gallery, gallery_id).updated_at
    assert _save(client, gallery_id, list(reversed(order))).status_code == 200
    assert _public_names(client) == list(reversed(expected))
    with app.app_context():
        assert db.session.get(Gallery, gallery_id).updated_at == switched >= before


def test_switching_back_to_a_named_sort_ignores_the_arrangement(app, client):
    gallery_id, ids = _setup(app, client)
    _save(client, gallery_id, [ids['d.jpg'], ids['c.jpg']])
    assert client.put(f'/api/admin/galleries/{gallery_id}', json={'image_sort': 'name_asc'}).status_code == 200
    assert _public_names(client) == ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg']
    # The arrangement is kept for when the gallery goes back to custom.
    assert client.put(f'/api/admin/galleries/{gallery_id}', json={'image_sort': 'custom'}).status_code == 200
    assert _public_names(client) == ['d.jpg', 'c.jpg', 'a.jpg', 'b.jpg']


def test_unlisted_photos_follow_the_listed_ones_in_their_current_order(app, client):
    gallery_id, ids = _setup(app, client)
    assert _save(client, gallery_id, [ids['d.jpg'], ids['b.jpg']]).status_code == 200
    assert _admin_names(client, gallery_id) == ['d.jpg', 'b.jpg', 'a.jpg', 'c.jpg']
    assert _save(client, gallery_id, []).status_code == 200
    assert _admin_names(client, gallery_id) == ['d.jpg', 'b.jpg', 'a.jpg', 'c.jpg']


def test_new_uploads_land_at_the_end(app, client):
    gallery_id, ids = _setup(app, client)
    _save(client, gallery_id, [ids['d.jpg'], ids['c.jpg'], ids['b.jpg'], ids['a.jpg']])
    _upload(client, gallery_id, '0-first-by-name.jpg')
    assert _public_names(client) == ['d.jpg', 'c.jpg', 'b.jpg', 'a.jpg', '0-first-by-name.jpg']


def test_invalid_orders_are_rejected(app, client):
    gallery_id, ids = _setup(app, client)
    with app.app_context():
        org = Organization.query.one()
        other = make_gallery(org, Admin.query.filter_by(username='owner').one(), 'Other')
        other_id = other.id
    foreign = _upload(client, other_id, 'x.jpg')

    cases = [
        ({'image_ids': [ids['a.jpg'], foreign]}, 'Unknown photo'),
        ({'image_ids': [ids['a.jpg'], ids['a.jpg']]}, 'duplicates'),
        ({'image_ids': str(ids['a.jpg'])}, 'must be a list'),
        ({'image_ids': [True]}, 'must be a list'),
        ({}, 'must be a list'),
    ]
    for body, message in cases:
        response = client.put(f'/api/admin/galleries/{gallery_id}/images/order', json=body)
        assert response.status_code == 400 and message in response.json['error'], (body, response.json)
    assert _admin_names(client, gallery_id) == ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg']
    with app.app_context():
        assert db.session.get(Gallery, gallery_id).image_sort == 'name_asc'


def test_other_organizations_gallery_is_not_found(app, client):
    from tests.conftest import make_org
    gallery_id, ids = _setup(app, client)
    with app.app_context():
        acme = make_org('acme')
        make_admin('alice', acme)
    client.post('/api/auth/logout')
    login(client, 'alice')
    assert _save(client, gallery_id, [ids['a.jpg']]).status_code == 404
