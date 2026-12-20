"""Upload processing for organization logos, favicons and portraits."""
import os
from datetime import datetime
from PIL import Image as PILImage
from app.services.image_processor import upright

from app.services.site_icons import SOURCE_NAME, clear_icons, save_favicon_source
from app.services.tenancy import org_asset_dir, org_asset_path

RASTER_EXTENSIONS = ('png', 'jpg', 'jpeg', 'webp')
ALLOWED = {
    'logo': RASTER_EXTENSIONS + ('svg',),
    'favicon': ('png', 'jpg', 'jpeg', 'ico'),
    'portrait': RASTER_EXTENSIONS,
}
LOGO_MAX = (1200, 600)
PORTRAIT_MAX = (1600, 1600)
FAVICON_SIZES = [(16, 16), (32, 32), (48, 48), (64, 64)]


class AssetError(ValueError):
    pass


def _extension(filename):
    return filename.rsplit('.', 1)[-1].lower() if '.' in filename else ''


def _save_logo(file, ext, directory):
    if ext == 'svg':
        file.save(os.path.join(directory, 'logo.svg'))
        return 'logo.svg'
    img = upright(PILImage.open(file.stream))
    img.thumbnail(LOGO_MAX, PILImage.Resampling.LANCZOS)
    # PNG keeps transparency, which most logos rely on.
    img.convert('RGBA').save(os.path.join(directory, 'logo.png'), 'PNG', optimize=True)
    return 'logo.png'


def _save_favicon(file, ext, directory):
    path = os.path.join(directory, 'favicon.ico')
    if ext == 'ico':
        file.save(path)
        save_favicon_source(PILImage.open(path), directory)
    else:
        image = PILImage.open(file.stream)
        image.convert('RGBA').save(path, format='ICO', sizes=FAVICON_SIZES)
        save_favicon_source(image, directory)
    return 'favicon.ico'


def _save_portrait(file, ext, directory):
    img = upright(PILImage.open(file.stream)).convert('RGB')
    img.thumbnail(PORTRAIT_MAX, PILImage.Resampling.LANCZOS)
    img.save(os.path.join(directory, 'portrait.jpg'), 'JPEG', quality=88, optimize=True)
    return 'portrait.jpg'


SAVERS = {'logo': _save_logo, 'favicon': _save_favicon, 'portrait': _save_portrait}


def save_asset(org, kind, file):
    """Store an uploaded asset and point the organization at it (caller commits)."""
    if not file or not file.filename:
        raise AssetError('No file selected')
    ext = _extension(file.filename)
    if ext not in ALLOWED[kind]:
        raise AssetError(f"File must be one of: {', '.join(ALLOWED[kind]).upper()}")

    directory = org_asset_dir(org.id)
    os.makedirs(directory, exist_ok=True)
    remove_asset(org, kind)
    setattr(org, f'{kind}_filename', SAVERS[kind](file, ext, directory))
    org.updated_at = datetime.utcnow()


def remove_asset(org, kind):
    path = org_asset_path(org, kind)
    if path and os.path.exists(path):
        os.remove(path)
    if kind == 'favicon':
        source = os.path.join(org_asset_dir(org.id), SOURCE_NAME)
        if os.path.exists(source):
            os.remove(source)
    # Home screen icons are rendered from the favicon or the logo.
    if kind in ('favicon', 'logo'):
        clear_icons(org.id)
    setattr(org, f'{kind}_filename', None)
    org.updated_at = datetime.utcnow()
