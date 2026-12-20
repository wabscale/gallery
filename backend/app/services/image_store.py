"""Adding photos to a gallery from files on disk (used by Drive imports)."""
import os
import shutil
from datetime import datetime

from flask import current_app
from PIL import Image as PILImage, UnidentifiedImageError
from app.services.image_processor import display_size
from sqlalchemy import func
from werkzeug.utils import secure_filename

from app.models import db, Gallery, Image
from app.utils.helpers import generate_unique_filename


class ImageRejected(ValueError):
    pass


def org_usage_bytes(org_id):
    return int(db.session.query(func.coalesce(func.sum(Image.file_size), 0))
               .join(Gallery, Gallery.id == Image.gallery_id).filter(Gallery.organization_id == org_id).scalar())


def quota_left(gallery):
    """Bytes the organization may still store, or None when unlimited."""
    quota_mb = gallery.organization.storage_quota_mb
    return None if not quota_mb else quota_mb * 1024 * 1024 - org_usage_bytes(gallery.organization_id)


def _measure(path):
    try:
        with PILImage.open(path) as img:
            img.verify()
        with PILImage.open(path) as img:
            return display_size(img)
    except (UnidentifiedImageError, OSError) as error:
        raise ImageRejected('Not a readable image') from error


def add_image(gallery, source_path, original_filename, uploader_id, modified_at=None):
    """Move a downloaded file into the gallery and record it. Returns the Image."""
    width, height = _measure(source_path)
    original_filename = secure_filename(original_filename) or 'photo.jpg'
    originals = os.path.join(current_app.config['GALLERY_DATA_PATH'], str(gallery.id), 'originals')
    os.makedirs(originals, exist_ok=True)
    filename = generate_unique_filename(original_filename)
    path = os.path.join(originals, filename)
    shutil.move(source_path, path)
    max_order = db.session.query(func.max(Image.order)).filter_by(gallery_id=gallery.id).scalar() or 0
    image = Image(gallery_id=gallery.id, filename=filename, original_filename=original_filename,
                  file_size=os.path.getsize(path), width=width, height=height, file_path=path,
                  order=max_order + 1, uploaded_by=uploader_id, uploaded_at=datetime.utcnow(),
                  file_modified_at=modified_at or datetime.utcnow())
    db.session.add(image)
    db.session.commit()
    return image


def existing_names(gallery):
    return {name for (name,) in db.session.query(Image.original_filename).filter_by(gallery_id=gallery.id)}
