"""What search engines and link previews see for an organization's site.

The public site is a single page app, so crawlers and chat apps that fetch a
link never run its JavaScript. nginx asks `head_tags` (through an SSI include
in index.html) for the title, description, Open Graph tags and icons of the
requested path, and serves robots.txt and sitemap.xml from here as well.

Only public information is ever emitted: private galleries get the site's
generic tags and are marked noindex, so a shared client link reveals nothing.
"""
import re
from urllib.parse import urlsplit
from xml.sax.saxutils import escape as xml_escape

from flask import current_app, request
from markupsafe import escape

from app.models import Gallery, Organization
from app.services import legal_templates
from app.services.org_settings import resolve_settings
from app.services.site_icons import APPLE_TOUCH_SIZE, icon_urls, theme_colors
from app.services.tenancy import asset_url, default_org, _org_for_host

DESCRIPTION_LIMIT = 160
ORG_PREFIX = re.compile(r'^/o/([a-z0-9-]+)(/.*)?$')
GALLERY_PATH = re.compile(r'^/gallery/([^/]+)/?$')


# -- URLs ---------------------------------------------------------------------

def site_base_url(org):
    """Canonical absolute URL of an organization's site, without trailing slash."""
    primary = org.primary_domain
    if primary:
        return f'https://{primary.domain}'
    root = current_app.config['PUBLIC_BASE_URL'].rstrip('/')
    return root if org.is_default else f'{root}/o/{org.slug}'


def _origin(url):
    parts = urlsplit(url)
    return f'{parts.scheme}://{parts.netloc}'


def manifest_url(org):
    return f'/api/seo/manifest.webmanifest?org={org.slug}'


def _served_at_root(org):
    """Whether this request's host serves the organization without /o/<slug>."""
    host_org = _org_for_host(request.host)
    return (host_org or default_org()) == org


# -- legal pages ---------------------------------------------------------------

def legal_payload(org, settings):
    values = legal_templates.placeholders(org, site_base_url(org))
    payload = {}
    for doc in legal_templates.DOCS:
        entry = settings['legal'][doc]
        enabled = entry['enabled'] and (entry['template'] != legal_templates.CUSTOM or bool(entry['custom_body']))
        payload[doc] = {
            'enabled': enabled,
            'title': legal_templates.TITLES[doc],
            'updated': entry['updated'] or None,
            'body': legal_templates.resolve_document(doc, entry, values) if enabled else '',
        }
    return payload


# -- per-page metadata -----------------------------------------------------------

def _excerpt(text, limit=DESCRIPTION_LIMIT):
    text = re.sub(r'[#*]+', '', re.sub(r'\s+', ' ', text or '')).strip()
    if len(text) <= limit:
        return text
    return text[:limit - 1].rsplit(' ', 1)[0].rstrip(',.;:') + '\u2026'


def _cover_url(origin, gallery):
    return f'{origin}/images/cover/{gallery.id}?size=large&v={gallery.cover_image_id}'


def _landing_image(org, origin):
    covered = Gallery.query.filter(Gallery.organization_id == org.id, Gallery.is_public.is_(True),
                                   Gallery.password_hash.is_(None), Gallery.cover_image_id.isnot(None))
    gallery = covered.filter(Gallery.is_featured.is_(True)).order_by(Gallery.created_at.desc()).first() \
        or covered.order_by(Gallery.created_at.desc()).first()
    if gallery:
        return _cover_url(origin, gallery), gallery.name
    for kind in ('portrait', 'logo'):
        url = asset_url(org, kind)
        if url and not (getattr(org, f'{kind}_filename') or '').endswith('.svg'):
            return f'{origin}{url}', org.name
    return None, None


def _landing_meta(org, settings, origin):
    banner, about = settings['banner'], settings['about']
    description = banner['subheading'] or org.tagline or _excerpt(about['body']) \
        or f'Photography and galleries by {org.name}.'
    image, alt = _landing_image(org, origin)
    return {'title': None, 'description': _excerpt(description), 'image': image, 'image_alt': alt}


def _gallery_meta(org, slug, origin):
    gallery = Gallery.query.filter_by(organization_id=org.id, slug=slug).first()
    if gallery is None or not gallery.is_public:
        # Unknown or private: say nothing about it.
        return {'title': None, 'noindex': True}
    photos = gallery.images.filter_by(is_hidden=False).count()
    count = f"{photos} {'photo' if photos == 1 else 'photos'}" if photos else 'A photo gallery'
    description = _excerpt(gallery.description) or \
        f'{count} by {org.name}' + (f' \u00b7 {gallery.category}' if gallery.category else '')
    locked = bool(gallery.password_hash)
    show_cover = gallery.cover_image_id and (not locked or gallery.lock_cover)
    return {'title': gallery.name, 'description': description, 'type': 'article', 'noindex': locked,
            'image': _cover_url(origin, gallery) if show_cover else None, 'image_alt': gallery.name}


def _legal_meta(org, settings, doc):
    entry = legal_payload(org, settings)[doc]
    if not entry['enabled']:
        return {'title': 'Page not found', 'noindex': True}
    return {'title': entry['title'], 'description': f"{entry['title']} for {org.name}."}


def page_meta(org, path):
    """Title, description and image for one path of the site (path without /o/<slug>)."""
    settings = resolve_settings(org.settings)
    origin = _origin(site_base_url(org))
    path = path.rstrip('/') or '/'
    gallery = GALLERY_PATH.match(path)
    if path == '/':
        meta = _landing_meta(org, settings, origin)
    elif gallery:
        meta = _gallery_meta(org, gallery.group(1), origin)
    elif path in ('/privacy', '/terms'):
        meta = _legal_meta(org, settings, path[1:])
    elif path == '/thank-you':
        meta = {'title': 'Thank you', 'noindex': True}
    else:
        meta = {'title': 'Page not found', 'noindex': True}
    meta.setdefault('image', None)
    return meta


