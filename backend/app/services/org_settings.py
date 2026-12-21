"""Per-organization site configuration.

Identity fields (name, theme, logo, ...) live in columns on Organization. The
richer, more fluid configuration for the public site (landing banner, section
order, portfolio content, social links) lives in Organization.settings as
JSON. Everything stored there passes through `clean_settings`, which drops
unknown keys and coerces values, so the frontend can always rely on the shape
returned by `resolve_settings`.
"""
import copy
import re
from datetime import date

from app.services.legal_templates import DOCS as LEGAL_DOCS, DEFAULT_TEMPLATE as LEGAL_DEFAULTS, template_choices

THEMES = ('neon', 'editorial', 'minimal', 'cinema', 'atelier', 'noir', 'midnight', 'ember')
ASPECT_RATIOS = ('1x1', '4x5', '5x4', '9x16', '16x9')
BANNER_STYLES = ('slideshow', 'kenburns', 'split', 'mosaic')
BANNER_SOURCES = ('covers', 'featured', 'selected')
BANNER_HEIGHTS = ('full', 'large', 'medium')
# How much banner photos slowly zoom (Ken Burns, Split and Mosaic styles).
BANNER_ZOOMS = ('off', 'subtle', 'standard')
SECTION_IDS = ('featured', 'galleries', 'about', 'services', 'testimonials', 'contact')
SOCIAL_KEYS = ('instagram', 'facebook', 'tiktok', 'youtube', 'x', 'linkedin', 'vimeo', 'website')
HEX_COLOR = re.compile(r'^#[0-9a-fA-F]{6}$')

MAX_SERVICES = 12
MAX_TESTIMONIALS = 12

DEFAULT_SETTINGS = {
    'site_title': '',
    'card_aspect_ratio': '4x5',
    'galleries_heading': 'Galleries',
    'show_categories': True,
    'footer_text': '',
    'banner': {
        'enabled': True,
        'style': 'slideshow',
        'source': 'covers',
        'gallery_ids': [],
        'interval': 6,
        'zoom': 'standard',
        'height': 'large',
        'heading': '',
        'subheading': '',
        'show_captions': True,
        'show_logo': True,
        'overlay': 45,
        'cta_label': 'View galleries',
    },
    'sections': [{'id': sid, 'enabled': sid in ('featured', 'galleries')} for sid in SECTION_IDS],
    'about': {'heading': 'About', 'body': '', 'location': '', 'show_portrait': True},
    'services': [],
    'testimonials': [],
    'contact': {
        'enabled': False,
        'heading': 'Get in touch',
        'blurb': '',
        'show_email': True,
        'ask_event_date': False,
    },
    'social': {key: '' for key in SOCIAL_KEYS},
    'emails': {'contact_auto_reply': True, 'proofing_receipt': True},
    # Privacy policy and terms pages: a sample template or custom text.
    # `updated` is the date the published content last changed.
    'legal': {doc: {'enabled': True, 'template': LEGAL_DEFAULTS[doc], 'custom_body': '', 'updated': ''}
              for doc in LEGAL_DOCS},
}
MAX_LEGAL_BODY = 30000


def _text(value, limit):
    if value is None:
        return ''
    return str(value).strip()[:limit]


def _choice(value, options, default):
    return value if value in options else default


def _bool(value, default):
    return value if isinstance(value, bool) else default


def _int(value, low, high, default):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return default
    return max(low, min(high, int(value)))


def _clean_banner(raw, base):
    raw = raw if isinstance(raw, dict) else {}
    ids = raw.get('gallery_ids', base['gallery_ids'])
    return {
        'enabled': _bool(raw.get('enabled'), base['enabled']),
        'style': _choice(raw.get('style'), BANNER_STYLES, base['style']),
        'source': _choice(raw.get('source'), BANNER_SOURCES, base['source']),
        'gallery_ids': [int(i) for i in ids if isinstance(i, int) and not isinstance(i, bool)][:24]
        if isinstance(ids, list) else base['gallery_ids'],
        'interval': _int(raw.get('interval'), 3, 20, base['interval']),
        'zoom': _choice(raw.get('zoom'), BANNER_ZOOMS, base['zoom']),
        'height': _choice(raw.get('height'), BANNER_HEIGHTS, base['height']),
        'heading': _text(raw.get('heading', base['heading']), 200),
        'subheading': _text(raw.get('subheading', base['subheading']), 300),
        'show_captions': _bool(raw.get('show_captions'), base['show_captions']),
        'show_logo': _bool(raw.get('show_logo'), base['show_logo']),
        'overlay': _int(raw.get('overlay'), 0, 90, base['overlay']),
        'cta_label': _text(raw.get('cta_label', base['cta_label']), 60),
    }


