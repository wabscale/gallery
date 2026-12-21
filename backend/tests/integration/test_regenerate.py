"""Rebuilding cached thumbnails/watermarks and removing deleted files run as background jobs."""
import io
import os

from PIL import Image as PILImage

from app.models import db, Gallery, Image, JobRun, Organization
from app.jobs.cleanup_jobs import remove_paths
from app.jobs.regenerate_jobs import regenerate_gallery
from tests.conftest import make_admin, make_gallery, make_org, login


def _jpeg():
    buffer = io.BytesIO()
    PILImage.new('RGB', (80, 60), 'teal').save(buffer, 'JPEG')
    buffer.seek(0)
    return buffer


def _setup(app, client, photos=('a.jpg', 'b.jpg'), **gallery_kwargs):
    with app.app_context():
        org = Organization.query.one()
        owner = make_admin('owner', org)
        gallery_id = make_gallery(org, owner, 'Trip', is_public=True, **gallery_kwargs).id
    login(client, 'owner')
    for name in photos:
        response = client.post(f'/api/admin/galleries/{gallery_id}/images', data={'file': (_jpeg(), name)},
                               content_type='multipart/form-data')
        assert response.status_code == 201
    return gallery_id


def _dir(app, gallery_id, sub=''):
    return os.path.join(app.config['GALLERY_DATA_PATH'], str(gallery_id), sub)


def _regen_runs(app, gallery_id, **filters):
    with app.app_context():
        return JobRun.query.filter_by(kind='regenerate', gallery_id=gallery_id, **filters).order_by(JobRun.id).all()


def _ids(app, gallery_id):
    with app.app_context():
        return [i.id for i in Image.query.filter_by(gallery_id=gallery_id).order_by(Image.id)]


# -- rebuilding --------------------------------------------------------------

def test_rebuild_recreates_files_as_a_staged_pipeline(app, client):
    gallery_id = _setup(app, client, watermark_enabled=True)
    stale = os.path.join(_dir(app, gallery_id, 'thumbnails'), 'stale_medium.jpg')
    open(stale, 'wb').close()
    response = client.post(f'/api/admin/galleries/{gallery_id}/regenerate', json={'what': 'all'})
    assert response.status_code == 202
    run = response.json
    assert (run['kind'], run['status'], run['progress']) == ('regenerate', 'succeeded', 100)
    assert run['detail'] == '2 of 2 photos rebuilt'
    meta = run['meta']
    assert meta['stage'] == 'done' and meta['what'] == 'all' and meta['failed'] == 0 and 'failed_ids' not in meta
    stages = {s['key']: s for s in meta['stages']}
    assert list(stages) == ['clear', 'thumbnails', 'watermarks']
    assert stages['clear']['done'] == stages['clear']['total'] == 13  # 6 thumbs + 4 wm thumbs + 2 wm full + stale
    assert all(s['state'] == 'done' for s in stages.values())
    assert (stages['thumbnails']['done'], stages['watermarks']['done']) == (2, 2)
    assert not os.path.exists(stale)
    assert len(os.listdir(_dir(app, gallery_id, 'thumbnails'))) == 6
    assert len(os.listdir(_dir(app, gallery_id, 'watermarked_thumbnails'))) == 4
    assert len(os.listdir(_dir(app, gallery_id, 'watermarked'))) == 2
    # The gallery's activity shows the run with its pipeline, filterable by kind
    listed = client.get(f'/api/admin/jobs?gallery_id={gallery_id}&kind=regenerate').json['jobs']
    assert [j['id'] for j in listed] == [run['id']] and listed[0]['meta']['stage'] == 'done'


def test_thumbnail_rebuild_skips_watermark_stage_when_watermarks_are_off(app, client):
    gallery_id = _setup(app, client)
    run = client.post(f'/api/admin/galleries/{gallery_id}/regenerate', json={'what': 'thumbnails'}).json
    assert [s['key'] for s in run['meta']['stages']] == ['clear', 'thumbnails']
    assert len(os.listdir(_dir(app, gallery_id, 'thumbnails'))) == 6


