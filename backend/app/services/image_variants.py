"""Derived image files (thumbnails, watermarked copies), shared by the image
endpoints and the background worker. Each ensure_* returns the file path,
creating it if needed."""
import os

from flask import current_app

from app.services.image_processor import generate_thumbnail, apply_watermark, EAGER_SIZES, THUMBNAIL_SIZES


def watermark_kwargs(gallery, position_override=None, is_thumbnail=False):
    return dict(
        text=gallery.watermark_text or gallery.name,
        opacity=gallery.watermark_opacity,
        position=position_override or gallery.watermark_position,
        color=gallery.watermark_color,
        font_name=gallery.watermark_font,
        font_size=gallery.watermark_font_size,
        watermark_type=gallery.watermark_type,
        watermark_image_path=gallery.watermark_image_path,
        repeat=gallery.watermark_repeat,
        spacing=gallery.watermark_spacing,
        grid_angle=gallery.watermark_grid_angle,
        quality=gallery.watermark_quality,
        is_thumbnail=is_thumbnail,
    )


def derived_paths(gallery_dir, image):
    """Every cached thumbnail and watermarked copy an image may have."""
    name, ext = os.path.splitext(image.filename)
    paths = [os.path.join(gallery_dir, 'watermarked', image.filename)]
    for size in THUMBNAIL_SIZES:
        paths.append(os.path.join(gallery_dir, 'thumbnails', f'{name}_{size}{ext}'))
        paths.append(os.path.join(gallery_dir, 'watermarked_thumbnails', f'{name}_{size}{ext}'))
    return paths


def _gallery_dir(gallery, sub):
    path = os.path.join(current_app.config['GALLERY_DATA_PATH'], str(gallery.id), sub)
    os.makedirs(path, exist_ok=True)
    return path


def ensure_thumbnail(image, size):
    gallery = image.gallery
    return generate_thumbnail(image.file_path, _gallery_dir(gallery, 'thumbnails'), size, gallery.thumbnail_quality)


def ensure_watermarked_thumbnail(image, size):
    gallery = image.gallery
    thumbnail = ensure_thumbnail(image, size)
    name, ext = os.path.splitext(image.filename)
    path = os.path.join(_gallery_dir(gallery, 'watermarked_thumbnails'), f'{name}_{size}{ext}')
    if not os.path.exists(path):
        apply_watermark(thumbnail, path, **watermark_kwargs(gallery, gallery.watermark_position_thumbnail,
                                                             is_thumbnail=True))
    return path


def ensure_watermarked_full(image):
    gallery = image.gallery
    path = os.path.join(_gallery_dir(gallery, 'watermarked'), image.filename)
    if not os.path.exists(path):
        apply_watermark(image.file_path, path, **watermark_kwargs(gallery))
    return path


def process_steps(image):
    """Work to pre-render after an upload, as (label, callable) pairs."""
    steps = [(f'{size} thumbnail', lambda s=size: ensure_thumbnail(image, s)) for size in EAGER_SIZES]
    if image.gallery.watermark_enabled:
        steps += [(f'watermarked {size} thumbnail', lambda s=size: ensure_watermarked_thumbnail(image, s))
                  for size in ('medium', 'large')]
        if not image.gallery.thumbnail_only:
            steps.append(('watermarked full image', lambda: ensure_watermarked_full(image)))
    return steps
