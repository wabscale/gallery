import json

from app.services.traefik_sync import build_config, sync_traefik_domains
from app.models import db, Organization, OrganizationDomain


def test_build_config_routes_every_domain_to_both_services():
    config = build_config({'jane.photo'}, 'letsencrypt')
    routers = config['http']['routers']
    assert routers['org-jane-photo-web']['service'] == 'frontend@docker'
    assert routers['org-jane-photo-api']['middlewares'] == ['api-ratelimit@docker']
    assert all(r['tls'] == {'certResolver': 'letsencrypt'} for r in routers.values())
    assert all(r['rule'].startswith('Host(`jane.photo`)') for r in routers.values())


def test_empty_config_is_valid():
    # An empty http section is rejected by Traefik; an empty document is accepted.
    assert build_config(set(), 'letsencrypt') == {}


def test_sync_skips_primary_domain(app, tmp_path):
    app.config.update(TRAEFIK_DYNAMIC_DIR=str(tmp_path), PRIMARY_DOMAIN='main.example.com')
    with app.app_context():
        org = Organization.query.first()
        org.domains.append(OrganizationDomain(domain='main.example.com', is_primary=True))
        org.domains.append(OrganizationDomain(domain='alt.example.com'))
        db.session.commit()
        assert sync_traefik_domains()
    rules = {r['rule'] for r in json.loads((tmp_path / 'organizations.yml').read_text())['http']['routers'].values()}
    assert all('alt.example.com' in rule for rule in rules)
