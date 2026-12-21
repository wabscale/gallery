import io
from datetime import datetime

import pytest
from PIL import Image as PILImage

from app.jobs import drive_sync_jobs
from app.models import db, DriveSyncFolder, DriveSyncSource, Gallery, Image, JobRun, Organization
from app.services import google_drive, mail_transport
from tests.conftest import make_admin, login

ROOT = 'https://drive.google.com/drive/folders/1RootFolderAbCdEfGhIj'
ROOT_ID = '1RootFolderAbCdEfGhIj'


def _jpeg():
    buffer = io.BytesIO()
    PILImage.new('RGB', (40, 30), 'teal').save(buffer, 'JPEG')
    return buffer.getvalue()


def _photo(file_id, name):
    return {'id': file_id, 'name': name, 'mimeType': 'image/jpeg', 'size': '900',
            'modifiedTime': '2026-06-01T10:00:00.000Z'}


class FakeDrive:
    """A small Drive tree: root -> subfolders -> photos."""

    def __init__(self):
        self.names = {ROOT_ID: 'Client Work 2026', 'sub-a': 'Smith Wedding', 'sub-b': 'Lee Portraits',
                      'sub-empty': 'Empty Shoot'}
        self.children = {
            ROOT_ID: ['sub-a', 'sub-b', 'sub-empty'],
            'sub-a': [_photo('a1', 'A1.jpg'), _photo('a2', 'A2.jpg')],
            'sub-b': [_photo('b1', 'B1.jpg')],
            'sub-empty': [],
        }

    def add_folder(self, folder_id, name, photos):
        self.names[folder_id] = name
        self.children[ROOT_ID].append(folder_id)
        self.children[folder_id] = photos

    def subfolders(self, folder_id, resource_key=None):
        return [{'id': f, 'name': self.names[f]} for f in self.children[folder_id] if isinstance(f, str)]

    def images(self, folder_id, resource_key=None):
        return [f for f in self.children[folder_id] if isinstance(f, dict)], 0


@pytest.fixture
def fake_drive(monkeypatch):
    tree = FakeDrive()
    monkeypatch.setattr(mail_transport, 'drive_enabled', lambda account=None: True)
    monkeypatch.setattr(google_drive, 'folder_info', lambda fid, key=None: {
        'id': fid, 'name': tree.names[fid], 'mimeType': google_drive.FOLDER_MIME})
    monkeypatch.setattr(google_drive, 'list_subfolders', tree.subfolders)
    monkeypatch.setattr(google_drive, 'list_images', tree.images)

    def fake_download(file_id, folder_id, resource_key, destination):
        with open(destination, 'wb') as f:
            f.write(_jpeg())
    monkeypatch.setattr(google_drive, 'download', fake_download)
    return tree


@pytest.fixture
def owner(app, client):
    with app.app_context():
        make_admin('owner', Organization.query.one())
    login(client, 'owner')


def _connect(client, **extra):
    response = client.post('/api/admin/drive-sync', json={'url': ROOT, **extra})
    assert response.status_code == 201, response.json
    return response.json


def _galleries():
    return {g.name: g for g in Gallery.query.all()}


def _last_sync():
    return JobRun.query.filter_by(kind='import', gallery_id=None).order_by(JobRun.id.desc()).first()


def _sync(client):
    assert client.post('/api/admin/drive-sync/sync').status_code == 202


def test_preview_lists_subfolders(client, owner, fake_drive):
    preview = client.post('/api/admin/drive-sync/preview', json={'url': ROOT}).json
    assert preview['name'] == 'Client Work 2026' and preview['folder_count'] == 3
    assert [f['name'] for f in preview['folders']] == ['Smith Wedding', 'Lee Portraits', 'Empty Shoot']


def test_first_sync_creates_private_galleries_with_photographer_credit(app, client, owner, fake_drive):
    payload = _connect(client, photographer_instagram='https://instagram.com/jc.shoots')
    assert payload['run']['status'] == 'succeeded'
    meta = payload['run']['meta']
    assert (meta['stage'], meta['initial'], meta['created'], meta['done'], meta['empty']) == ('done', True, 2, 3, 1)
    with app.app_context():
        galleries = _galleries()
        assert set(galleries) == {'Smith Wedding', 'Lee Portraits'}   # the empty folder waits for photos
        wedding = galleries['Smith Wedding']
        assert not wedding.is_public and wedding.image_count == 2 and wedding.cover_image_id
        assert [(c.role, c.instagram) for c in wedding.credits] == [('Photographer', 'jc.shoots')]
        assert Organization.query.one().photographer_instagram == 'jc.shoots'
    assert client.get('/api/admin/galleries').json[0]['drive_synced']


def test_later_syncs_add_new_photos_and_folders(app, client, owner, fake_drive):
    _connect(client)
    fake_drive.children['sub-a'].append(_photo('a3', 'A3.jpg'))
    fake_drive.add_folder('sub-c', 'Park Engagement', [_photo('c1', 'C1.jpg')])
    _sync(client)
    with app.app_context():
        galleries = _galleries()
        assert galleries['Smith Wedding'].image_count == 3
        assert galleries['Park Engagement'].image_count == 1
        last = _last_sync()
        assert (last.meta['created'], last.meta['done'], last.meta['initial']) == (1, 2, False)


