import pyotp

from app.models import Admin, JobRun, Organization
from tests.conftest import make_admin, login, totp_code


def _org(app):
    with app.app_context():
        return Organization.query.one()


def _password(client, username='newbie'):
    return client.post('/api/auth/login', json={'username': username, 'password': 'password123'})


def test_enrollment_on_first_sign_in(app, client):
    with app.app_context():
        make_admin('newbie', Organization.query.one(), two_factor=False)
    assert _password(client).json['status'] == 'two_factor_setup'
    assert client.get('/api/auth/me').status_code == 401  # not signed in yet

    setup = client.get('/api/auth/2fa/setup').json
    assert setup['qr_svg'].startswith('<svg') and setup['otpauth_uri'].startswith('otpauth://totp/')
    assert client.post('/api/auth/2fa/setup', json={'code': '000000'}).status_code == 401

    done = client.post('/api/auth/2fa/setup', json={'code': pyotp.TOTP(setup['secret']).now()})
    assert done.status_code == 200 and len(done.json['recovery_codes']) == 10
    assert client.get('/api/auth/me').json['two_factor_enabled'] is True
    with app.app_context():
        admin = Admin.query.filter_by(username='newbie').one()
        assert admin.totp_enabled and admin.totp_secret == setup['secret']
        assert JobRun.query.filter(JobRun.title.like('%Two-factor authentication is on%')).count() == 1


def test_codes_cannot_be_replayed(app, client):
    with app.app_context():
        make_admin('alice', Organization.query.one())
        code = totp_code('alice')
    _password(client, 'alice')
    assert client.post('/api/auth/2fa/verify', json={'code': code}).status_code == 200
    other = app.test_client()
    _password(other, 'alice')
    assert other.post('/api/auth/2fa/verify', json={'code': code}).status_code == 401


def test_lockout_after_too_many_wrong_codes(app, client):
    with app.app_context():
        make_admin('alice', Organization.query.one())
    _password(client, 'alice')
    for _ in range(4):
        assert client.post('/api/auth/2fa/verify', json={'code': '000000'}).status_code == 401
    locked = client.post('/api/auth/2fa/verify', json={'code': '000000'})
    assert locked.status_code == 429 and locked.json['restart']
    assert client.get('/api/auth/2fa/pending').json['status'] is None


def test_recovery_code_signs_in_once(app, client):
    with app.app_context():
        make_admin('newbie', Organization.query.one(), two_factor=False)
    _password(client)
    secret = client.get('/api/auth/2fa/setup').json['secret']
    codes = client.post('/api/auth/2fa/setup', json={'code': pyotp.TOTP(secret).now()}).json['recovery_codes']
    client.post('/api/auth/logout')

    _password(client)
    assert client.post('/api/auth/2fa/verify', json={'recovery_code': codes[0].upper()}).status_code == 200
    client.post('/api/auth/logout')
    _password(client)
    assert client.post('/api/auth/2fa/verify', json={'recovery_code': codes[0]}).status_code == 401
    with app.app_context():
        assert len(Admin.query.filter_by(username='newbie').one().recovery_codes) == 9


def test_super_admin_reset_forces_reenrollment_and_signs_out(app, client):
    with app.app_context():
        org = Organization.query.one()
        make_admin('boss', org, super_admin=True)
        alice_id = make_admin('alice', org).id
    alice = app.test_client()
    login(alice, 'alice')
    login(client, 'boss')
    response = client.post(f'/api/platform/users/{alice_id}/reset-2fa')
    assert response.status_code == 200 and response.json['two_factor_enabled'] is False
    assert alice.get('/api/auth/me').status_code == 401  # existing session ended
    assert _password(alice, 'alice').json['status'] == 'two_factor_setup'


def test_org_admin_cannot_reset_two_factor(app, client):
    with app.app_context():
        org = Organization.query.one()
        make_admin('alice', org)
        bob_id = make_admin('bob', org).id
    login(client, 'alice')
    assert client.post(f'/api/platform/users/{bob_id}/reset-2fa').status_code == 403


def test_pre_two_factor_sessions_are_signed_out(app, client):
    with app.app_context():
        admin = make_admin('alice', Organization.query.one())
        admin_id = admin.id
    with client.session_transaction() as sess:
        sess['_user_id'] = str(admin_id)  # how logins were stored before
        sess['_fresh'] = True
    assert client.get('/api/auth/me').status_code == 401


def test_password_change_signs_out_other_devices(app, client):
    with app.app_context():
        make_admin('alice', Organization.query.one())
    phone, laptop = app.test_client(), client
    login(phone, 'alice')
    login(laptop, 'alice')
    changed = laptop.put('/api/account/password', json={'current_password': 'password123', 'new_password': 'longer-pass-1'})
    assert changed.status_code == 200
    assert laptop.get('/api/auth/me').status_code == 200
    assert phone.get('/api/auth/me').status_code == 401
