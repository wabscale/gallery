from datetime import datetime, timedelta
from urllib.parse import parse_qs, urlparse

import pyotp

from app.models import db, AccountLink, Admin, Organization
from tests.conftest import login, make_admin, make_org


def _token(url):
    return parse_qs(urlparse(url).query)['token'][0]


def _finish_two_factor(client):
    secret = client.get('/api/auth/2fa/setup').json['secret']
    done = client.post('/api/auth/2fa/setup', json={'code': pyotp.TOTP(secret).now()})
    assert done.status_code == 200, done.json
    return done


def _setup(app):
    with app.app_context():
        org = Organization.query.filter_by(is_default=True).one()
        make_admin('boss', org, super_admin=True)
        make_admin('owner', org)
        return org.id


def test_invite_creates_the_account_only_when_used(app, client):
    org_id = _setup(app)
    login(client, 'owner')
    created = client.post('/api/admin/invites', json={'email': 'New.Person@Example.com', 'role': 'editor'})
    assert created.status_code == 201, created.json
    url = created.json['url']
    assert '/admin/setup?token=' in url and created.json['link']['email'] == 'new.person@example.com'
    assert client.get('/api/admin/links').json['links'][0]['purpose'] == 'invite'
    with app.app_context():
        assert Admin.query.filter_by(email='new.person@example.com').first() is None
        assert len(AccountLink.query.one().token_hash) == 64 and _token(url) not in AccountLink.query.one().token_hash

    guest = app.test_client()
    details = guest.get(f'/api/auth/setup?token={_token(url)}').json
    assert (details['purpose'], details['username']) == ('invite', 'new.person')
    assert guest.post('/api/auth/setup', json={'token': _token(url), 'username': 'newbie', 'password': 'short'}).status_code == 400
    redeemed = guest.post('/api/auth/setup', json={'token': _token(url), 'username': 'newbie', 'password': 'long enough pw'})
    assert redeemed.json == {'status': 'two_factor_setup', 'username': 'newbie'}
    _finish_two_factor(guest)
    assert guest.get('/api/auth/me').json['username'] == 'newbie'
    with app.app_context():
        assert Admin.query.filter_by(username='newbie').one().role_in(org_id) == 'editor'
    # Single use
    assert guest.get(f'/api/auth/setup?token={_token(url)}').status_code == 404


def test_reset_link_replaces_password_and_two_factor_when_used(app, client):
    _setup(app)
    with app.app_context():
        alice_id = make_admin('alice', Organization.query.filter_by(is_default=True).one()).id
    alice = app.test_client()
    login(alice, 'alice')
    login(client, 'owner')
    url = client.post(f'/api/admin/members/{alice_id}/reset-link', json={}).json['url']
    assert alice.get('/api/auth/me').status_code == 200      # nothing changes until the link is used
    newer = client.post(f'/api/admin/members/{alice_id}/reset-link', json={}).json['url']
    guest = app.test_client()
    assert guest.get(f'/api/auth/setup?token={_token(url)}').status_code == 404   # replaced by the newer link
    assert guest.get(f'/api/auth/setup?token={_token(newer)}').json['username'] == 'alice'
    assert guest.post('/api/auth/setup', json={'token': _token(newer), 'password': 'brand new pass'}).status_code == 200
    assert alice.get('/api/auth/me').status_code == 401      # old sessions end
    with app.app_context():
        assert not Admin.query.filter_by(username='alice').one().totp_enabled
    _finish_two_factor(guest)
    login(app.test_client(), 'alice', password='brand new pass')


def test_org_admins_cannot_reset_accounts_shared_with_other_orgs(app, client):
    _setup(app)
    with app.app_context():
        shared = make_admin('shared', Organization.query.filter_by(is_default=True).one())
        other = make_org('other')
        from app.services.members import add_membership
        add_membership(shared, other.id, 'editor')
        db.session.commit()
        shared_id = shared.id
    login(client, 'owner')
    assert client.post(f'/api/admin/members/{shared_id}/reset-link', json={}).status_code == 403
    login(client, 'boss')
    assert client.post(f'/api/platform/users/{shared_id}/reset-link', json={}).status_code == 201


def test_expired_and_revoked_links_and_duplicates(app, client):
    _setup(app)
    login(client, 'boss')
    assert client.post('/api/platform/invites', json={'email': 'owner@example.com', 'organization_id': None,
                                                      'is_super_admin': True}).status_code == 409
    first = client.post('/api/platform/invites', json={'email': 'a@example.com', 'is_super_admin': True}).json
    second = client.post('/api/platform/invites', json={'email': 'b@example.com', 'is_super_admin': True}).json
    assert client.delete(f"/api/platform/links/{first['link']['id']}").status_code == 200
    assert client.get(f"/api/auth/setup?token={_token(first['url'])}").status_code == 404
    with app.app_context():
        link = db.session.get(AccountLink, second['link']['id'])
        link.expires_at = datetime.utcnow() - timedelta(minutes=1)
        db.session.commit()
    assert client.get(f"/api/auth/setup?token={_token(second['url'])}").status_code == 404
    assert client.get('/api/platform/links').json['links'] == []


def test_only_admins_create_links(app, client):
    _setup(app)
    with app.app_context():
        make_admin('ed', Organization.query.filter_by(is_default=True).one(), role='editor')
    login(client, 'ed')
    assert client.post('/api/admin/invites', json={'email': 'x@example.com'}).status_code == 403
    login(client, 'owner')
    assert client.post('/api/platform/invites', json={'email': 'x@example.com', 'is_super_admin': True}).status_code == 403