def test_deleted_gallery_is_never_imported_again_until_allowed(app, client, owner, fake_drive):
    _connect(client)
    with app.app_context():
        gallery_id = _galleries()['Lee Portraits'].id
    deleted = client.delete(f'/api/admin/galleries/{gallery_id}')
    assert deleted.json['drive_ignored'] is True
    _sync(client)
    with app.app_context():
        assert 'Lee Portraits' not in _galleries()
        row = DriveSyncFolder.query.filter_by(drive_folder_id='sub-b').one()
        assert row.status == 'ignored' and row.gallery_id is None
        assert _last_sync().meta['ignored'] == 1
    allowed = client.post(f'/api/admin/drive-sync/folders/{row.id}/allow')
    assert allowed.status_code == 200
    with app.app_context():
        assert _galleries()['Lee Portraits'].image_count == 1


def test_photos_deleted_in_the_app_stay_deleted(app, client, owner, fake_drive):
    _connect(client)
    with app.app_context():
        image = Image.query.filter_by(original_filename='A1.jpg').one()
        image_id = image.id
    assert client.delete(f'/api/admin/images/{image_id}').status_code == 200
    _sync(client)
    with app.app_context():
        assert _galleries()['Smith Wedding'].image_count == 1


def test_renamed_folder_renames_its_gallery(app, client, owner, fake_drive):
    _connect(client)
    fake_drive.names['sub-b'] = 'Lee Family Portraits'
    _sync(client)
    with app.app_context():
        assert 'Lee Family Portraits' in _galleries()


def test_gallery_renamed_in_app_keeps_its_name_and_still_syncs(app, client, owner, fake_drive):
    _connect(client)
    with app.app_context():
        gallery = _galleries()['Lee Portraits']
        gallery.name = 'The Lees, Spring 2026'
        db.session.commit()
        gallery_id = gallery.id
    fake_drive.names['sub-b'] = 'Lee Family Portraits'
    fake_drive.children['sub-b'].append(_photo('b2', 'B2.jpg'))
    _sync(client)
    with app.app_context():
        gallery = db.session.get(Gallery, gallery_id)
        assert gallery.name == 'The Lees, Spring 2026'  # the app's name wins over the Drive rename
        assert gallery.image_count == 2  # new photos still land in the same gallery
        assert 'Lee Family Portraits' not in _galleries()  # no duplicate gallery


def test_watcher_only_queues_a_sync_when_something_changed(app, client, owner, fake_drive):
    _connect(client)
    with app.app_context():
        source = DriveSyncSource.query.one()
        runs = JobRun.query.count()
        assert drive_sync_jobs.check_source(source, datetime.utcnow()) is False
        assert JobRun.query.count() == runs
        fake_drive.children['sub-b'].append(_photo('b2', 'B2.jpg'))
        assert drive_sync_jobs.check_source(source, datetime.utcnow()) is True
        assert _galleries()['Lee Portraits'].image_count == 2


def test_paused_source_is_not_due(app, client, owner, fake_drive):
    _connect(client)
    assert client.put('/api/admin/drive-sync', json={'enabled': False, 'interval_minutes': 60}).status_code == 200
    with app.app_context():
        from app.services.drive_sync import is_due
        source = DriveSyncSource.query.one()
        assert source.interval_minutes == 60 and not is_due(source, datetime.utcnow())


def test_editors_cannot_connect_a_folder(app, client, fake_drive):
    with app.app_context():
        make_admin('editor', Organization.query.one(), role='editor')
    login(client, 'editor')
    assert client.post('/api/admin/drive-sync', json={'url': ROOT}).status_code == 403
    assert client.get('/api/admin/drive-sync').status_code == 200


def test_disconnecting_keeps_galleries(app, client, owner, fake_drive):
    _connect(client)
    payload = client.delete('/api/admin/drive-sync').json
    assert payload['source'] is None and len(payload['folders']) == 2
    with app.app_context():
        assert len(_galleries()) == 2


def test_new_galleries_start_with_the_organization_defaults(app, client, owner, fake_drive):
    defaults = {'allow_download': False, 'watermark_enabled': True, 'watermark_text': 'JC Photo', 'password': 'client1',
                'proofing_enabled': True, 'create_share_link': True, 'category': 'Weddings', 'bogus': 1}
    _connect(client, gallery_defaults=defaults)
    payload = client.get('/api/admin/drive-sync').json['gallery_defaults']
    assert payload['has_password'] and 'password_hash' not in payload and 'bogus' not in payload
    with app.app_context():
        gallery = _galleries()['Smith Wedding']
        assert not gallery.is_public and not gallery.allow_download and gallery.proofing_enabled
        assert (gallery.watermark_enabled, gallery.watermark_text, gallery.category) == (True, 'JC Photo', 'Weddings')
        assert gallery.password_hash and gallery.share_token


def test_worker_restart_resumes_an_interrupted_sync(app, client, owner, fake_drive):
    from app.jobs.recovery import recover_interrupted_jobs
    _connect(client)
    fake_drive.children['sub-a'].append(_photo('a3', 'A3.jpg'))
    with app.app_context():
        # Simulate a worker killed mid-sync: the run is left 'running' and blocks new syncs.
        stuck = JobRun(kind='import', title='Sync', organization_id=Organization.query.one().id, status='running',
                       meta={'drive_sync': True, 'initial': True})
        db.session.add(stuck)
        db.session.commit()
        source = DriveSyncSource.query.one()
        source.current_run_id = stuck.id
        db.session.commit()
        assert recover_interrupted_jobs() == 1
        assert db.session.get(JobRun, stuck.id).status == 'cancelled'
        resumed = _last_sync()
        assert resumed.id != stuck.id and resumed.status == 'succeeded' and resumed.meta['initial']
        assert resumed.meta['done'] == 1 and _galleries()['Smith Wedding'].image_count == 3
