import io
import os

from PIL import Image as PILImage

from app.models import db, Image, Organization
from tests.conftest import make_admin, make_gallery, login


def _jpeg(color, size=(64, 48)):
    buffer = io.BytesIO()
    PILImage.new('RGB', size, color).save(buffer, 'JPEG')
    buffer.seek(0)
    return buffer


def _upload(client, gallery_id, name, color='red', size=(64, 48)):
    return client.post(f'/api/admin/galleries/{gallery_id}/images',
                       data={'file': (_jpeg(color, size), name)}, content_type='multipart/form-data')


def test_upload_replace_and_delete(app, client):
    with app.app_context():
        org = Organization.query.one()
        owner = make_admin('owner', org)
        gallery_id = make_gallery(org, owner, 'Trip', is_public=True).id
    login(client, 'owner')

    created = _upload(client, gallery_id, 'a.jpg')
    assert created.status_code == 201 and created.json['width'] == 64
    replaced = _upload(client, gallery_id, 'a.jpg', size=(32, 32))
    assert replaced.status_code == 200 and replaced.json['id'] == created.json['id']
    assert replaced.json['width'] == 32

    with app.app_context():
        image = db.session.get(Image, created.json['id'])
        path = image.file_path
        assert os.path.exists(path)
    thumb = client.get(f"/images/thumbnails/{gallery_id}/{created.json['id']}?size=xlarge")
    assert thumb.status_code == 200 and thumb.mimetype == 'image/jpeg'

    assert client.delete(f"/api/admin/images/{created.json['id']}").status_code == 200
    assert not os.path.exists(path)


def test_quota_blocks_uploads(app, client):
    with app.app_context():
        org = Organization.query.one()
        org.storage_quota_mb = 1
        owner = make_admin('owner', org)
        db.session.add(Image(gallery_id=make_gallery(org, owner, 'Full').id, filename='x.jpg', original_filename='x.jpg',
                             file_size=1024 * 1024, width=1, height=1, file_path='/nope', uploaded_by=owner.id))
        db.session.commit()
        gallery_id = Image.query.one().gallery_id
    login(client, 'owner')
    response = _upload(client, gallery_id, 'b.jpg')
    assert response.status_code == 413
