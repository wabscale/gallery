from app.models import db, Inquiry, Organization
from app.services.org_settings import clean_settings
from tests.conftest import make_admin, make_org, login

VALID = {'name': 'Taylor', 'email': 'taylor@example.com', 'message': 'Do you shoot weddings?', 'service': 'Weddings'}


def _enable_contact(app, org_id, enabled=True):
    with app.app_context():
        org = db.session.get(Organization, org_id)
        org.settings = clean_settings({'contact': {'enabled': enabled}}, org.settings)
        db.session.commit()


def _default_org_id(app):
    with app.app_context():
        return Organization.query.filter_by(is_default=True).one().id


def test_inquiry_rejected_when_contact_disabled(app, client):
    response = client.post('/api/inquiries', json=VALID)
    assert response.status_code == 400
    assert 'not enabled' in response.json['error']


def test_inquiry_validation(app, client):
    _enable_contact(app, _default_org_id(app))
    assert client.post('/api/inquiries', json={**VALID, 'email': 'nope'}).status_code == 400
    assert client.post('/api/inquiries', json={**VALID, 'message': '  '}).status_code == 400


def test_honeypot_submission_is_dropped(app, client):
    _enable_contact(app, _default_org_id(app))
    response = client.post('/api/inquiries', json={**VALID, 'company_website': 'spam.example'})
    assert response.status_code == 201
    with app.app_context():
        assert Inquiry.query.count() == 0


def test_inquiry_reaches_the_right_inbox(app, client):
    with app.app_context():
        acme = make_org('acme')
        make_admin('alice', acme)
        acme_id = acme.id
    _enable_contact(app, acme_id)

    response = client.post('/api/inquiries', json={**VALID, 'event_date': '2027-06-12'}, headers={'X-Org-Slug': 'acme'})
    assert response.status_code == 201

    login(client, 'alice')
    inbox = client.get('/api/admin/inquiries').json
    assert inbox['unread'] == 1
    item = inbox['inquiries'][0]
    assert (item['name'], item['service'], item['event_date']) == ('Taylor', 'Weddings', '2027-06-12')

    client.put(f"/api/admin/inquiries/{item['id']}", json={'is_read': True, 'is_archived': True})
    assert client.get('/api/admin/inquiries').json['unread'] == 0
    assert len(client.get('/api/admin/inquiries?status=archived').json['inquiries']) == 1
    with app.app_context():
        assert Inquiry.query.filter_by(organization_id=acme_id).count() == 1