def test_a_failing_photo_is_counted_and_the_rest_are_rebuilt(app, client):
    gallery_id = _setup(app, client)
    first, second = _ids(app, gallery_id)
    with app.app_context():
        os.remove(db.session.get(Image, first).file_path)
    run = client.post(f'/api/admin/galleries/{gallery_id}/regenerate', json={'what': 'thumbnails'}).json
    assert run['status'] == 'succeeded' and run['detail'] == '1 of 2 photos rebuilt, 1 failed'
    assert run['meta']['failures'] == [{'image_id': first, 'name': 'a.jpg', 'stage': 'thumbnails',
                                        'error': 'The original file is missing'}]
    thumbs = os.listdir(_dir(app, gallery_id, 'thumbnails'))
    assert len(thumbs) == 3  # only the photo that still has its original


def test_run_fails_when_no_photo_could_be_rebuilt(app, client):
    gallery_id = _setup(app, client, photos=('a.jpg',))
    with app.app_context():
        os.remove(Image.query.one().file_path)
    run = client.post(f'/api/admin/galleries/{gallery_id}/regenerate', json={'what': 'thumbnails'}).json
    assert run['status'] == 'failed' and 'original file is missing' in run['error']


def test_validation(app, client):
    gallery_id = _setup(app, client, photos=())
    url = f'/api/admin/galleries/{gallery_id}/regenerate'
    assert client.post(url, json={'what': 'everything'}).status_code == 400
    assert client.post(url, json={'what': 'thumbnails'}).json['error'] == 'This gallery has no photos yet'
    # The old one-photo-at-a-time endpoints are gone
    assert client.post(f'/api/admin/galleries/{gallery_id}/regenerate-thumbnail/1').status_code == 404


def test_resumed_run_skips_photos_already_done(app, client):
    gallery_id = _setup(app, client)
    first, second = _ids(app, gallery_id)
    thumbs = _dir(app, gallery_id, 'thumbnails')
    for name in os.listdir(thumbs):
        os.remove(os.path.join(thumbs, name))
    with app.app_context():
        stages = [{'key': 'clear', 'label': 'Clear old copies', 'state': 'done', 'total': 6, 'done': 6, 'failed': 0,
                   'cursor': 0},
                  {'key': 'thumbnails', 'label': 'Thumbnails', 'state': 'active', 'total': 2, 'done': 1, 'failed': 0,
                   'cursor': first}]
        run = JobRun(kind='regenerate', title='Rebuild', gallery_id=gallery_id, status='queued',
                     meta={'what': 'thumbnails', 'stage': 'thumbnails', 'photos': 2, 'failed': 0, 'failed_ids': [],
                           'failures': [], 'stages': stages})
        db.session.add(run)
        db.session.commit()
        regenerate_gallery(run.id, gallery_id)
        run = db.session.get(JobRun, run.id)
        assert run.status == 'succeeded' and run.meta['stages'][1]['done'] == 2
    rebuilt = os.listdir(thumbs)
    assert len(rebuilt) == 3
    with app.app_context():
        second_name = os.path.splitext(db.session.get(Image, second).filename)[0]
    assert all(name.startswith(second_name) for name in rebuilt)


# -- duplicate protection ----------------------------------------------------

def _pending_run(app, gallery_id, status, what, **meta):
    with app.app_context():
        run = JobRun(kind='regenerate', title='Rebuild', gallery_id=gallery_id, status=status,
                     meta={'what': what, **meta})
        db.session.add(run)
        db.session.commit()
        return run.id


def test_requests_reuse_a_run_that_is_waiting_or_running(app, client):
    gallery_id = _setup(app, client)
    url = f'/api/admin/galleries/{gallery_id}/regenerate'
    running = _pending_run(app, gallery_id, 'running', 'all')
    assert client.post(url, json={'what': 'thumbnails'}).json['id'] == running
    assert client.post(url, json={'what': 'watermarks'}).json['id'] == running
    assert len(_regen_runs(app, gallery_id)) == 1


