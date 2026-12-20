"""Every notification email the platform sends, and who receives it.

Security emails always go to the account holder. Organization emails go to
active members whose preferences allow that category. Visitor-facing emails
(auto replies, proofing receipts) follow the organization's email settings.
"""
from datetime import datetime

from flask import request

from app.models import db, Admin, Organization, OrganizationMembership
from app.services.email_render import admin_link, public_site_link, absolute
from app.services.mailer import send_email
from app.services.org_settings import resolve_settings

# key: (label, description). Every type is opt-in, and nothing is sent unless
# the account's master "email notifications" switch (EMAIL_ENABLED) is on too.
# Security emails (two-factor, password, new account) ignore both.
PREFERENCES = {
    'inquiries': ('New inquiries', 'Someone sends a message through your contact form'),
    'proofing': ('Client selections', 'A client submits their favorite photos'),
    'downloads': ('Gallery downloads', 'A visitor who left their email downloads a full gallery'),
    'storage': ('Storage warnings', 'Your organization nears or reaches its storage limit'),
    'drive_sync': ('Google Drive sync', 'New galleries are created from your organization\'s Drive folder'),
    'drive_imports': ('Drive imports', 'A Google Drive import you started finishes'),
    'organization': ('Organization changes', 'New domains, suspension and reactivation'),
    'job_failures': ('Background failures', 'Processing or delivery keeps failing (super admins only)'),
}
EMAIL_ENABLED = 'email_enabled'


def resolved_prefs(admin):
    stored = admin.notification_prefs or {}
    return {key: bool(stored.get(key, False)) for key in PREFERENCES}


def email_enabled(admin):
    return bool((admin.notification_prefs or {}).get(EMAIL_ENABLED, False))


def wants(admin, pref):
    """Whether this account should get a notification email of this type."""
    return bool(admin and admin.is_active and email_enabled(admin) and resolved_prefs(admin)[pref])


def serialize_prefs(admin):
    prefs = resolved_prefs(admin)
    keys = [k for k in PREFERENCES if k != 'job_failures' or admin.is_super_admin]
    return {'email_enabled': email_enabled(admin),
            'types': [{'key': k, 'label': PREFERENCES[k][0], 'description': PREFERENCES[k][1], 'enabled': prefs[k]}
                      for k in keys]}


def apply_prefs(admin, data):
    """Update the master switch and per-type choices from a request body."""
    prefs = dict(admin.notification_prefs or {})
    for key in (EMAIL_ENABLED, *PREFERENCES):
        if isinstance(data.get(key), bool):
            prefs[key] = data[key]
    admin.notification_prefs = prefs


def _members(org, pref):
    members = Admin.query.join(OrganizationMembership, OrganizationMembership.admin_id == Admin.id)\
        .filter(OrganizationMembership.organization_id == org.id, Admin.is_active.is_(True)).all()
    return [m for m in members if wants(m, pref)]


def _when():
    return datetime.utcnow().strftime('%b %d, %Y at %H:%M UTC')


def _requester():
    try:
        return request.remote_addr
    except RuntimeError:
        return None


# -- security (always sent) --------------------------------------------------

def two_factor_enabled(admin):
    send_email(admin.email, {
        'subject': 'Two-factor authentication is on', 'eyebrow': 'Security',
        'heading': 'Your account is protected with two-factor authentication',
        'preheader': 'Sign-ins now need a code from your authenticator app.',
        'paragraphs': ['From now on, signing in needs your password and a code from your authenticator app.',
                       'Keep your recovery codes somewhere safe. Each one works once if you lose your phone.'],
        'details': [('Account', admin.username), ('Turned on', _when())],
        'footnote': "If this wasn't you, contact your administrator right away.",
    }, admin.organization)


def two_factor_reset(admin, actor):
    send_email(admin.email, {
        'subject': 'Your two-factor authentication was reset', 'eyebrow': 'Security',
        'heading': 'Two-factor authentication was reset',
        'preheader': "You'll set it up again the next time you sign in.",
        'paragraphs': [f'{actor.username} reset two-factor authentication on your account and signed you out '
                       'everywhere.', "The next time you sign in you'll be guided through setting it up again."],
        'details': [('Account', admin.username), ('Reset by', actor.username), ('When', _when())],
        'button': {'label': 'Sign in', 'url': admin_link(admin.organization, '/login')},
        'footnote': "If you didn't ask for this, tell your administrator.",
    }, admin.organization)


