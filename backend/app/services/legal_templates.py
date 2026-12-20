"""Sample privacy policies and terms for organization sites.

Bodies use a small markdown subset that the public site renders safely:
"## " and "### " headings, "- " bullets, blank-line separated paragraphs and
**bold**. Placeholders in braces are filled per organization; custom text
written by an admin may use the same placeholders.

These are generic starting points, not legal advice.
"""
import re

DOCS = ('privacy', 'terms')
TITLES = {'privacy': 'Privacy policy', 'terms': 'Terms of use'}
CUSTOM = 'custom'

_COOKIES = """## Cookies

This site does not use advertising or tracking cookies, so there is no cookie banner. It only sets strictly necessary cookies:

- **Gallery access**: remembers that you unlocked a password protected or private gallery, so you are not asked again on every page.
- **Proofing session**: when you pick favorites in a client gallery, keeps your selection linked to your browser until you submit it.

Visitor statistics are counted without cookies. Each visit is recorded with a one-way hash of your IP address and browser that changes every day, so we can count unique visitors without being able to recognise or follow you."""

PRIVACY = {
    'standard': {
        'label': 'Standard photographer',
        'description': 'Covers the contact form, client galleries, proofing, cookies and your rights. A good default.',
        'body': """{org_name} ("we", "us") runs this website to show our photography and to deliver galleries to our clients. This policy explains what personal information we collect through the site and how we use it.

## Information we collect

- **Contact form**: your name, email address, and anything else you choose to share such as a phone number, event date and message. We also keep the IP address the message was sent from, to help stop spam.
- **Gallery access**: some galleries ask for your email address before you can view them. We record that address, when you viewed or downloaded photos, and your IP address.
- **Client proofing**: when you pick favorites in a client gallery we keep your name, email address, your selected photos and any notes you add.
- **Photographs**: galleries may contain photographs of you that we took as part of our work for you or our client.

## How we use it

We use this information to reply to your enquiries, deliver and protect client galleries, prepare the photos you select, and keep the site secure. We do not sell your information or use it for advertising.

## Who we share it with

We use a small number of service providers to run the site, such as our hosting provider and our email provider, which process information only on our behalf. We may also disclose information when required by law.

""" + _COOKIES + """

## How long we keep it

We keep enquiries and gallery records for as long as we need them to work with you and to meet our legal and accounting obligations, then delete them.

## Your rights

You can ask us for a copy of the personal information we hold about you, ask us to correct or delete it, or object to how we use it. Depending on where you live you may have further rights under laws such as the GDPR or the CCPA. To make a request, contact us {contact_line}.

## Changes

We may update this policy from time to time. The date at the top of this page shows when it last changed.

## Contact

Questions about this policy? Contact {org_name} {contact_line}.""",
    },
    'minimal': {
        'label': 'Minimal',
        'description': 'A short, plain-language policy for portfolio sites with little client interaction.',
        'body': """This site belongs to {org_name}. We respect your privacy and collect as little as we can.

## What we collect

If you send us a message, we receive your name, email address and message so we can reply. If a gallery asks for your email address, we keep a record of that visit. We never sell your information.

""" + _COOKIES + """

## Your choices

You can ask us at any time to see, correct or delete the information we hold about you. Contact {org_name} {contact_line}.""",
    },
    'detailed': {
        'label': 'Detailed (EU and UK)',
        'description': 'Spells out legal bases, retention and data subject rights for GDPR and UK GDPR.',
        'body': """This privacy policy explains how {org_name} ("we", "us"), the controller of your personal data, handles information collected through {site_url}.

## Data we process and why

- **Enquiries** (name, email, optional phone, service of interest, event date, message, IP address): to answer you and, if you book, to take steps at your request before entering into a contract. Legal basis: contract and legitimate interests.
- **Gallery access records** (email address, viewing and download activity, IP address): to deliver galleries securely to the people they were shared with. Legal basis: legitimate interests and contract.
- **Proofing selections** (name, email, selected photos, notes): to prepare the photographs you choose. Legal basis: contract.
- **Photographs**: images taken in the course of our work, shown to the client who commissioned them and, where agreed, in our portfolio. Legal basis: contract, legitimate interests or consent, as agreed with you.
- **Security logs**: limited technical data to prevent abuse. Legal basis: legitimate interests.

## Recipients and transfers

We use processors that act on our instructions, including our hosting and email providers. Some providers may process data outside the EU or UK; where they do, we rely on appropriate safeguards such as adequacy decisions or standard contractual clauses.

""" + _COOKIES + """

Because these cookies are strictly necessary for features you request, consent is not required for them.

## Retention

Enquiries that do not lead to a booking are deleted within 24 months. Client records are kept for as long as needed to deliver our services and to meet legal, tax and accounting obligations. Gallery access records are kept while the gallery is online.

## Your rights

You have the right to access, rectify and erase your data, to restrict or object to processing, and to data portability. Where processing is based on consent, you may withdraw it at any time. To exercise these rights, contact us {contact_line}. You also have the right to complain to your local data protection authority.

## Changes

We will post any changes on this page and update the date shown above.

## Contact

{org_name}, {contact_line}.""",
    },
}

