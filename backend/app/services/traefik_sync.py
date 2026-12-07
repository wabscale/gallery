"""Publish organization domains to Traefik.

The main DOMAIN is routed by the docker labels in compose.yml. Every other
organization domain is written to a Traefik file-provider config, which
Traefik watches; it then routes the host to the same backend/frontend
services and requests a Let's Encrypt certificate for it. The file is JSON,
which is valid YAML, so no YAML library is needed.
"""
import json
import os
import re

from flask import current_app

from app.models import OrganizationDomain

FILENAME = 'organizations.yml'

# (suffix, path matcher, docker service, middleware, priority) mirroring the
# routers declared as labels on the backend and frontend services.
ROUTES = (
    ('images', 'PathPrefix(`/images`)', 'backend', 'images-ratelimit', 200),
    ('download-file', 'PathPrefix(`/api/downloads`)', 'backend', 'download-ratelimit', 300),
    ('download', 'PathPrefix(`/api/galleries`) && PathRegexp(`^/api/galleries/[^/]+/download$`)',
     'backend', 'download-ratelimit', 300),
    ('api', 'PathPrefix(`/api`)', 'backend', 'api-ratelimit', 100),
    ('web', 'PathPrefix(`/`)', 'frontend', None, 1),
)


def _router_key(domain):
    return 'org-' + re.sub(r'[^a-z0-9]+', '-', domain).strip('-')


def build_config(domains, cert_resolver):
    routers = {}
    for domain in sorted(domains):
        key = _router_key(domain)
        for suffix, matcher, service, middleware, priority in ROUTES:
            router = {
                'rule': f'Host(`{domain}`) && {matcher}',
                'entryPoints': ['websecure'],
                'service': f'{service}@docker',
                'priority': priority,
                'tls': {'certResolver': cert_resolver},
            }
            if middleware:
                router['middlewares'] = [f'{middleware}@docker']
            routers[f'{key}-{suffix}'] = router
    # Traefik rejects both an empty routers map and an empty http section ("http cannot be a
    # standalone element"), and that error blocks every other file in its config directory
    # (e.g. other apps' middlewares on a shared proxy). With no domains, write an empty file.
    return {'http': {'routers': routers}} if routers else {}


def sync_traefik_domains():
    """Rewrite the dynamic config from the database. No-op when disabled."""
    directory = current_app.config.get('TRAEFIK_DYNAMIC_DIR')
    if not directory:
        return False
    primary = (current_app.config.get('PRIMARY_DOMAIN') or '').lower()
    domains = {d.domain for d in OrganizationDomain.query.all() if d.domain != primary}
    config = build_config(domains, current_app.config['TRAEFIK_CERT_RESOLVER'])

    os.makedirs(directory, exist_ok=True)
    target = os.path.join(directory, FILENAME)
    temp = f'{target}.tmp'
    with open(temp, 'w') as f:
        json.dump(config, f, indent=2)
    # Atomic swap so Traefik never reads a half-written file.
    os.replace(temp, target)
    current_app.logger.info('Published %d organization domain(s) to Traefik', len(domains))
    return True
