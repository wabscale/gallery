"""Accounts in several organizations, super admin demotion, moving galleries."""
from app.models import db, Admin, Gallery, Organization, PageView
from tests.conftest import make_admin, make_org, make_gallery, login


def _orgs(app):
    with app.app_context():
        default = Organization.query.filter_by(is_default=True).one()
        acme = make_org('acme')
        boss = make_admin('boss', default, super_admin=True)
        make_gallery(default, boss, 'Main Gallery', is_public=True)
        make_gallery(acme, boss, 'Acme Gallery', is_public=True)
        return default.id, acme.id


def _member(app, username, *roles):
    """roles: (org_id, role) pairs; the first one is the home organization."""
    from app.services.members import add_membership
    with app.app_context():
        user = make_admin(username, db.session.get(Organization, roles[0][0]), role=roles[0][1])
        for org_id, role in roles[1:]:
            add_membership(user, org_id, role)
        db.session.commit()
        return user.id


def _ctx(org_id):
    return {'X-Org-Context': str(org_id)}


def test_admin_of_two_organizations_switches_between_them(app, client):
    main_id, acme_id = _orgs(app)
    _member(app, 'casey', (main_id, 'admin'), (acme_id, 'editor'))
    login(client, 'casey')
    context = client.get('/api/auth/context').json
    assert {o['id']: o['role'] for o in context['available']} == {main_id: 'admin', acme_id: 'editor'}

    main = client.get('/api/admin/galleries', headers=_ctx(main_id)).json
    acme = client.get('/api/admin/galleries', headers=_ctx(acme_id)).json
    assert [g['name'] for g in main] == ['Main Gallery'] and [g['name'] for g in acme] == ['Acme Gallery']
    # Role is per organization: admin in one, editor in the other
    assert client.get('/api/auth/me', headers=_ctx(main_id)).json['is_org_admin'] is True
    assert client.get('/api/auth/me', headers=_ctx(acme_id)).json['is_org_admin'] is False
    assert client.put('/api/admin/org', json={'tagline': 'x'}, headers=_ctx(main_id)).status_code == 200
    assert client.put('/api/admin/org', json={'tagline': 'x'}, headers=_ctx(acme_id)).status_code == 403


def test_member_cannot_reach_an_organization_they_do_not_belong_to(app, client):
    main_id, acme_id = _orgs(app)
    _member(app, 'casey', (main_id, 'admin'))
    login(client, 'casey')
    names = [g['name'] for g in client.get('/api/admin/galleries', headers=_ctx(acme_id)).json]
    assert names == ['Main Gallery']  # falls back to their own organization


def test_super_admin_can_be_demoted_to_organization_admin(app, client):
    main_id, acme_id = _orgs(app)
    with app.app_context():
        target = make_admin('former', db.session.get(Organization, main_id), super_admin=True).id
    login(client, 'boss')
    missing = client.put(f'/api/platform/users/{target}', json={'is_super_admin': False, 'memberships': []})
    assert missing.status_code == 400
    demoted = client.put(f'/api/platform/users/{target}', json={
        'is_super_admin': False, 'memberships': [{'organization_id': main_id, 'role': 'admin'},
                                                 {'organization_id': acme_id, 'role': 'admin'}]})
    assert demoted.status_code == 200, demoted.json
    assert demoted.json['is_super_admin'] is False
    assert sorted(m['organization_id'] for m in demoted.json['memberships']) == [main_id, acme_id]

    former = app.test_client()
    login(former, 'former')
    assert former.get('/api/platform/organizations').status_code == 403
    assert former.get('/api/admin/galleries', headers=_ctx(acme_id)).status_code == 200


def test_removing_a_multi_org_member_keeps_their_account(app, client):
    main_id, acme_id = _orgs(app)
    casey = _member(app, 'casey', (main_id, 'editor'), (acme_id, 'admin'))
    solo = _member(app, 'solo', (main_id, 'editor'))
    login(client, 'boss')
    removed = client.delete(f'/api/admin/members/{casey}', headers=_ctx(main_id)).json
    assert removed['account_deleted'] is False
    gone = client.delete(f'/api/admin/members/{solo}', headers=_ctx(main_id)).json
    assert gone['account_deleted'] is True
    with app.app_context():
        user = db.session.get(Admin, casey)
        assert [m.organization_id for m in user.memberships] == [acme_id] and user.organization_id == acme_id
        assert db.session.get(Admin, solo) is None


