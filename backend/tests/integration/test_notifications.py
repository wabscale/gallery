import json

import pytest

from app.models import db, Admin, JobRun, MailAccount, Organization
from app.services import mail_transport
from app.services.secret_box import encrypt
from app.services.org_settings import clean_settings
from tests.conftest import all_notifications, login, make_admin, make_org

INQUIRY = {'name': 'Taylor Brooks', 'email': 'taylor@example.com', 'message': 'Do you shoot weddings?'}


@pytest.fixture
def outbox(monkeypatch, app):
    """Capture delivered mail as if SMTP were configured."""
    sent = []
    app.config.update(SMTP_HOST='smtp.example.com')
    monkeypatch.setattr(mail_transport, '_smtp_send', lambda message: sent.append(message))
    return sent


def _studio(app, **org_kwargs):
    with app.app_context():
        org = make_org('studio', theme='atelier', **org_kwargs)
        org.settings = clean_settings({'contact': {'enabled': True}})
        db.session.commit()
        make_admin('owner', org)
        make_admin('editor', org, role='editor')
        return org.id


def _html(message):
    return message.get_body(('html',)).get_content()


def test_inquiry_emails_members_and_auto_replies_in_org_theme(app, client, outbox):
    _studio(app, accent_color='#123456')
    assert client.post('/api/inquiries', json=INQUIRY, headers={'X-Org-Slug': 'studio'}).status_code == 201
    to = sorted(m['To'] for m in outbox)
    assert to == ['editor@example.com', 'owner@example.com', 'taylor@example.com']
    member_mail = next(m for m in outbox if m['To'] == 'owner@example.com')
    assert member_mail['Reply-To'] == 'taylor@example.com'
    assert member_mail['From'].startswith('Studio')
    html = _html(member_mail)
    assert 'Cormorant Garamond' in html and '#123456' in html  # atelier fonts + org accent
    assert 'Do you shoot weddings?' in html


def test_preferences_and_auto_reply_toggle(app, client, outbox):
    org_id = _studio(app)
    with app.app_context():
        Admin.query.filter_by(username='editor').one().notification_prefs = {**all_notifications(), 'inquiries': False}
        org = db.session.get(Organization, org_id)
        org.settings = clean_settings({'emails': {'contact_auto_reply': False}}, org.settings)
        db.session.commit()
    client.post('/api/inquiries', json=INQUIRY, headers={'X-Org-Slug': 'studio'})
    assert [m['To'] for m in outbox] == ['owner@example.com']


def test_without_an_email_account_jobs_are_recorded_as_skipped(app, client):
    _studio(app)
    client.post('/api/inquiries', json=INQUIRY, headers={'X-Org-Slug': 'studio'})
    with app.app_context():
        runs = JobRun.query.filter_by(kind='email').all()
        assert runs and all(r.status == 'skipped' for r in runs)


def test_failed_delivery_is_recorded(app, client, monkeypatch):
    _studio(app)
    app.config.update(SMTP_HOST='smtp.example.com')

    def boom(message):
        raise ConnectionRefusedError('SMTP server refused the connection')
    monkeypatch.setattr(mail_transport, '_smtp_send', boom)
    client.post('/api/inquiries', json=INQUIRY, headers={'X-Org-Slug': 'studio'})
    with app.app_context():
        failed = JobRun.query.filter_by(kind='email', status='failed').all()
        assert failed and 'refused' in failed[0].error


def test_gmail_delivery_refreshes_token_and_sends(app, client, monkeypatch):
    _studio(app)
    app.config.update(GOOGLE_CLIENT_ID='cid', GOOGLE_CLIENT_SECRET='secret')
    calls = []

    def fake_http(url, data=None, headers=None, method=None):
        calls.append(url)
        if url == mail_transport.GOOGLE_TOKEN_URL:
            return {'access_token': 'fresh', 'expires_in': 3600}
        assert headers['Authorization'] == 'Bearer fresh'
        assert 'raw' in json.loads(data)
        return {'id': 'msg-1'}
    monkeypatch.setattr(mail_transport, '_http_json', fake_http)
    with app.app_context():
        db.session.add(MailAccount(email='studio@gmail.com', refresh_token_encrypted=encrypt('refresh-me')))
        db.session.commit()
    client.post('/api/inquiries', json=INQUIRY, headers={'X-Org-Slug': 'studio'})
    assert calls[0] == mail_transport.GOOGLE_TOKEN_URL
    assert calls.count(mail_transport.GMAIL_SEND_URL) == 3
    with app.app_context():
        account = MailAccount.query.one()
        assert account.sent_count == 3 and account.last_error is None
        assert JobRun.query.filter_by(kind='email', status='succeeded').count() == 3


def test_google_oauth_connects_account(app, client, monkeypatch):
    with app.app_context():
        make_admin('boss', Organization.query.filter_by(is_default=True).one(), super_admin=True)
    app.config.update(GOOGLE_CLIENT_ID='cid', GOOGLE_CLIENT_SECRET='secret')
    from tests.conftest import login
    login(client, 'boss')
    url = client.post('/api/platform/email/google/start').json['url']
    assert 'gmail.send' in url and 'access_type=offline' in url
    state = url.split('state=')[1].split('&')[0]
    monkeypatch.setattr(mail_transport, 'exchange_code', lambda code: (
        {'refresh_token': 'r', 'access_token': 'a', 'expires_in': 3600}, {'email': 'studio@gmail.com', 'name': 'Studio'}))
    callback = client.get(f'/api/platform/email/google/callback?state={state}&code=xyz')
    assert callback.status_code == 302 and 'email_connected=1' in callback.headers['Location']
    status = client.get('/api/platform/email').json
    assert status['transport'] == 'gmail' and status['account']['email'] == 'studio@gmail.com'
    # The state is single use
    assert 'email_error=expired' in client.get(f'/api/platform/email/google/callback?state={state}&code=xyz').headers['Location']


def test_notifications_are_opt_in_with_a_master_switch(app, client, outbox):
    from app.services import notifications
    with app.app_context():
        org = Organization.query.filter_by(is_default=True).one()
        fresh = make_admin('fresh', org, notifications=False)
        assert not notifications.wants(fresh, 'inquiries')
        fresh.notification_prefs = {'inquiries': True}
        assert not notifications.wants(fresh, 'inquiries')        # master switch still off
        fresh.notification_prefs = {'email_enabled': True}
        assert not notifications.wants(fresh, 'inquiries')        # type not chosen
        fresh.notification_prefs = {'email_enabled': True, 'inquiries': True}
        assert notifications.wants(fresh, 'inquiries') and not notifications.wants(fresh, 'storage')


def test_super_admin_edits_another_users_notifications(app, client):
    with app.app_context():
        org = Organization.query.filter_by(is_default=True).one()
        make_admin('boss', org, super_admin=True)
        target = make_admin('target', org, notifications=False).id
    login(client, 'boss')
    prefs = client.get(f'/api/platform/users/{target}/notifications').json['notifications']
    assert prefs['email_enabled'] is False and not any(t['enabled'] for t in prefs['types'])
    updated = client.put(f'/api/platform/users/{target}/notifications',
                         json={'email_enabled': True, 'inquiries': True, 'bogus': True}).json['notifications']
    assert updated['email_enabled'] and [t['key'] for t in updated['types'] if t['enabled']] == ['inquiries']
    login(client, 'target')
    assert client.get(f'/api/platform/users/{target}/notifications').status_code == 403
