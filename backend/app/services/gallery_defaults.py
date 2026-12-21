"""Organization-level default settings for galleries created by the Drive sync.

Stored on Organization.drive_gallery_defaults (JSON; a default password is kept
only as its bcrypt hash). `clean_defaults` keeps
only known keys with valid values; `apply_defaults` sets them on a new gallery.
"""

from app import bcrypt
from app.services.org_settings import THEMES
from app.services.gallery_access import new_share_token

ASPECT_RATIOS = ('1x1', '4x5', '5x4', '9x16', '16x9')
HOVER_ANIMATIONS = ('crossfade', 'flip', 'glitch')
IMAGE_SORTS = ('name_asc', 'name_desc', 'modified_asc', 'modified_desc', 'upload_asc', 'upload_desc')
WATERMARK_POSITIONS = ('top_left', 'top_right', 'center', 'bottom_left', 'bottom_right', 'diagonal_lr', 'diagonal_rl')

DEFAULTS = {
    'is_public': False,
    'password_hash': None,
    'allow_download': True,
    'collect_emails': False,
    'watermark_enabled': False,
    'watermark_text': '',
    'watermark_position': 'bottom_right',
    'watermark_opacity': 30,
    'proofing_enabled': False,
    'proofing_limit': None,
    'create_share_link': False,
    'image_sort': 'name_asc',
    'thumbnail_aspect_ratio': '4x5',
    'hover_animation': 'crossfade',
    'display_theme': None,
    'category': '',
}
BOOLEANS = ('is_public', 'allow_download', 'collect_emails', 'watermark_enabled', 'proofing_enabled',
            'create_share_link')
CHOICES = {'watermark_position': WATERMARK_POSITIONS, 'image_sort': IMAGE_SORTS,
           'thumbnail_aspect_ratio': ASPECT_RATIOS, 'hover_animation': HOVER_ANIMATIONS}


def _clean_number(value, low, high):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return max(low, min(high, int(value)))


def clean_defaults(data, current=None):
    """Merge `data` over the stored defaults, dropping unknown keys and bad values."""
    result = resolve_defaults(current)
    data = data if isinstance(data, dict) else {}
    for key in BOOLEANS:
        if isinstance(data.get(key), bool):
            result[key] = data[key]
    for key, options in CHOICES.items():
        if data.get(key) in options:
            result[key] = data[key]
    if data.get('password'):
        result['password_hash'] = bcrypt.generate_password_hash(str(data['password'])[:200]).decode('utf-8')
    elif data.get('clear_password'):
        result['password_hash'] = None
    for key, limit in (('watermark_text', 200), ('category', 100)):
        if key in data:
            result[key] = str(data[key] or '').strip()[:limit]
    if 'display_theme' in data:
        result['display_theme'] = data['display_theme'] if data['display_theme'] in THEMES else None
    if 'watermark_opacity' in data:
        result['watermark_opacity'] = _clean_number(data['watermark_opacity'], 5, 100) or 30
    if 'proofing_limit' in data:
        limit = _clean_number(data['proofing_limit'], 1, 10000)
        result['proofing_limit'] = limit
    return result


def resolve_defaults(stored):
    stored = stored if isinstance(stored, dict) else {}
    return {key: stored.get(key, value) for key, value in DEFAULTS.items()}


def public_defaults(stored):
    """Defaults for the admin UI: the password itself is never sent back."""
    resolved = resolve_defaults(stored)
    return {**{k: v for k, v in resolved.items() if k != 'password_hash'}, 'has_password': bool(resolved['password_hash'])}


def apply_defaults(gallery, stored):
    d = resolve_defaults(stored)
    for key in ('is_public', 'allow_download', 'collect_emails', 'watermark_enabled', 'watermark_position',
                'watermark_opacity', 'proofing_enabled', 'proofing_limit', 'image_sort', 'thumbnail_aspect_ratio',
                'hover_animation', 'display_theme'):
        setattr(gallery, key, d[key])
    gallery.watermark_position_thumbnail = d['watermark_position']
    gallery.watermark_text = d['watermark_text'] or None
    gallery.category = d['category'] or None
    gallery.password_hash = d['password_hash']
    if d['create_share_link']:
        gallery.share_token = new_share_token()