def test_a_waiting_run_is_widened_instead_of_queueing_another(app, client):
    gallery_id = _setup(app, client)
    queued = _pending_run(app, gallery_id, 'queued', 'thumbnails')
    response = client.post(f'/api/admin/galleries/{gallery_id}/regenerate', json={'what': 'watermarks'}).json
    assert response['id'] == queued and response['meta']['what'] == 'all'
    assert response['title'] == 'Rebuild thumbnails and watermarks for Trip'
    assert len(_regen_runs(app, gallery_id)) == 1


def test_a_narrower_running_run_gets_a_follow_up(app, client):
    gallery_id = _setup(app, client)
    running = _pending_run(app, gallery_id, 'running', 'thumbnails')
    response = client.post(f'/api/admin/galleries/{gallery_id}/regenerate', json={'what': 'watermarks'}).json
    assert response['id'] != running and response['meta']['what'] == 'watermarks'


# -- automatic rebuilds after settings changes -------------------------------

def test_watermark_changes_schedule_one_debounced_rebuild(app, client):
    gallery_id = _setup(app, client, watermark_enabled=True)
    url = f'/api/admin/galleries/{gallery_id}'
    for opacity in (40, 45, 50):
        assert client.put(url, json={'watermark_opacity': opacity}).status_code == 200
    scheduled = _regen_runs(app, gallery_id, status='scheduled')
    assert len(scheduled) == 1
    meta = scheduled[0].meta
    assert (meta['what'], meta['auto'], meta['reason']) == ('watermarks', True, 'Watermark settings changed')
    assert meta['run_at'] and scheduled[0].rq_job_id.startswith(f'regenerate-{gallery_id}-')
    # A thumbnail change folds into the same pending rebuild
    client.put(url, json={'thumbnail_quality': 70})
    scheduled = _regen_runs(app, gallery_id, status='scheduled')
    assert len(scheduled) == 1 and scheduled[0].meta['what'] == 'all'
    # Settings that are not baked into files, or unchanged values, schedule nothing new
    first_id = scheduled[0].id
    client.put(url, json={'is_public': False, 'thumbnail_quality': 70})
    assert [r.id for r in _regen_runs(app, gallery_id)] == [first_id]


def test_watermark_changes_on_a_gallery_without_watermarks_do_nothing(app, client):
    gallery_id = _setup(app, client)
    client.put(f'/api/admin/galleries/{gallery_id}', json={'watermark_opacity': 30})
    assert _regen_runs(app, gallery_id) == []
    client.put(f'/api/admin/galleries/{gallery_id}', json={'watermark_enabled': True})
    assert _regen_runs(app, gallery_id, status='scheduled')[0].meta['what'] == 'watermarks'


def test_quality_change_on_an_empty_gallery_schedules_nothing(app, client):
    gallery_id = _setup(app, client, photos=())
    client.put(f'/api/admin/galleries/{gallery_id}', json={'thumbnail_quality': 60})
    assert _regen_runs(app, gallery_id) == []


def test_manual_rebuild_takes_over_a_scheduled_one(app, client):
    gallery_id = _setup(app, client, watermark_enabled=True)
    client.put(f'/api/admin/galleries/{gallery_id}', json={'watermark_opacity': 33})
    run = client.post(f'/api/admin/galleries/{gallery_id}/regenerate', json={'what': 'thumbnails'}).json
    assert run['meta']['what'] == 'all' and run['status'] == 'succeeded'
    assert _regen_runs(app, gallery_id, status='scheduled') == []


