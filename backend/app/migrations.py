"""Schema and data migrations that run on application startup.

`db.create_all()` creates any missing tables but never alters existing ones,
so every column, index or data change for an existing database lives here as
an ordered step. Each step is recorded in `schema_migrations` once it has
run, and is also written to be idempotent (it inspects the live schema
before changing it) so a fresh database built by create_all passes through
safely. Under gunicorn `preload_app = True` means this runs once, in the
master process, before workers fork.
"""
import os
import shutil
from datetime import datetime

from flask import current_app
from sqlalchemy import inspect, text

from app.models import (
    db, Gallery, GalleryCredit, Organization, OrganizationDomain, SchemaMigration, SiteSettings,
)
from app.services.org_settings import clean_settings, normalize_domain, is_valid_domain
from app.utils.helpers import slugify


def _dialect():
    return db.engine.dialect.name


def _columns(table):
    return {c['name'] for c in inspect(db.engine).get_columns(table)}


def _add_columns(table, definitions):
    existing = _columns(table)
    for name, ddl in definitions.items():
        if name not in existing:
            db.session.execute(text(f'ALTER TABLE {table} ADD COLUMN {name} {ddl}'))
    db.session.commit()


def migrate_photographer_instagram():
    # Galleries used to store a single photographer_instagram column. Move any
    # existing values into gallery_credits as Photographer credits, then drop
    # the old column.
    if 'photographer_instagram' not in _columns('galleries'):
        return

    rows = db.session.execute(text(
        "SELECT id, photographer_instagram FROM galleries "
        "WHERE photographer_instagram IS NOT NULL AND photographer_instagram != ''"
    )).all()
    for gallery_id, instagram in rows:
        db.session.add(GalleryCredit(
            gallery_id=gallery_id,
            role=GalleryCredit.DEFAULT_ROLE,
            instagram=instagram,
            order=0,
        ))
    db.session.commit()

    db.session.execute(text("ALTER TABLE galleries DROP COLUMN photographer_instagram"))
    db.session.commit()


def add_organization_columns():
    _add_columns('admins', {
        'is_super_admin': 'BOOLEAN NOT NULL DEFAULT 0',
        'organization_id': 'INTEGER NULL',
        'role': "VARCHAR(20) NOT NULL DEFAULT 'admin'",
        'last_login_at': 'DATETIME NULL',
    })
    _add_columns('galleries', {
        'organization_id': 'INTEGER NULL',
        'category': 'VARCHAR(100) NULL',
        'is_featured': 'BOOLEAN NOT NULL DEFAULT 0',
        'display_theme': 'VARCHAR(30) NULL',
        'lock_cover': 'BOOLEAN NOT NULL DEFAULT 1',
    })
    _add_columns('audit_logs', {'organization_id': 'INTEGER NULL'})


def _legacy_site_settings():
    keys = ('site_title', 'site_heading', 'gallery_card_aspect_ratio')
    return {key: SiteSettings.get(key) for key in keys}


def _copy_legacy_favicon(org):
    legacy = os.path.join(current_app.config['GALLERY_DATA_PATH'], 'site', 'favicon.ico')
    if not os.path.exists(legacy):
        return
    target_dir = os.path.join(current_app.config['ORG_DATA_PATH'], str(org.id))
    os.makedirs(target_dir, exist_ok=True)
    shutil.copy2(legacy, os.path.join(target_dir, 'favicon.ico'))
    org.favicon_filename = 'favicon.ico'


def _default_domain():
    domain = normalize_domain(os.environ.get('DOMAIN', ''))
    if not domain or domain == 'localhost' or not is_valid_domain(domain):
        return None
    return domain