def test_org_admin_cannot_change_account_of_someone_in_other_orgs(app, client):
    main_id, acme_id = _orgs(app)
    _member(app, 'owner', (main_id, 'admin'))
    casey = _member(app, 'casey', (main_id, 'editor'), (acme_id, 'admin'))
    login(client, 'owner')
    assert client.put(f'/api/admin/members/{casey}', json={'password': 'new-password-1'}).status_code == 403
    promoted = client.put(f'/api/admin/members/{casey}', json={'role': 'admin'})
    assert promoted.status_code == 200 and promoted.json['role'] == 'admin'


def test_platform_adds_existing_user_to_another_organization(app, client):
    main_id, acme_id = _orgs(app)
    casey = _member(app, 'casey', (main_id, 'editor'))
    login(client, 'boss')
    added = client.post(f'/api/platform/organizations/{acme_id}/members', json={'user_id': casey, 'role': 'admin'})
    assert added.status_code == 201 and added.json['role'] == 'admin'
    assert client.post(f'/api/platform/organizations/{acme_id}/members', json={'user_id': casey}).status_code == 409
    members = client.get(f'/api/platform/organizations/{acme_id}').json['members']
    assert [(m['username'], m['role']) for m in members] == [('casey', 'admin')]


def test_gallery_moves_to_another_organization(app, client):
    main_id, acme_id = _orgs(app)
    with app.app_context():
        acme = db.session.get(Organization, acme_id)
        make_gallery(acme, Admin.query.filter_by(username='boss').one(), 'Main Gallery')  # same slug in target
        gallery = Gallery.query.filter_by(organization_id=main_id).one()
        db.session.add(PageView(organization_id=main_id, gallery_id=gallery.id, kind='gallery', visitor_id='v'))
        db.session.commit()
        gallery_id = gallery.id
    login(client, 'boss')
    moved = client.post(f'/api/admin/galleries/{gallery_id}/move', json={'organization_id': acme_id}, headers=_ctx(main_id))
    assert moved.status_code == 200, moved.json
    assert moved.json['slug'] == 'main-gallery-2'
    with app.app_context():
        assert db.session.get(Gallery, gallery_id).organization_id == acme_id
        assert PageView.query.filter_by(gallery_id=gallery_id).one().organization_id == acme_id
    assert client.get('/api/galleries/main-gallery-2', headers={'X-Org-Slug': 'acme'}).status_code == 200


def test_moving_needs_admin_rights_in_both_organizations(app, client):
    main_id, acme_id = _orgs(app)
    _member(app, 'casey', (main_id, 'admin'), (acme_id, 'editor'))
    with app.app_context():
        gallery_id = Gallery.query.filter_by(organization_id=main_id).one().id
    login(client, 'casey')
    denied = client.post(f'/api/admin/galleries/{gallery_id}/move', json={'organization_id': acme_id}, headers=_ctx(main_id))
    assert denied.status_code == 403
    with app.app_context():
        Admin.query.filter_by(username='casey').one().membership_in(acme_id).role = 'admin'
        db.session.commit()
    allowed = client.post(f'/api/admin/galleries/{gallery_id}/move', json={'organization_id': acme_id}, headers=_ctx(main_id))
    assert allowed.status_code == 200


def test_deleting_an_organization_keeps_members_who_belong_elsewhere(app, client):
    main_id, acme_id = _orgs(app)
    casey = _member(app, 'casey', (acme_id, 'admin'), (main_id, 'editor'))
    only_acme = _member(app, 'onlyacme', (acme_id, 'admin'))
    login(client, 'boss')
    assert client.delete(f'/api/platform/organizations/{acme_id}', json={'confirm': 'acme'}).status_code == 200
    with app.app_context():
        user = db.session.get(Admin, casey)
        assert user.organization_id == main_id and [m.organization_id for m in user.memberships] == [main_id]
        assert db.session.get(Admin, only_acme) is None
