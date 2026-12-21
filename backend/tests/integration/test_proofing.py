from app.models import db, Gallery, Image, Organization
from tests.conftest import make_admin, make_gallery, login


def _setup(app, **gallery_kwargs):
    with app.app_context():
        org = Organization.query.filter_by(is_default=True).one()
        owner = make_admin('owner', org)
        gallery = make_gallery(org, owner, 'Wedding', **{'is_public': False, **gallery_kwargs})
        for i in range(3):
            db.session.add(Image(gallery_id=gallery.id, filename=f'f{i}.jpg', original_filename=f'IMG_{i}.jpg',
                                 file_size=10, width=10, height=10, file_path=f'/nope/{i}', uploaded_by=owner.id))
        db.session.commit()
        return gallery.id, [i.id for i in Image.query.order_by(Image.id)]


def test_share_link_unlocks_private_gallery(app, client):
    gallery_id, _ = _setup(app)
    locked = client.get('/api/galleries/wedding')
    assert locked.status_code == 401 and locked.json['requires_password']

    admin = app.test_client()
    login(admin, 'owner')
    share = admin.post(f'/api/admin/galleries/{gallery_id}/share-link', json={'enable_proofing': True}).json
    key = share['share_url'].split('key=')[1]

    assert client.get('/api/galleries/wedding?key=wrong').status_code == 401
    opened = client.get(f'/api/galleries/wedding?key={key}')
    assert opened.status_code == 200 and opened.json['proofing']['enabled']


def test_share_key_is_short_and_forgiving_to_type(app, client):
    gallery_id, _ = _setup(app)
    admin = app.test_client()
    login(admin, 'owner')
    key = admin.post(f'/api/admin/galleries/{gallery_id}/share-link').json['share_url'].split('key=')[1]
    assert len(key) == 8 and key == key.lower() and not set(key) & set('0o1li')

    typed = f'{key[:4].upper()}-{key[4:]} '
    assert client.get('/api/galleries/wedding', query_string={'key': typed}).status_code == 200


def test_older_long_share_key_still_works(app, client):
    gallery_id, _ = _setup(app)
    with app.app_context():
        gallery = db.session.get(Gallery, gallery_id)
        gallery.share_token = 'Old-Long_Token-abcDEF123456789xyz'
        db.session.commit()
    assert client.get('/api/galleries/wedding?key=old-long_token-abcdef123456789xyz').status_code == 401
    assert client.get('/api/galleries/wedding?key=Old-Long_Token-abcDEF123456789xyz').status_code == 200


def test_client_picks_favorites_and_submits(app, client):
    gallery_id, image_ids = _setup(app, proofing_enabled=True, proofing_limit=2, is_public=True)
    assert client.put(f'/api/galleries/wedding/proofing/favorites/{image_ids[0]}').status_code == 409

    started = client.post('/api/galleries/wedding/proofing/start', json={'name': 'Sam', 'email': 'sam@x.com'})
    assert started.status_code == 200
    client.put(f'/api/galleries/wedding/proofing/favorites/{image_ids[0]}', json={'note': 'crop tighter'})
    client.put(f'/api/galleries/wedding/proofing/favorites/{image_ids[1]}')
    over = client.put(f'/api/galleries/wedding/proofing/favorites/{image_ids[2]}')
    assert over.status_code == 409

    submitted = client.post('/api/galleries/wedding/proofing/submit').json
    assert submitted['selection']['submitted_at']
    assert client.delete(f'/api/galleries/wedding/proofing/favorites/{image_ids[0]}').status_code == 409

    admin = app.test_client()
    login(admin, 'owner')
    review = admin.get(f'/api/admin/galleries/{gallery_id}/proofing').json
    selection = review['selections'][0]
    assert selection['client_name'] == 'Sam'
    assert [f['original_filename'] for f in selection['favorites']] == ['IMG_0.jpg', 'IMG_1.jpg']
    assert selection['favorites'][0]['note'] == 'crop tighter'

    admin.post(f"/api/admin/galleries/{gallery_id}/proofing/{selection['id']}/reopen")
    assert client.delete(f'/api/galleries/wedding/proofing/favorites/{image_ids[0]}').status_code == 200


def test_lock_screen_exposes_cover_only_when_allowed(app, client):
    gallery_id, image_ids = _setup(app)
    with app.app_context():
        from app.models import Gallery
        gallery = db.session.get(Gallery, gallery_id)
        gallery.cover_image_id = image_ids[0]
        db.session.commit()
    locked = client.get('/api/galleries/wedding').json
    assert locked['cover_url'].startswith(f'/images/cover/{gallery_id}')
    with app.app_context():
        db.session.get(Gallery, gallery_id).lock_cover = False
        db.session.commit()
    assert client.get('/api/galleries/wedding').json['cover_url'] is None
    assert client.get(f'/images/cover/{gallery_id}').status_code == 404