def recovery_code_used(admin, remaining):
    send_email(admin.email, {
        'subject': 'A recovery code was used to sign in', 'eyebrow': 'Security',
        'heading': 'You signed in with a recovery code',
        'paragraphs': [f'{remaining} recovery {"code" if remaining == 1 else "codes"} left. '
                       'Generate a fresh set from your account page if you are running low.'],
        'details': [('Account', admin.username), ('When', _when()), ('IP address', _requester() or 'Unknown')],
        'button': {'label': 'Manage security', 'url': admin_link(admin.organization, '/account')},
        'footnote': "If this wasn't you, change your password and ask an administrator to reset two-factor.",
    }, admin.organization)


def two_factor_lockout(admin):
    send_email(admin.email, {
        'subject': 'Several incorrect two-factor codes', 'eyebrow': 'Security alert',
        'heading': 'Someone entered your password but not your code',
        'paragraphs': ['Your password was entered correctly, followed by several incorrect two-factor codes, '
                       'so the sign-in was stopped.',
                       "If this was you, just sign in again. If not, change your password now."],
        'details': [('Account', admin.username), ('When', _when()), ('IP address', _requester() or 'Unknown')],
        'button': {'label': 'Change password', 'url': admin_link(admin.organization, '/account')},
    }, admin.organization)


def password_changed(admin, actor=None):
    by_admin = actor is not None and actor.id != admin.id
    send_email(admin.email, {
        'subject': 'Your password was changed', 'eyebrow': 'Security',
        'heading': 'Your password was changed',
        'paragraphs': [f'{actor.username} set a new password for your account.' if by_admin
                       else 'The password for your account was just changed.',
                       'You were signed out on other devices.'],
        'details': [('Account', admin.username), ('When', _when())],
        'footnote': "If you didn't expect this, contact your administrator immediately.",
    }, admin.organization)


def account_created(admin, actor, org=None):
    place = org.name if org else 'the platform'
    role = 'super admin' if admin.is_super_admin else (admin.role_in(org.id) if org else 'admin')
    send_email(admin.email, {
        'subject': f"You've been added to {place}", 'eyebrow': 'Welcome',
        'heading': f'Welcome to {place}',
        'preheader': f'{actor.username} created an account for you.',
        'paragraphs': [f'{actor.username} created an account for you as {"an" if role[0] in "aeiou" else "a"} {role}.',
                       'Sign in with the password they gave you. On your first sign-in you will set up '
                       'two-factor authentication with an authenticator app.'],
        'details': [('Username', admin.username), ('Organization', place)],
        'button': {'label': 'Sign in', 'url': admin_link(org, '/login')},
    }, org)


def access_changed(admin, changes, actor):
    if not changes:
        return
    send_email(admin.email, {
        'subject': 'Your access was updated', 'eyebrow': 'Account',
        'heading': 'Your access was updated',
        'paragraphs': [f'{actor.username} made changes to your account.'],
        'details': changes + [('When', _when())],
        'footnote': 'Questions? Reply to your administrator directly.',
    }, admin.organization)


# -- organization ------------------------------------------------------------

def setup_link(link, url, actor):
    """An admin chose to email a setup link (invite or reset). Always sent: the person asked for it."""
    org = link.organization
    place = org.name if org else 'the platform'
    who = actor.username if actor else 'An administrator'
    invite = link.purpose == 'invite'
    send_email(link.email, {
        'subject': f"You're invited to {place}" if invite else f'Reset your {place} account',
        'eyebrow': 'Welcome' if invite else 'Security',
        'heading': f'Set up your account for {place}' if invite else 'Choose a new password',
        'preheader': f'{who} sent you a one-time setup link.',
        'paragraphs': [
            f'{who} invited you to {place}. Choose a username and password, then set up two-factor '
            'authentication with an authenticator app.' if invite else
            f'{who} reset your account. Choose a new password, then set up two-factor authentication again. '
            'Your old password and authenticator stop working once you do.',
            f"The link works once and expires on {link.expires_at.strftime('%b %d, %Y at %H:%M UTC')}."],
        'button': {'label': 'Set up my account' if invite else 'Choose a new password', 'url': url},
        'footnote': "If you weren't expecting this, you can ignore it.",
    }, org)


def _org_email(org, pref, content):
    for member in _members(org, pref):
        send_email(member.email, {**content, 'reason': f'You get this because of your "{PREFERENCES[pref][0]}" '
                                  'notification setting.'}, org)