# -- head tags -----------------------------------------------------------------

def split_request_path(raw):
    """(organization slug or None, path, admin?) from the original request URI."""
    path = urlsplit(raw or '/').path or '/'
    match = ORG_PREFIX.match(path)
    if match:
        return match.group(1), match.group(2) or '/', False
    return None, path, path == '/admin' or path.startswith('/admin/')


def resolve_org(slug):
    if slug:
        return Organization.query.filter_by(slug=slug.lower()).first()
    return _org_for_host(request.host) or default_org()


def _tag(name, content, attr='name'):
    return f'<meta {attr}="{escape(name)}" content="{escape(content)}">'


def _icon_links(org):
    icons = icon_urls(org)
    return [
        f'<link rel="icon" type="image/png" sizes="32x32" href="{icons["32"]}">',
        f'<link rel="icon" type="image/png" sizes="192x192" href="{icons["192"]}">',
        f'<link rel="apple-touch-icon" sizes="{APPLE_TOUCH_SIZE}x{APPLE_TOUCH_SIZE}" '
        f'href="{icons[str(APPLE_TOUCH_SIZE)]}">',
        f'<link rel="manifest" href="{escape(manifest_url(org))}">',
        _tag('theme-color', theme_colors(org)[0]),
    ]


def _social_tags(org, meta, title, url):
    site_title = resolve_settings(org.settings)['site_title'] or org.name
    tags = [
        _tag('og:type', meta.get('type', 'website'), 'property'),
        _tag('og:site_name', site_title, 'property'),
        _tag('og:title', meta.get('title') or site_title, 'property'),
        _tag('og:url', url, 'property'),
        _tag('twitter:card', 'summary_large_image' if meta['image'] else 'summary'),
        _tag('twitter:title', title),
    ]
    if meta.get('description'):
        tags += [_tag('og:description', meta['description'], 'property'),
                 _tag('twitter:description', meta['description'])]
    if meta['image']:
        tags += [_tag('og:image', meta['image'], 'property'), _tag('twitter:image', meta['image'])]
        if meta.get('image_alt'):
            tags += [_tag('og:image:alt', meta['image_alt'], 'property'), _tag('twitter:image:alt', meta['image_alt'])]
    return tags


def _generic_head(title):
    return '\n'.join([f'<title>{escape(title)}</title>', _tag('robots', 'noindex, nofollow')])


def head_tags(raw_path):
    """HTML for the <head> of the page at `raw_path` (the original request URI)."""
    slug, path, admin = split_request_path(raw_path)
    org = resolve_org(slug)
    if org is None or not org.is_active:
        return _generic_head(org.name if org else 'Site not found')
    if admin:
        return '\n'.join([_generic_head(f'Admin | {org.name}')] + _icon_links(org))
    meta = page_meta(org, path)
    site_title = resolve_settings(org.settings)['site_title'] or org.name
    title = f"{meta['title']} | {site_title}" if meta.get('title') else site_title
    url = site_base_url(org) + ('' if path.rstrip('/') == '' else path.rstrip('/'))
    tags = [f'<title>{escape(title)}</title>']
    if meta.get('description'):
        tags.append(_tag('description', meta['description']))
    tags.append(_tag('robots', 'noindex, nofollow') if meta.get('noindex') else f'<link rel="canonical" href="{escape(url)}">')
    return '\n'.join(tags + _social_tags(org, meta, title, url) + _icon_links(org))


# -- robots, sitemap, manifest -------------------------------------------------

def robots_txt(org):
    if org is None or not org.is_active:
        return 'User-agent: *\nDisallow: /\n'
    origin = _origin(site_base_url(org))
    return ('User-agent: *\nDisallow: /admin\nDisallow: /api/\nAllow: /api/org-assets/\n\n'
            f'Sitemap: {origin}/sitemap.xml\n')


def _sitemap_entries(org):
    base = site_base_url(org)
    yield f'{base}/', org.updated_at
    galleries = Gallery.query.filter(Gallery.organization_id == org.id, Gallery.is_public.is_(True),
                                     Gallery.password_hash.is_(None)).order_by(Gallery.created_at.desc())
    for gallery in galleries:
        yield f'{base}/gallery/{gallery.slug}', gallery.updated_at
    legal = legal_payload(org, resolve_settings(org.settings))
    for doc in legal_templates.DOCS:
        if legal[doc]['enabled']:
            yield f'{base}/{doc}', None


def sitemap_xml(org):
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    if org is not None and org.is_active:
        for url, modified in _sitemap_entries(org):
            lastmod = f'<lastmod>{modified.date().isoformat()}</lastmod>' if modified else ''
            lines.append(f'  <url><loc>{xml_escape(url)}</loc>{lastmod}</url>')
    lines.append('</urlset>')
    return '\n'.join(lines) + '\n'


def manifest(org):
    settings = resolve_settings(org.settings)
    background, _ = theme_colors(org)
    start = '/' if _served_at_root(org) else f'/o/{org.slug}/'
    icons = icon_urls(org)
    return {
        'name': settings['site_title'] or org.name,
        'short_name': org.name[:24],
        'description': org.tagline or f'Photography by {org.name}',
        'start_url': start,
        'scope': start,
        'display': 'minimal-ui',
        'background_color': background,
        'theme_color': background,
        'icons': [{'src': icons[str(size)], 'sizes': f'{size}x{size}', 'type': 'image/png', 'purpose': 'any'}
                  for size in (192, 512)],
    }
