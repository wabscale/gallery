import io
import os

from PIL import Image as PILImage

from app.models import db, JobRun, Organization
from tests.conftest import make_admin, make_gallery, make_org, login


def _jpeg():
    buffer = io.BytesIO()
    PILImage.new('RGB', (80, 60), 'teal').save(buffer, 'JPEG')
    buffer.seek(0)
    return buffer


def _setup(app, **gallery_kwargs):
    with app.app_context():
        org = Organization.query.one()
        owner = make_admin('owner', org)
        return make_gallery(org, owner, 'Trip', is_public=True, **gallery_kwargs).id


def _upload(client, gallery_id, name):
    return client.post(f'/api/admin/galleries/{gallery_id}/images', data={'file': (_jpeg(), name)},
                       content_type='multipart/form-data')


def test_upload_is_processed_in_the_background_with_progress(app, client):
    gallery_id = _setup(app, watermark_enabled=True)
    login(client, 'owner')
    assert _upload(client, gallery_id, 'a.jpg').status_code == 201
    with app.app_context():
        run = JobRun.query.filter_by(kind='image').one()
        assert (run.status, run.progress, run.gallery_id) == ('succeeded', 100, gallery_id)
        assert run.detail == '6 versions ready'  # 3 thumbnails + 2 watermarked + watermarked full
        wm_dir = os.path.join(app.config['GALLERY_DATA_PATH'], str(gallery_id), 'watermarked_thumbnails')
        assert len(os.listdir(wm_dir)) == 2
        # The ZIP pre-build is debounced (scheduled, not run immediately)
        assert JobRun.query.filter_by(kind='zip', status='scheduled').count() == 1
    activity = client.get(f'/api/admin/jobs?gallery_id={gallery_id}').json
    assert {j['kind'] for j in activity['jobs']} == {'image', 'zip'}
    assert activity['summary']['active'] == 1  # the scheduled pre-build


def test_repeated_changes_keep_a_single_scheduled_prebuild(app, client):
    gallery_id = _setup(app)
    login(client, 'owner')
    for name in ('a.jpg', 'b.jpg', 'c.jpg'):
        _upload(client, gallery_id, name)
    with app.app_context():
        assert JobRun.query.filter_by(kind='zip', status='scheduled').count() == 1


def test_zip_download_builds_then_serves_cached_archive(app, client):
    gallery_id = _setup(app)
    login(client, 'owner')
    _upload(client, gallery_id, 'a.jpg')
    _upload(client, gallery_id, 'b.jpg')
    visitor = app.test_client()
    task = visitor.post('/api/galleries/trip/download').json
    assert task['status'] == 'ready'
    archive = visitor.get(f"/api/downloads/{task['task_id']}/file")
    assert archive.status_code == 200 and archive.headers['Content-Disposition'].endswith('trip.zip')
    with app.app_context():
        assert JobRun.query.filter_by(kind='zip', status='succeeded').count() == 1
    # Nothing changed, so the next request reuses the archive without a new build
    again = visitor.post('/api/galleries/trip/download').json
    assert again['status'] == 'ready'
    with app.app_context():
        assert JobRun.query.filter_by(kind='zip', status='succeeded').count() == 1


def test_activity_is_scoped_to_the_organization(app, client):
    gallery_id = _setup(app)
    with app.app_context():
        other = make_org('other')
        make_admin('stranger', other)
        db.session.add(JobRun(kind='zip', title='Not yours', organization_id=other.id, status='failed', error='x'))
        db.session.commit()
    login(client, 'owner')
    _upload(client, gallery_id, 'a.jpg')
    titles = {j['title'] for j in client.get('/api/admin/jobs').json['jobs']}
    assert 'Not yours' not in titles
    assert client.get('/api/platform/jobs').status_code == 403


def test_platform_sees_all_jobs_and_failures(app, client):
    with app.app_context():
        org = Organization.query.one()
        make_admin('boss', org, super_admin=True)
        db.session.add(JobRun(kind='email', title='Email: hello', organization_id=org.id, status='failed', error='boom'))
        db.session.commit()
    login(client, 'boss')
    issues = client.get('/api/platform/jobs?status=issues').json
    assert issues['jobs'][0]['error'] == 'boom' and issues['jobs'][0]['organization_name']
    assert client.get('/api/platform/system').json['mode'] == 'eager'


