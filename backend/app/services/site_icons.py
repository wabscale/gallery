"""Square PNG icons for browsers, home screens and the web app manifest.

Rendered on first request from the best source an organization has (an
uploaded favicon at full resolution, the favicon ICO, then the logo) and
cached on disk per version. Organizations without any image get a monogram
in their theme colors, so every site has a complete icon set.
"""
import os
import shutil

from PIL import Image as PILImage, ImageDraw, ImageFont

from app.services.tenancy import org_asset_dir

ICON_SIZES = (32, 180, 192, 512)
APPLE_TOUCH_SIZE = 180
SOURCE_NAME = 'favicon-source.png'
SOURCE_MAX = 512
FONT_PATH = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

# (background, accent) per site theme; mirrors frontend/src/site/themes.js.
THEME_COLORS = {
    'neon': ('#0a0a0f', '#00d9d9'),
    'editorial': ('#faf8f5', '#9a3412'),
    'minimal': ('#ffffff', '#111111'),
    'cinema': ('#050505', '#e5b25d'),
    'atelier': ('#f3ede4', '#8b5e3c'),
    'noir': ('#0b0b0c', '#efeae1'),
    'midnight': ('#0a0f1e', '#8aa4ff'),
    'ember': ('#14100d', '#f08a4b'),
}


def theme_colors(org):
    background, accent = THEME_COLORS.get(org.theme, THEME_COLORS['neon'])
    return background, org.accent_color or accent


def icons_dir(org_id):
    return os.path.join(org_asset_dir(org_id), 'icons')


def clear_icons(org_id):
    shutil.rmtree(icons_dir(org_id), ignore_errors=True)


def icon_version(org):
    return int(org.updated_at.timestamp()) if org.updated_at else 0


def icon_urls(org):
    version = icon_version(org)
    return {str(size): f'/api/org-assets/{org.id}/icons/{size}.png?v={version}' for size in ICON_SIZES}


def _source_image(org):
    directory = org_asset_dir(org.id)
    candidates = [os.path.join(directory, SOURCE_NAME)]
    if org.favicon_filename:
        candidates.append(os.path.join(directory, org.favicon_filename))
    if org.logo_filename and not org.logo_filename.endswith('.svg'):
        candidates.append(os.path.join(directory, org.logo_filename))
    for path in candidates:
        if os.path.exists(path):
            # ICO files open at their largest embedded size.
            return PILImage.open(path).convert('RGBA')
    return None


def _contain(source, size, padding, background):
    canvas = PILImage.new('RGBA', (size, size), background or (0, 0, 0, 0))
    inner = max(1, round(size * (1 - 2 * padding)))
    image = source.copy()
    image.thumbnail((inner, inner), PILImage.Resampling.LANCZOS)
    if image.width < inner and image.height < inner:
        scale = inner / max(image.width, image.height)
        image = image.resize((max(1, round(image.width * scale)), max(1, round(image.height * scale))),
                             PILImage.Resampling.LANCZOS)
    canvas.alpha_composite(image, ((size - image.width) // 2, (size - image.height) // 2))
    return canvas


def _monogram(org, size):
    background, accent = theme_colors(org)
    canvas = PILImage.new('RGBA', (size, size), background)
    draw = ImageDraw.Draw(canvas)
    radius = round(size * 0.22)
    draw.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=accent)
    letter = (org.name or '?').strip()[:1].upper() or '?'
    try:
        font = ImageFont.truetype(FONT_PATH, round(size * 0.56))
    except OSError:
        font = ImageFont.load_default(size=round(size * 0.56))
    draw.text((size / 2, size / 2), letter, font=font, fill=background, anchor='mm')
    return canvas


def render_icon(org, size):
    source = _source_image(org)
    if source is None:
        return _monogram(org, size)
    # Home screen icons must be opaque, with a little breathing room.
    if size == APPLE_TOUCH_SIZE:
        return _contain(source, size, 0.12, theme_colors(org)[0])
    is_wide = source.width > source.height * 1.15
    return _contain(source, size, 0.06 if is_wide else 0, None)


def icon_path(org, size):
    """Path of a cached icon, rendering it first if needed."""
    directory = icons_dir(org.id)
    path = os.path.join(directory, f'{size}-{icon_version(org)}.png')
    if not os.path.exists(path):
        os.makedirs(directory, exist_ok=True)
        temp = f'{path}.{os.getpid()}.tmp'
        render_icon(org, size).save(temp, 'PNG', optimize=True)
        os.replace(temp, path)
    return path


def save_favicon_source(image, directory):
    """Keep a high resolution copy of an uploaded favicon for large icons."""
    source = image.convert('RGBA')
    source.thumbnail((SOURCE_MAX, SOURCE_MAX), PILImage.Resampling.LANCZOS)
    source.save(os.path.join(directory, SOURCE_NAME), 'PNG', optimize=True)
