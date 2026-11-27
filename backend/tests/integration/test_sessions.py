"""Admin sessions must survive the client IP changing (mobile networks)."""
from app.models import Organization
from tests.conftest import make_admin

PHONE = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'


def _login(client, ip):
    response = client.post('/api/auth/login', json={'username': 'boss', 'password': 'password123'},
                           headers={'X-Forwarded-For': ip, 'User-Agent': PHONE})
    assert response.status_code == 200


def _me(client, ip, agent=PHONE):
    return client.get('/api/auth/me', headers={'X-Forwarded-For': ip, 'User-Agent': agent})


def _admin(app):
    with app.app_context():
        make_admin('boss', Organization.query.one(), super_admin=True)


def test_session_survives_ip_change(app, client):
    _admin(app)
    _login(client, '203.0.113.10')
    assert _me(client, '203.0.113.10').status_code == 200
    # Carrier NAT, IPv6 address rotation or a Wi-Fi to mobile data handoff
    assert _me(client, '198.51.100.77').status_code == 200
    assert _me(client, '2001:db8::1234').status_code == 200


def test_session_survives_user_agent_change(app, client):
    # e.g. toggling "Desktop site" in Chrome on Android
    _admin(app)
    _login(client, '203.0.113.10')
    assert _me(client, '203.0.113.10', agent='Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0').status_code == 200


def test_login_session_is_long_lived(app, client):
    _admin(app)
    _login(client, '203.0.113.10')
    cookies = {c.key: c for c in client._cookies.values()}
    assert cookies['session'].expires is not None
    assert cookies['remember_token'].http_only


def test_logout_still_ends_the_session(app, client):
    _admin(app)
    _login(client, '203.0.113.10')
    client.post('/api/auth/logout', headers={'X-Forwarded-For': '203.0.113.10', 'User-Agent': PHONE})
    assert _me(client, '203.0.113.10').status_code == 401