def test_proofing_submission_emails_owner_and_client(app, client, monkeypatch):
    from app.services import mail_transport
    sent = []
    app.config.update(SMTP_HOST='smtp.example.com')
    monkeypatch.setattr(mail_transport, '_smtp_send', lambda m: sent.append(m))
    gallery_id = _setup(app, proofing_enabled=True)
    login(client, 'owner')
    image_id = _upload(client, gallery_id, 'a.jpg').json['id']
    visitor = app.test_client()
    visitor.post('/api/galleries/trip/proofing/start', json={'name': 'Sam Rivera', 'email': 'sam@example.com'})
    visitor.put(f'/api/galleries/trip/proofing/favorites/{image_id}')
    visitor.post('/api/galleries/trip/proofing/submit')
    subjects = {(m['To'], m['Subject']) for m in sent}
    assert ('owner@example.com', 'Sam Rivera picked 1 photos in Trip') in subjects
    assert ('sam@example.com', 'Your selection for Trip was received') in subjects


def test_hide_and_show_all_photos_at_once(app, client):
    from app.models import Image
    gallery_id = _setup(app)
    login(client, 'owner')
    for name in ('a.jpg', 'b.jpg', 'c.jpg'):
        _upload(client, gallery_id, name)
    url = f'/api/admin/galleries/{gallery_id}/images/visibility'
    assert client.put(url, json={'is_hidden': 'yes'}).status_code == 400
    assert client.put(url, json={'is_hidden': True}).json == {'changed': 3, 'is_hidden': True}
    with app.app_context():
        assert Image.query.filter_by(gallery_id=gallery_id, is_hidden=False).count() == 0
    assert client.put(url, json={'is_hidden': True}).json['changed'] == 0
    assert client.put(url, json={'is_hidden': False}).json['changed'] == 3


def _sideways_jpeg():
    """80x60 stored pixels tagged 'rotate 90 clockwise': displays as 60x80."""
    buffer = io.BytesIO()
    img = PILImage.new('RGB', (80, 60), 'teal')
    exif = img.getexif()
    exif[0x0112] = 6
    img.save(buffer, 'JPEG', exif=exif)
    buffer.seek(0)
    return buffer


def test_exif_rotation_is_applied_to_size_and_thumbnails(app, client):
    gallery_id = _setup(app, watermark_enabled=True)
    login(client, 'owner')
    response = client.post(f'/api/admin/galleries/{gallery_id}/images',
                           data={'file': (_sideways_jpeg(), 'phone.jpg')}, content_type='multipart/form-data')
    assert response.status_code == 201
    with app.app_context():
        from app.models import Image
        image = Image.query.one()
        assert (image.width, image.height) == (60, 80)
        base = os.path.join(app.config['GALLERY_DATA_PATH'], str(gallery_id))
        name = os.path.splitext(image.filename)[0]
        for sub in ('thumbnails', 'watermarked_thumbnails'):
            with PILImage.open(os.path.join(base, sub, f'{name}_medium.jpg')) as thumb:
                assert thumb.width < thumb.height
        with PILImage.open(os.path.join(base, 'watermarked', image.filename)) as full:
            assert full.size == (60, 80)


def test_orientation_fix_corrects_existing_photos_once(app, client):
    from app.jobs.image_jobs import schedule_orientation_fix
    from app.models import Image
    gallery_id = _setup(app)
    login(client, 'owner')
    client.post(f'/api/admin/galleries/{gallery_id}/images',
                data={'file': (_sideways_jpeg(), 'phone.jpg')}, content_type='multipart/form-data')
    with app.app_context():
        image = Image.query.one()
        image.width, image.height = 80, 60  # as recorded before the fix
        db.session.commit()
        thumb = os.path.join(app.config['GALLERY_DATA_PATH'], str(gallery_id), 'thumbnails',
                             f'{os.path.splitext(image.filename)[0]}_small.jpg')
        assert os.path.exists(thumb)
        schedule_orientation_fix()
        image = Image.query.one()
        assert (image.width, image.height) == (60, 80)
        assert not os.path.exists(thumb)  # re-renders upright on next view
        assert JobRun.query.filter_by(title='Fix photo rotation').one().detail == \
            'Checked 1 photos, corrected 1 rotated ones'
        schedule_orientation_fix()
        assert JobRun.query.filter_by(title='Fix photo rotation').count() == 1