def _clean_sections(raw, base):
    if not isinstance(raw, list):
        return base
    seen, sections = set(), []
    for item in raw:
        sid = item.get('id') if isinstance(item, dict) else None
        if sid in SECTION_IDS and sid not in seen:
            seen.add(sid)
            sections.append({'id': sid, 'enabled': _bool(item.get('enabled'), False)})
    # Sections added in later versions are appended, disabled, so old
    # configurations keep rendering the way they did.
    sections.extend({'id': sid, 'enabled': False} for sid in SECTION_IDS if sid not in seen)
    return sections


def _clean_list(raw, base, fields, limit):
    if not isinstance(raw, list):
        return base
    items = []
    for item in raw[:limit]:
        if not isinstance(item, dict):
            continue
        cleaned = {key: _text(item.get(key), size) for key, size in fields.items()}
        if any(cleaned.values()):
            items.append(cleaned)
    return items


def _clean_section_dict(raw, base, text_limits):
    raw = raw if isinstance(raw, dict) else {}
    cleaned = {}
    for key, default in base.items():
        if isinstance(default, bool):
            cleaned[key] = _bool(raw.get(key), default)
        else:
            cleaned[key] = _text(raw.get(key, default), text_limits.get(key, 200))
    return cleaned


def _clean_legal(raw, base):
    raw = raw if isinstance(raw, dict) else {}
    legal = {}
    for doc in LEGAL_DOCS:
        before = base[doc]
        item = raw.get(doc) if isinstance(raw.get(doc), dict) else {}
        cleaned = {
            'enabled': _bool(item.get('enabled'), before['enabled']),
            'template': _choice(item.get('template'), template_choices(doc), before['template']),
            'custom_body': str(item.get('custom_body', before['custom_body']) or '').strip()[:MAX_LEGAL_BODY],
        }
        changed = any(cleaned[key] != before[key] for key in cleaned)
        cleaned['updated'] = date.today().isoformat() if changed else before['updated']
        legal[doc] = cleaned
    return legal


def clean_settings(raw, current=None):
    """Merge a (possibly partial) settings payload onto the current settings."""
    base = resolve_settings(current)
    raw = raw if isinstance(raw, dict) else {}
    return {
        'site_title': _text(raw.get('site_title', base['site_title']), 120),
        'card_aspect_ratio': _choice(raw.get('card_aspect_ratio'), ASPECT_RATIOS, base['card_aspect_ratio']),
        'galleries_heading': _text(raw.get('galleries_heading', base['galleries_heading']), 120),
        'show_categories': _bool(raw.get('show_categories'), base['show_categories']),
        'footer_text': _text(raw.get('footer_text', base['footer_text']), 300),
        'banner': _clean_banner(raw.get('banner', base['banner']), base['banner']),
        'sections': _clean_sections(raw.get('sections', base['sections']), base['sections']),
        'about': _clean_section_dict(raw.get('about', base['about']), base['about'], {'body': 5000}),
        'services': _clean_list(raw.get('services', base['services']), base['services'],
                                {'title': 120, 'description': 600, 'price': 60}, MAX_SERVICES),
        'testimonials': _clean_list(raw.get('testimonials', base['testimonials']), base['testimonials'],
                                    {'quote': 800, 'author': 120, 'context': 120}, MAX_TESTIMONIALS),
        'contact': _clean_section_dict(raw.get('contact', base['contact']), base['contact'], {'blurb': 600}),
        'social': {key: _text((raw.get('social') or {}).get(key, base['social'][key]), 200)
                   for key in SOCIAL_KEYS},
        'emails': _clean_section_dict(raw.get('emails', base['emails']), base['emails'], {}),
        'legal': _clean_legal(raw.get('legal', base['legal']), base['legal']),
    }


def resolve_settings(stored):
    """Stored settings layered over the defaults, one level deep."""
    resolved = copy.deepcopy(DEFAULT_SETTINGS)
    if not isinstance(stored, dict):
        return resolved
    for key, value in stored.items():
        if key not in resolved:
            continue
        if isinstance(resolved[key], dict) and isinstance(value, dict):
            resolved[key].update({k: v for k, v in value.items() if k in resolved[key]})
        else:
            resolved[key] = value
    return resolved


def clean_accent(value):
    if value in (None, ''):
        return None
    return value if isinstance(value, str) and HEX_COLOR.match(value) else None


def normalize_domain(value):
    """Lowercase host without scheme, path, port or trailing dot."""
    value = (value or '').strip().lower()
    value = re.sub(r'^[a-z]+://', '', value)
    value = value.split('/', 1)[0].split(':', 1)[0].rstrip('.')
    return value


DOMAIN_PATTERN = re.compile(r'^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$')


def is_valid_domain(value):
    return bool(DOMAIN_PATTERN.match(value))