TERMS = {
    'standard': {
        'label': 'Standard photography site',
        'description': 'Copyright, acceptable use and liability for a portfolio and gallery site.',
        'body': """These terms apply to your use of this website, operated by {org_name}. By using the site you agree to them.

## Copyright in the photographs

All photographs, text and design on this site are owned by {org_name} or used with permission, and are protected by copyright. Unless we have agreed otherwise in writing, you may not copy, publish, edit or use them for commercial purposes. Sharing a link to a public page is always welcome.

## Galleries and downloads

Some galleries are private or protected by a password or link. Please do not share access with people it was not intended for. Where downloads are offered, they are licensed for the personal use set out in your agreement with us; credit {org_name} when posting online where possible.

## Acceptable use

Do not attempt to bypass gallery protections, scrape the site, interfere with its operation, or use it for anything unlawful.

## Enquiries

Sending a message through the contact form does not create a booking. Any booking is governed by a separate agreement between you and {org_name}.

## No warranty and liability

The site is provided as is. We try to keep it available and accurate but cannot guarantee it. To the extent permitted by law, we are not liable for any indirect or consequential loss arising from your use of the site.

## Changes and contact

We may update these terms from time to time; the date above shows the latest version. Questions? Contact us {contact_line}.""",
    },
    'clients': {
        'label': 'Client galleries and proofing',
        'description': 'Adds usage licences, proofing selections and gallery availability for client work.',
        'body': """These terms apply to this website and to the client galleries {org_name} delivers through it. Your booking agreement takes precedence if anything here conflicts with it.

## Copyright and licence

{org_name} keeps the copyright in all photographs. Clients receive a personal, non-exclusive licence to download, print and share their photos for personal use, including on personal social media with credit. Commercial use, resale, editing or applying filters that alter the work, and entering photos into competitions require our written permission.

## Private galleries

Client galleries are shared privately by link, password or email. You are responsible for who you share access with. Watermarked previews are for selection only and may not be used or published.

## Proofing selections

When you submit favorites in a proofing gallery, we use your selection to prepare your final images. You can ask us to reopen a selection before we start work on it. Any limit on the number of selections is set out in your package.

## Gallery availability

We keep galleries online for a reasonable period after delivery, but this site is not a backup service. Please download and keep your own copies; we cannot guarantee that a gallery will remain available indefinitely.

## Acceptable use

Do not attempt to bypass gallery protections, scrape the site or interfere with its operation.

## Liability

The site is provided as is. To the extent permitted by law, {org_name} is not liable for indirect or consequential loss arising from use of the site.

## Contact

Questions about these terms? Contact {org_name} {contact_line}.""",
    },
    'minimal': {
        'label': 'Minimal',
        'description': 'A short notice covering copyright and fair use of the site.',
        'body': """Welcome to the website of {org_name}.

## Copyright

All photographs on this site are the work of {org_name} and are protected by copyright. Please do not copy, publish or use them without permission. Sharing a link is always fine.

## Using this site

Please do not try to access galleries that were not shared with you or interfere with the site. The site is provided as is, without guarantees.

## Contact

Questions? Contact us {contact_line}.""",
    },
}

TEMPLATES = {'privacy': PRIVACY, 'terms': TERMS}
DEFAULT_TEMPLATE = {'privacy': 'standard', 'terms': 'standard'}
PLACEHOLDER = re.compile(r'\{(org_name|contact_email|contact_line|site_url)\}')


def placeholders(org, site_url):
    email = org.contact_email or ''
    return {
        'org_name': org.name,
        'contact_email': email or 'through the contact details on this site',
        'contact_line': f'by email at {email}' if email else 'through the contact details on this site',
        'site_url': site_url,
    }


def fill(text, values):
    """Replace known {placeholders}; any other braces are left as written."""
    return PLACEHOLDER.sub(lambda m: values[m.group(1)], text or '')


def template_choices(doc):
    return tuple(TEMPLATES[doc]) + (CUSTOM,)


def resolve_document(doc, entry, values):
    """Body text for one legal document as configured in the org settings."""
    if entry['template'] == CUSTOM:
        body = entry['custom_body']
    else:
        body = TEMPLATES[doc].get(entry['template'], TEMPLATES[doc][DEFAULT_TEMPLATE[doc]])['body']
    return fill(body, values)


def catalog(values):
    """Every template, filled in for one organization (for the admin picker)."""
    return {
        doc: [{'id': key, 'label': t['label'], 'description': t['description'], 'body': fill(t['body'], values)}
              for key, t in TEMPLATES[doc].items()]
        for doc in DOCS
    }