def create_default_organization():
    """Turn the single-site configuration into the first organization."""
    if Organization.query.first() is not None:
        return

    legacy = _legacy_site_settings()
    name = legacy['site_heading'] or legacy['site_title'] or 'Photo Gallery'
    org = Organization(
        name=name,
        slug=slugify(name)[:100] or 'main',
        is_default=True,
        theme='neon',
        settings=clean_settings({
            'site_title': legacy['site_title'] or '',
            'card_aspect_ratio': legacy['gallery_card_aspect_ratio'] or '4x5',
            'galleries_heading': 'Photo Galleries',
        }),
    )
    domain = _default_domain()
    if domain:
        org.domains.append(OrganizationDomain(domain=domain, is_primary=True))
    db.session.add(org)
    db.session.flush()
    _copy_legacy_favicon(org)
    db.session.commit()
    current_app.logger.info('Created default organization %r (id %s)', org.name, org.id)


def assign_legacy_records():
    """Existing galleries join the default org; existing admins become super admins."""
    org = Organization.query.filter_by(is_default=True).first()
    if org is None:
        return
    db.session.execute(
        text('UPDATE galleries SET organization_id = :org WHERE organization_id IS NULL'), {'org': org.id})
    # Before organizations existed every admin could manage everything, so
    # they keep that reach as super admins with the default org as home.
    # Raw SQL: the Admin model includes columns added by later migrations.
    has_super = db.session.execute(text('SELECT 1 FROM admins WHERE is_super_admin = 1 LIMIT 1')).first()
    if not has_super:
        db.session.execute(text(
            "UPDATE admins SET is_super_admin = 1, organization_id = :org, role = 'admin' "
            'WHERE organization_id IS NULL'), {'org': org.id})
    db.session.commit()


def _index_names(table):
    insp = inspect(db.engine)
    names = {ix['name']: ix for ix in insp.get_indexes(table)}
    for uc in insp.get_unique_constraints(table):
        names.setdefault(uc['name'], {'name': uc['name'], 'unique': True, 'column_names': uc['column_names']})
    return names


def _drop_index(table, name):
    if _dialect() in ('mysql', 'mariadb'):
        db.session.execute(text(f'ALTER TABLE {table} DROP INDEX {name}'))
    else:
        db.session.execute(text(f'DROP INDEX {name}'))


def scope_gallery_slugs_to_organization():
    """Gallery slugs become unique per organization instead of globally."""
    indexes = _index_names('galleries')
    for name, ix in list(indexes.items()):
        if ix.get('unique') and ix.get('column_names') == ['slug'] and name:
            _drop_index('galleries', name)
            indexes.pop(name)
    if not any(ix.get('column_names') == ['slug'] for ix in indexes.values()):
        db.session.execute(text('CREATE INDEX ix_galleries_slug ON galleries (slug)'))
    if 'uq_gallery_org_slug' not in indexes:
        db.session.execute(text('CREATE UNIQUE INDEX uq_gallery_org_slug ON galleries (organization_id, slug)'))
    if not any(ix.get('column_names') == ['organization_id'] for ix in indexes.values()):
        db.session.execute(text('CREATE INDEX ix_galleries_organization_id ON galleries (organization_id)'))
    db.session.commit()


def _has_foreign_key(table, column):
    return any(column in fk['constrained_columns'] for fk in inspect(db.engine).get_foreign_keys(table))


def enforce_organization_foreign_keys():
    """NOT NULL + foreign keys for columns added by ALTER TABLE (MariaDB only).

    SQLite cannot add constraints to existing columns; fresh databases get
    them from create_all anyway.
    """
    if _dialect() not in ('mysql', 'mariadb'):
        return
    column = next(c for c in inspect(db.engine).get_columns('galleries') if c['name'] == 'organization_id')
    if column['nullable']:
        db.session.execute(text('ALTER TABLE galleries MODIFY organization_id INTEGER NOT NULL'))
    if not _has_foreign_key('galleries', 'organization_id'):
        db.session.execute(text(
            'ALTER TABLE galleries ADD CONSTRAINT fk_galleries_organization '
            'FOREIGN KEY (organization_id) REFERENCES organizations (id)'))
    if not _has_foreign_key('admins', 'organization_id'):
        db.session.execute(text(
            'ALTER TABLE admins ADD CONSTRAINT fk_admins_organization '
            'FOREIGN KEY (organization_id) REFERENCES organizations (id)'))
    if not any(ix.get('column_names') == ['organization_id'] for ix in _index_names('admins').values()):
        db.session.execute(text('CREATE INDEX ix_admins_organization_id ON admins (organization_id)'))
    db.session.commit()