def test_new_watermark_image_schedules_a_rebuild(app, client):
    gallery_id = _setup(app, client, watermark_enabled=True)
    png = io.BytesIO()
    PILImage.new('RGBA', (20, 20), (255, 0, 0, 128)).save(png, 'PNG')
    png.seek(0)
    response = client.post(f'/api/admin/galleries/{gallery_id}/watermark-image', data={'file': (png, 'logo.png')},
                           content_type='multipart/form-data')
    assert response.status_code == 200
    assert _regen_runs(app, gallery_id, status='scheduled')[0].meta['reason'] == 'Watermark image changed'


# -- file cleanup ------------------------------------------------------------

def _trash_is_empty(root):
    trash = os.path.join(root, '.trash')
    return not os.path.exists(trash) or os.listdir(trash) == []


def test_deleting_a_gallery_removes_its_files_in_the_background(app, client):
    gallery_id = _setup(app, client)
    client.put(f'/api/admin/galleries/{gallery_id}', json={'thumbnail_quality': 50})  # a pending rebuild
    response = client.delete(f'/api/admin/galleries/{gallery_id}')
    assert response.status_code == 200 and response.json['message'] == 'Gallery deleted successfully'
    assert not os.path.exists(_dir(app, gallery_id))
    assert _trash_is_empty(app.config['GALLERY_DATA_PATH'])
    assert _regen_runs(app, gallery_id) == []  # the pending rebuild was dropped
    with app.app_context():
        run = JobRun.query.filter_by(kind='cleanup').one()
        assert run.status == 'succeeded' and run.title == 'Remove files of deleted gallery Trip'
        assert run.detail.startswith('Removed 8 files, freed ')  # 2 originals + 6 thumbnails


def test_deleting_all_photos_removes_files_in_the_background(app, client):
    gallery_id = _setup(app, client)
    response = client.delete(f'/api/admin/galleries/{gallery_id}/images')
    assert response.status_code == 200 and response.json == {'message': 'Deleted 2 images'}
    for sub in ('originals', 'thumbnails'):
        assert not os.path.exists(_dir(app, gallery_id, sub))
    assert _trash_is_empty(_dir(app, gallery_id))
    with app.app_context():
        run = JobRun.query.filter_by(kind='cleanup').one()
        assert (run.status, run.gallery_id) == ('succeeded', gallery_id)
    # The gallery keeps working: new uploads land in a fresh folder
    again = client.post(f'/api/admin/galleries/{gallery_id}/images', data={'file': (_jpeg(), 'c.jpg')},
                        content_type='multipart/form-data')
    assert again.status_code == 201 and len(os.listdir(_dir(app, gallery_id, 'originals'))) == 1


def test_deleting_an_organization_removes_its_files_in_the_background(app, client):
    with app.app_context():
        default = Organization.query.one()
        make_admin('boss', default, super_admin=True)
        acme = make_org('acme')
        gallery_id = make_gallery(acme, make_admin('alice', acme), 'Acme').id
        acme_id = acme.id
    os.makedirs(_dir(app, gallery_id, 'originals'))
    open(os.path.join(_dir(app, gallery_id, 'originals'), 'x.jpg'), 'wb').close()
    login(client, 'boss')
    assert client.delete(f'/api/platform/organizations/{acme_id}', json={'confirm': 'acme'}).status_code == 200
    assert not os.path.exists(_dir(app, gallery_id))
    with app.app_context():
        assert db.session.get(Gallery, gallery_id) is None
        run = JobRun.query.filter_by(kind='cleanup').one()
        assert run.status == 'succeeded' and run.title == 'Remove files of deleted organization Acme'


def test_cleanup_tolerates_paths_that_are_already_gone(app):
    with app.app_context():
        run = JobRun(kind='cleanup', title='Remove', status='queued')
        db.session.add(run)
        db.session.commit()
        remove_paths(run.id, [os.path.join(app.config['GALLERY_DATA_PATH'], 'missing-folder')])
        run = db.session.get(JobRun, run.id)
        assert run.status == 'succeeded' and run.detail == 'Removed 0 files, freed 0 B'
