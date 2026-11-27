"""Startup migrations against a database created before organizations existed."""
import os
import sqlite3

from app import create_app
from app.config import config, TestConfig
from app.models import db, Admin, Gallery, Organization, SchemaMigration
from sqlalchemy import inspect

LEGACY_SCHEMA = """
CREATE TABLE admins (id INTEGER PRIMARY KEY, username VARCHAR(80) NOT NULL UNIQUE, email VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL, is_active BOOLEAN NOT NULL, created_at DATETIME NOT NULL);
CREATE TABLE galleries (id INTEGER PRIMARY KEY, name VARCHAR(200) NOT NULL, description TEXT, slug VARCHAR(200) NOT NULL,
  is_public BOOLEAN NOT NULL, password_hash VARCHAR(255), allow_download BOOLEAN NOT NULL, thumbnail_only BOOLEAN NOT NULL,
  collect_emails BOOLEAN NOT NULL, watermark_enabled BOOLEAN NOT NULL, watermark_opacity INTEGER NOT NULL,
  watermark_text VARCHAR(200), watermark_position VARCHAR(30) NOT NULL, watermark_position_thumbnail VARCHAR(30) NOT NULL,
  watermark_color VARCHAR(7) NOT NULL, watermark_font VARCHAR(30) NOT NULL, watermark_font_size INTEGER NOT NULL,
  watermark_type VARCHAR(10) NOT NULL, watermark_image_path VARCHAR(500), watermark_repeat VARCHAR(10) NOT NULL,
  watermark_spacing INTEGER NOT NULL, watermark_grid_angle INTEGER NOT NULL, watermark_quality INTEGER NOT NULL,
  thumbnail_quality INTEGER NOT NULL, image_sort VARCHAR(30) NOT NULL, thumbnail_aspect_ratio VARCHAR(10) NOT NULL,
  hover_animation VARCHAR(20) NOT NULL, cover_image_id INTEGER, owner_id INTEGER NOT NULL REFERENCES admins(id),
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, photographer_instagram VARCHAR(100));
CREATE UNIQUE INDEX ix_galleries_slug ON galleries (slug);
CREATE TABLE audit_logs (id INTEGER PRIMARY KEY, admin_id INTEGER NOT NULL, action VARCHAR(100) NOT NULL,
  resource_type VARCHAR(50) NOT NULL, resource_id INTEGER, details JSON, ip_address VARCHAR(45), created_at DATETIME NOT NULL);
CREATE TABLE site_settings (key VARCHAR(100) PRIMARY KEY, value TEXT);
INSERT INTO admins VALUES (1, 'jc', 'jc@example.com', 'x', 1, '2026-01-01 00:00:00');
INSERT INTO galleries VALUES (1, 'Summer', NULL, 'summer', 1, NULL, 1, 0, 0, 0, 30, NULL, 'bottom_right', 'bottom_right',
  '#ffffff', 'dejavu_sans', 0, 'text', NULL, 'none', 100, 0, 95, 85, 'name_asc', '4x5', 'crossfade', NULL, 1,
  '2026-01-01 00:00:00', '2026-01-01 00:00:00', 'jcphoto');
INSERT INTO site_settings VALUES ('site_heading', 'JC Photography'), ('site_title', 'JC Photo'),
  ('gallery_card_aspect_ratio', '1x1');
"""


def test_legacy_database_is_upgraded(tmp_path, monkeypatch):
    path = tmp_path / 'legacy.db'
    with sqlite3.connect(path) as conn:
        conn.executescript(LEGACY_SCHEMA)
    favicon_dir = os.path.join(TestConfig.GALLERY_DATA_PATH, 'site')
    os.makedirs(favicon_dir, exist_ok=True)
    with open(os.path.join(favicon_dir, 'favicon.ico'), 'wb') as f:
        f.write(b'ico')

    legacy = type('LegacyConfig', (TestConfig,), {'SQLALCHEMY_DATABASE_URI': f'sqlite:///{path}'})
    monkeypatch.setitem(config, 'legacy', legacy)
    monkeypatch.setenv('DOMAIN', 'photos.example.com')

    for _ in range(2):  # second boot must be a no-op
        app = create_app('legacy')
        with app.app_context():
            org = Organization.query.one()
            assert org.name == 'JC Photography' and org.is_default
            assert org.settings['site_title'] == 'JC Photo'
            assert org.settings['card_aspect_ratio'] == '1x1'
            assert [d.domain for d in org.domains] == ['photos.example.com']
            assert org.favicon_filename == 'favicon.ico'

            admin = db.session.get(Admin, 1)
            assert admin.is_super_admin and admin.organization_id == org.id
            assert [(m.organization_id, m.role) for m in admin.memberships] == [(org.id, 'admin')]

            gallery = db.session.get(Gallery, 1)
            assert gallery.organization_id == org.id and gallery.lock_cover and not gallery.proofing_enabled
            assert gallery.credits[0].instagram == 'jcphoto'

            indexes = {ix['name']: ix for ix in inspect(db.engine).get_indexes('galleries')}
            assert indexes['uq_gallery_org_slug']['unique']
            assert not indexes['ix_galleries_slug']['unique']
            assert SchemaMigration.query.count() == 10
            db.session.remove()