def add_proofing_columns():
    _add_columns('galleries', {
        'proofing_enabled': 'BOOLEAN NOT NULL DEFAULT 0',
        'proofing_limit': 'INTEGER NULL',
        'share_token': 'VARCHAR(64) NULL',
    })
    if not any(ix.get('column_names') == ['share_token'] for ix in _index_names('galleries').values()):
        db.session.execute(text('CREATE UNIQUE INDEX uq_galleries_share_token ON galleries (share_token)'))
    db.session.commit()


def add_security_and_jobs_columns():
    _add_columns('admins', {
        'session_token': 'VARCHAR(64) NULL',
        'totp_secret': 'VARCHAR(64) NULL',
        'totp_enabled': 'BOOLEAN NOT NULL DEFAULT 0',
        'totp_enabled_at': 'DATETIME NULL',
        'totp_last_counter': 'BIGINT NULL',
        'recovery_codes': 'JSON NULL',
        'notification_prefs': 'JSON NULL',
        'password_changed_at': 'DATETIME NULL',
    })
    _add_columns('organizations', {'quota_alert_level': 'INTEGER NOT NULL DEFAULT 0'})


def seed_memberships():
    """Each account's single organization and role becomes its first membership."""
    db.session.execute(text(
        'INSERT INTO organization_memberships (admin_id, organization_id, role, created_at) '
        'SELECT a.id, a.organization_id, a.role, a.created_at FROM admins a '
        'WHERE a.organization_id IS NOT NULL AND NOT EXISTS ('
        '  SELECT 1 FROM organization_memberships m WHERE m.admin_id = a.id AND m.organization_id = a.organization_id)'))
    db.session.commit()


def add_mail_account_scopes():
    _add_columns('mail_accounts', {'scopes': 'TEXT NULL'})


def add_photographer_instagram():
    _add_columns('organizations', {'photographer_instagram': 'VARCHAR(100) NULL', 'drive_gallery_defaults': 'JSON NULL'})


def add_gallery_landing_position():
    _add_columns('galleries', {'landing_position': 'INTEGER NULL'})


def add_gallery_featured_position():
    _add_columns('galleries', {'featured_position': 'INTEGER NULL'})


# Append only. Ids are stored in schema_migrations, so never rename one.
# Steps must not query models through the ORM for tables that a *later* step
# alters: the model already has the new columns, the database doesn't yet.
MIGRATIONS = [
    ('0001_photographer_instagram_to_credits', migrate_photographer_instagram),
    ('0002_organization_columns', add_organization_columns),
    ('0003_default_organization', create_default_organization),
    ('0004_assign_legacy_records', assign_legacy_records),
    ('0005_gallery_slug_per_organization', scope_gallery_slugs_to_organization),
    ('0006_organization_foreign_keys', enforce_organization_foreign_keys),
    ('0007_gallery_proofing', add_proofing_columns),
    ('0008_two_factor_notifications_jobs', add_security_and_jobs_columns),
    ('0009_organization_memberships', seed_memberships),
    ('0010_google_account_scopes', add_mail_account_scopes),
    ('0011_organization_drive_sync_columns', add_photographer_instagram),
    ('0012_gallery_landing_position', add_gallery_landing_position),
    ('0013_gallery_featured_position', add_gallery_featured_position),
]


def run_migrations():
    applied = {m.id for m in SchemaMigration.query.all()}
    for migration_id, step in MIGRATIONS:
        if migration_id in applied:
            continue
        current_app.logger.info('Applying migration %s', migration_id)
        step()
        db.session.add(SchemaMigration(id=migration_id, applied_at=datetime.utcnow()))
        db.session.commit()
    # A database with no organizations at all (e.g. everything was deleted
    # by hand) still needs one for the public site to resolve.
    if Organization.query.first() is None:
        create_default_organization()