def new_inquiry(inquiry):
    org = db.session.get(Organization, inquiry.organization_id)
    details = [('From', f'{inquiry.name} <{inquiry.email}>')]
    details += [(label, value) for label, value in (('Phone', inquiry.phone), ('Interested in', inquiry.service),
                                                    ('Event date', inquiry.event_date)) if value]
    content = {
        'subject': f'New inquiry from {inquiry.name}', 'eyebrow': 'New inquiry',
        'heading': f'{inquiry.name} sent you a message', 'preheader': inquiry.message[:120],
        'quote': inquiry.message, 'details': details,
        'button': {'label': 'Open inbox', 'url': admin_link(org, '/inquiries')},
        'footnote': 'Reply to this email to answer them directly.',
    }
    for member in _members(org, 'inquiries'):
        send_email(member.email, content, org, reply_to=inquiry.email)
    if resolve_settings(org.settings)['emails']['contact_auto_reply']:
        _inquiry_auto_reply(org, inquiry)


def _inquiry_auto_reply(org, inquiry):
    send_email(inquiry.email, {
        'subject': f'Thanks for reaching out to {org.name}', 'eyebrow': 'Message received',
        'heading': f'Thanks, {inquiry.name.split()[0]}',
        'paragraphs': [f'Your message to {org.name} arrived safely. You will hear back soon.'],
        'quote': inquiry.message,
        'button': {'label': f'Visit {org.name}', 'url': public_site_link(org)},
    }, org, reply_to=org.contact_email)


def selection_submitted(selection):
    gallery = selection.gallery
    org = gallery.organization
    count = len(selection.favorites)
    content = {
        'subject': f'{selection.client_name} picked {count} photos in {gallery.name}', 'eyebrow': 'Client proofing',
        'heading': f'{selection.client_name} submitted their favorites',
        'preheader': f'{count} photos selected in {gallery.name}.',
        'paragraphs': [f'{selection.client_name} finished choosing in "{gallery.name}".'],
        'quote': selection.note or None,
        'details': [('Client', f'{selection.client_name} <{selection.client_email}>'), ('Photos', str(count)),
                    ('Gallery', gallery.name)],
        'button': {'label': 'Review selection', 'url': admin_link(org, f'/galleries/{gallery.id}?tab=proofing')},
    }
    recipients = {m.email for m in _members(org, 'proofing')}
    if wants(gallery.owner, 'proofing'):
        recipients.add(gallery.owner.email)
    for email in sorted(recipients):
        send_email(email, content, org, reply_to=selection.client_email)
    if resolve_settings(org.settings)['emails']['proofing_receipt']:
        _selection_receipt(org, selection, count)


def _selection_receipt(org, selection, count):
    gallery = selection.gallery
    cover = absolute(org, f'/images/cover/{gallery.id}?size=medium') if gallery.cover_image_id and gallery.lock_cover else None
    send_email(selection.client_email, {
        'subject': f'Your selection for {gallery.name} was received', 'eyebrow': 'Selection received',
        'heading': f'Thank you, {selection.client_name.split()[0]}',
        'paragraphs': [f'{org.name} received your {count} favorite {"photo" if count == 1 else "photos"} '
                       f'from "{gallery.name}" and will take it from here.'],
        'images': [cover] if cover else None,
        'details': [('Gallery', gallery.name), ('Photos selected', str(count))],
        'footnote': 'Want to change something? Just reply to this email.',
    }, org, reply_to=org.contact_email)


def storage_threshold(org, level, used_bytes, quota_bytes):
    full = level >= 100
    _org_email(org, 'storage', {
        'subject': f"{org.name} {'is out of' if full else 'is running low on'} storage", 'eyebrow': 'Storage',
        'heading': 'Storage is full' if full else f'Storage is {level}% full',
        'paragraphs': ['New uploads are blocked until space is freed or the limit is raised.' if full
                       else 'You are approaching your storage limit. Remove unused photos or ask for more space.'],
        'details': [('Used', _size(used_bytes)), ('Limit', _size(quota_bytes))],
        'button': {'label': 'View dashboard', 'url': admin_link(org)},
    })


def gallery_downloaded(gallery, email):
    _org_email(gallery.organization, 'downloads', {
        'subject': f'{email} downloaded {gallery.name}', 'eyebrow': 'Download',
        'heading': f'{gallery.name} was downloaded',
        'details': [('Visitor', email), ('Gallery', gallery.name), ('When', _when())],
        'button': {'label': 'View activity', 'url': admin_link(gallery.organization, f'/galleries/{gallery.id}?tab=activity')},
    })


