"""Themed HTML + text rendering for notification emails.

Emails for an organization use that organization's site theme (mirrored
from frontend/src/site/themes.js) and accent color, so a studio's mail
looks like its site. Fonts degrade to email-safe stacks: Gmail and Outlook
ignore web fonts, Apple Mail and iOS load them.
"""
from flask import current_app, render_template

from app.services.tenancy import asset_url

_SANS = "'Inter', 'Segoe UI', Helvetica, Arial, sans-serif"

EMAIL_THEMES = {
    'neon': dict(bg='#0a0a0f', card='#12121a', text='#e6e6eb', muted='#9ca3af', accent='#00d9d9', border='#1f2a33',
                 heading_font="'Space Grotesk', 'Segoe UI', Helvetica, Arial, sans-serif", body_font=_SANS,
                 heading_weight=600, heading_transform='none', heading_tracking='-0.02em', heading_size=28,
                 radius=14, button_radius=10, glow=True, quote_bg='#0d1117',
                 fonts='Space+Grotesk:wght@500;600&family=Inter:wght@400;600'),
    'editorial': dict(bg='#faf8f5', card='#ffffff', text='#1c1917', muted='#6b6460', accent='#9a3412', border='#e7e2dc',
                      heading_font="'Playfair Display', Georgia, 'Times New Roman', serif", body_font=_SANS,
                      heading_weight=500, heading_transform='none', heading_tracking='-0.01em', heading_size=32,
                      radius=0, button_radius=0, glow=False, quote_bg='#faf8f5',
                      fonts='Playfair+Display:wght@500&family=Inter:wght@400;600'),
    'minimal': dict(bg='#ffffff', card='#ffffff', text='#111111', muted='#737373', accent='#111111', border='#e5e5e5',
                    heading_font=_SANS, body_font=_SANS, heading_weight=600, heading_transform='none',
                    heading_tracking='-0.03em', heading_size=28, radius=4, button_radius=4, glow=False,
                    quote_bg='#fafafa', fonts='Inter:wght@400;600'),
    'cinema': dict(bg='#050505', card='#0f0f0f', text='#f5f5f4', muted='#a3a3a3', accent='#e5b25d', border='#262626',
                   heading_font="'Bebas Neue', Impact, 'Arial Narrow', sans-serif", body_font=_SANS,
                   heading_weight=400, heading_transform='uppercase', heading_tracking='0.04em', heading_size=40,
                   radius=0, button_radius=0, glow=False, quote_bg='#141414',
                   fonts='Bebas+Neue&family=Inter:wght@400;600'),
    'atelier': dict(bg='#f3ede4', card='#fbf8f3', text='#3b2f2a', muted='#7d6e63', accent='#8b5e3c', border='#e6dccd',
                    heading_font="'Cormorant Garamond', Garamond, Georgia, serif", body_font=_SANS,
                    heading_weight=500, heading_transform='none', heading_tracking='0', heading_size=34,
                    radius=16, button_radius=999, glow=False, quote_bg='#f6f0e7',
                    fonts='Cormorant+Garamond:wght@500&family=Inter:wght@400;600'),
    'noir': dict(bg='#0b0b0c', card='#141416', text='#ecebe8', muted='#9a9792', accent='#efeae1', border='#26262a',
                 heading_font="'Playfair Display', Georgia, 'Times New Roman', serif", body_font=_SANS,
                 heading_weight=500, heading_transform='none', heading_tracking='-0.01em', heading_size=32,
                 radius=0, button_radius=0, glow=False, quote_bg='#101012',
                 fonts='Playfair+Display:wght@500&family=Inter:wght@400;600'),
    'midnight': dict(bg='#0a0f1e', card='#111a2e', text='#e7ecf7', muted='#8c98b3', accent='#8aa4ff', border='#1f2a44',
                     heading_font="'Space Grotesk', 'Segoe UI', Helvetica, Arial, sans-serif", body_font=_SANS,
                     heading_weight=600, heading_transform='none', heading_tracking='-0.025em', heading_size=28,
                     radius=14, button_radius=10, glow=False, quote_bg='#0d1426',
                     fonts='Space+Grotesk:wght@500;600&family=Inter:wght@400;600'),
    'ember': dict(bg='#14100d', card='#1d1713', text='#f2e8dd', muted='#a8998b', accent='#f08a4b', border='#33281f',
                  heading_font="'Fraunces', Georgia, 'Times New Roman', serif", body_font=_SANS,
                  heading_weight=500, heading_transform='none', heading_tracking='-0.01em', heading_size=32,
                  radius=16, button_radius=999, glow=False, quote_bg='#18120f',
                  fonts='Fraunces:wght@500&family=Inter:wght@400;600'),
    # Platform mail (no organization context): calm, product-neutral.
    'platform': dict(bg='#f4f5f7', card='#ffffff', text='#111827', muted='#6b7280', accent='#0e7490', border='#e5e7eb',
                     heading_font=_SANS, body_font=_SANS, heading_weight=650, heading_transform='none',
                     heading_tracking='-0.02em', heading_size=26, radius=12, button_radius=8, glow=False,
                     quote_bg='#f9fafb', fonts='Inter:wght@400;600;700'),
}


def _readable_on(hex_color):
    """Black or white text, whichever contrasts better with the color."""
    r, g, b = (int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5))
    channel = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    luminance = 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
    return '#0a0a0a' if luminance > 0.4 else '#ffffff'


def theme_for(org):
    if org is None:
        theme = dict(EMAIL_THEMES['platform'])
    else:
        theme = dict(EMAIL_THEMES.get(org.theme, EMAIL_THEMES['neon']))
        if org.accent_color:
            theme['accent'] = org.accent_color
    theme['button_text'] = _readable_on(theme['accent'])
    return theme


def site_base_url(org):
    """Where an organization's site (and admin) is reached, as an absolute URL."""
    if org is not None and org.primary_domain:
        return f'https://{org.primary_domain.domain}'
    return current_app.config['PUBLIC_BASE_URL'].rstrip('/')


def public_site_link(org, path='/'):
    prefix = '' if org.primary_domain else f'/o/{org.slug}'
    return f'{site_base_url(org)}{prefix}{path}'


def admin_link(org, path=''):
    return f'{site_base_url(org)}/admin{path}'


def absolute(org, url):
    return f'{site_base_url(org)}{url}' if url and url.startswith('/') else url


def render_email(content, org=None):
    """content: subject, heading, plus optional preheader, eyebrow, paragraphs,
    quote, details [(label, value)], images [url], button {label, url},
    footnote. Returns a message dict ready for the mail transport (minus 'to')."""
    theme = theme_for(org)
    brand = {
        'name': org.name if org else current_app.config['MAIL_FROM_NAME'],
        'logo': absolute(org, asset_url(org, 'logo')) if org else None,
        'url': public_site_link(org) if org else current_app.config['PUBLIC_BASE_URL'],
    }
    context = {'c': content, 't': theme, 'brand': brand}
    return {
        'subject': content['subject'],
        'html': render_template('email/notification.html', **context),
        'text': render_template('email/notification.txt', **context),
        'from_name': brand['name'],
    }
