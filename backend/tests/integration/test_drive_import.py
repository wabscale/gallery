import io

import pytest
from PIL import Image as PILImage

from app.models import db, Gallery, Image, JobRun, Organization
from app.services import google_drive, mail_transport
from tests.conftest import make_admin, login

FOLDER = 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUv?usp=sharing'
FILES = [
    {'id': 'f1', 'name': 'IMG_001.JPG', 'mimeType': 'image/jpeg', 'size': '900', 'modifiedTime': '2026-05-01T10:00:00.000Z'},
    {'id': 'f2', 'name': 'portrait', 'mimeType': 'image/png', 'size': '900'},
    {'id': 'f3', 'name': 'broken.jpg', 'mimeType': 'image/jpeg', 'size': '10'},
    {'id': 'f4', 'name': 'notes.pdf', 'mimeType': 'application/pdf', 'size': '10'},
]


def _image_bytes(fmt):
    buffer = io.BytesIO()
    PILImage.new('RGB', (40, 30), 'orange').save(buffer, fmt)
    return buffer.getvalue()


@pytest.fixture
def fake_drive(monkeypatch):
    contents = {'f1': _image_bytes('JPEG'), 'f2': _image_bytes('PNG'), 'f3': b'not an image'}

    def fake_get(url, folder_id, resource_key, stream=False):
        if url.startswith(google_drive.API + '?'):  # files.list
            return {'files': FILES}
        return {'id': folder_id, 'name': 'Smith Wedding 2026', 'mimeType': google_drive.FOLDER_MIME}

    def fake_download(file_id, folder_id, resource_key, destination):
        with open(destination, 'wb') as f:
            f.write(contents[file_id])

    monkeypatch.setattr(mail_transport, 'drive_enabled', lambda account=None: True)
    monkeypatch.setattr(google_drive, '_get', fake_get)
    monkeypatch.setattr(google_drive, 'download', fake_download)


def _owner(app):
    with app.app_context():
        make_admin('owner', Organization.query.one())


def test_parses_drive_folder_links():
    assert google_drive.parse_folder_link(FOLDER) == ('1AbCdEfGhIjKlMnOpQrStUv', None)
    assert google_drive.parse_folder_link(
        'https://drive.google.com/drive/u/1/folders/1AbCdEfGhIjKlMnOpQrStUv?resourcekey=0-xyz') == ('1AbCdEfGhIjKlMnOpQrStUv', '0-xyz')
    assert google_drive.parse_folder_link('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUv')[0] == '1AbCdEfGhIjKlMnOpQrStUv'
    with pytest.raises(google_drive.DriveError):
        google_drive.parse_folder_link('https://example.com/photos')


def test_preview_reads_folder_title_and_counts(app, client, fake_drive):
    _owner(app)
    login(client, 'owner')
    preview = client.post('/api/admin/galleries/drive-preview', json={'url': FOLDER}).json
    assert preview['name'] == 'Smith Wedding 2026'
    assert (preview['photo_count'], preview['other_count']) == (3, 1)


def test_new_gallery_is_created_from_folder_and_filled(app, client, fake_drive):
    _owner(app)
    login(client, 'owner')
    created = client.post('/api/admin/galleries/import-drive', json={'url': FOLDER})
    assert created.status_code == 201, created.json
    assert (created.json['name'], created.json['slug']) == ('Smith Wedding 2026', 'smith-wedding-2026')
    with app.app_context():
        gallery = db.session.get(Gallery, created.json['id'])
        names = sorted(i.original_filename for i in gallery.images)
        assert names == ['IMG_001.JPG', 'portrait.png']   # broken file and PDF skipped
        assert gallery.cover_image_id is not None and not gallery.is_public
        run = JobRun.query.filter_by(kind='import').one()
        assert run.status == 'succeeded'
        assert run.detail == '2 imported, 1 non-photo files skipped, 1 failed'
        assert Image.query.filter_by(original_filename='IMG_001.JPG').one().file_modified_at.year == 2026

    # Importing the same folder again only picks up what is missing
    client.post(f"/api/admin/galleries/{created.json['id']}/import-drive", json={'url': FOLDER})
    with app.app_context():
        assert db.session.get(Gallery, created.json['id']).images.count() == 2
        latest = JobRun.query.filter_by(kind='import').order_by(JobRun.id.desc()).first()
        assert latest.detail.startswith('0 imported, 2 already here')


def test_drive_access_is_required(app, client):
    _owner(app)
    login(client, 'owner')
    response = client.post('/api/admin/galleries/drive-preview', json={'url': FOLDER})
    assert response.status_code == 409 and 'Platform > System' in response.json['error']


def test_unshared_folder_explains_how_to_share(app, client, monkeypatch):
    _owner(app)
    login(client, 'owner')
    monkeypatch.setattr(mail_transport, 'drive_enabled', lambda account=None: True)

    def not_found(*args, **kwargs):
        raise google_drive.DriveError('Folder not found, or not shared with studio@gmail.com.', 404)
    monkeypatch.setattr(google_drive, '_get', not_found)
    response = client.post('/api/admin/galleries/drive-preview', json={'url': FOLDER})
    assert response.status_code == 404 and 'not shared' in response.json['error']


def test_http_layer_sends_token_resource_key_and_maps_errors(app, monkeypatch):
    import json
    import urllib.error
    calls = []
    tokens = iter(['stale', 'fresh'])
    monkeypatch.setattr(mail_transport, 'google_access_token', lambda force_refresh=False: next(tokens))

    class Response(io.BytesIO):
        def __enter__(self):
            return self

        def __exit__(self, *args):
            self.close()

    def fake_urlopen(request, timeout=None):
        calls.append(dict(request.header_items()))
        if len(calls) == 1:
            raise urllib.error.HTTPError(request.full_url, 401, 'expired', {}, io.BytesIO(b'{}'))
        return Response(json.dumps({'id': 'x', 'name': 'Folder', 'mimeType': google_drive.FOLDER_MIME}).encode())
    monkeypatch.setattr(google_drive.urllib.request, 'urlopen', fake_urlopen)
    with app.app_context():
        meta = google_drive._get(f'{google_drive.API}/x', 'x', '0-key')
    assert meta['name'] == 'Folder'
    assert calls[0]['Authorization'] == 'Bearer stale' and calls[1]['Authorization'] == 'Bearer fresh'
    assert calls[1]['X-goog-drive-resource-keys'] == 'x/0-key'

    def missing(request, timeout=None):
        raise urllib.error.HTTPError(request.full_url, 404, 'nf', {}, io.BytesIO(b'{"error": {"message": "File not found"}}'))
    monkeypatch.setattr(google_drive.urllib.request, 'urlopen', missing)
    monkeypatch.setattr(mail_transport, 'google_access_token', lambda force_refresh=False: 'tok')
    with app.app_context():
        with pytest.raises(google_drive.DriveError) as error:
            google_drive._get(f'{google_drive.API}/x', 'x', None)
    assert error.value.status == 404 and 'Anyone with the link' in str(error.value)


def test_expired_google_access_is_reported_not_a_server_error(app, client, monkeypatch):
    _owner(app)
    login(client, 'owner')
    monkeypatch.setattr(mail_transport, 'drive_enabled', lambda account=None: True)

    def revoked(force_refresh=False):
        raise mail_transport.MailAccountRevoked('invalid_grant')
    monkeypatch.setattr(mail_transport, 'google_access_token', revoked)
    response = client.post('/api/admin/galleries/drive-preview', json={'url': FOLDER})
    assert response.status_code == 409
    assert 'reconnect' in response.json['error']