def org_status_changed(org, active, actor):
    _org_email(org, 'organization', {
        'subject': f"{org.name} was {'reactivated' if active else 'suspended'}", 'eyebrow': 'Organization',
        'heading': f"{org.name} is {'active again' if active else 'suspended'}",
        'paragraphs': ['Your site is back online and the team can sign in again.' if active else
                       'Your public site is offline and team members cannot sign in until it is reactivated.'],
        'details': [('Changed by', actor.username), ('When', _when())],
    })


def domain_added(org, domain):
    _org_email(org, 'organization', {
        'subject': f'{domain} was added to {org.name}', 'eyebrow': 'Domain',
        'heading': f'Your site will be served at {domain}',
        'paragraphs': ['Point the domain at the server with an A/AAAA or CNAME record. Once DNS resolves, an '
                       'HTTPS certificate is issued automatically.'],
        'button': {'label': f'Open {domain}', 'url': f'https://{domain}'},
    })


def drive_import_finished(admin, gallery, imported, already, other, failed):
    """The person who started a Google Drive import hears how it went."""
    if not wants(admin, 'drive_imports'):
        return
    org = gallery.organization
    details = [('Imported', str(imported))]
    details += [(label, str(n)) for label, n in (('Already in the gallery', already), ('Not photos (skipped)', other),
                                                 ('Could not import', len(failed))) if n]
    send_email(admin.email, {
        'subject': f'{gallery.name}: {imported} photos imported from Google Drive', 'eyebrow': 'Google Drive import',
        'heading': 'Import finished' if not failed else 'Import finished with some problems',
        'paragraphs': [f'Photos from Google Drive were added to "{gallery.name}".'],
        'quote': '\n'.join(f'{name}: {reason}' for name, reason in failed[:10]) or None,
        'details': details,
        'button': {'label': 'Open gallery', 'url': admin_link(org, f'/galleries/{gallery.id}')},
    }, org)


def _drive_sync_recipients(org, actor_id, initial):
    """The first sync reports to whoever connected the folder; later ones to members who opted in."""
    actor = db.session.get(Admin, actor_id) if actor_id else None
    if initial:
        return [actor] if wants(actor, 'drive_sync') else []
    return _members(org, 'drive_sync')


def drive_sync_finished(org, actor_id, meta):
    created, done, failed = meta['created'], meta['done'], meta['failed']
    folders = [f for f in meta['folders'] if f.get('new') and f.get('gallery_id')]
    heading = ('Your Google Drive folder is connected' if meta['initial']
               else f"{created} new {'gallery' if created == 1 else 'galleries'} from Google Drive")
    details = [('Watched folder', meta['root']), ('New galleries', str(created)), ('Photos imported', str(done))]
    details += [(label, str(meta[key])) for key, label in (('failed', 'Could not import'),
                                                         ('ignored', 'Folders marked do-not-import')) if meta[key]]
    for admin in _drive_sync_recipients(org, actor_id, meta['initial']):
        send_email(admin.email, {
            'subject': f"{heading}: {done} photos imported", 'eyebrow': 'Google Drive sync', 'heading': heading,
            'paragraphs': ['Each folder became a private gallery. New photos added to those folders are imported '
                           'automatically.' if meta['initial'] else 'New folders appeared in your watched Drive '
                           'folder and were imported as private galleries.'],
            'quote': '\n'.join(f"{f['name']}: {f['done']} photos" for f in folders[:15]) or None,
            'details': details,
            'button': {'label': 'Open Drive sync', 'url': admin_link(org, '/drive-sync')},
        }, org)


def job_failed(run):
    """A background job gave up after its retries (email failures excluded to avoid loops)."""
    if run.kind == 'email':
        return
    supers = [a for a in Admin.query.filter_by(is_super_admin=True, is_active=True).all() if wants(a, 'job_failures')]
    for admin in supers:
        send_email(admin.email, {
            'subject': f'Background job failed: {run.title}', 'eyebrow': 'System',
            'heading': 'A background job failed', 'quote': (run.error or '')[:1200],
            'details': [('Job', run.title), ('Attempts', str(run.attempts)), ('When', _when())],
            'button': {'label': 'Open system activity', 'url': admin_link(None, '/platform/system')},
        })


def _size(n):
    for unit in ('B', 'KB', 'MB', 'GB', 'TB'):
        if n < 1024:
            return f'{n:.1f} {unit}' if unit != 'B' else f'{n} B'
        n /= 1024
    return f'{n:.1f} PB'
