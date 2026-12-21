import os
from datetime import timedelta


class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY')
    SQLALCHEMY_DATABASE_URI = os.environ.get('DATABASE_URL')
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        'pool_pre_ping': True,
        'pool_recycle': 300,
        # MariaDB 11.6+ defaults to innodb_snapshot_isolation, which aborts a
        # REPEATABLE READ transaction (error 1020) when it updates a row another
        # connection changed since it read it, e.g. a job and a request saving
        # the same record. READ COMMITTED always works on the latest row.
        'isolation_level': 'READ COMMITTED',
    }

    REDIS_URL = os.environ.get('REDIS_URL')

    CACHE_TYPE = 'redis'
    CACHE_REDIS_URL = os.environ.get('REDIS_URL')
    CACHE_DEFAULT_TIMEOUT = 3600

    SESSION_COOKIE_SECURE = os.environ.get('FLASK_ENV') == 'production'
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = 'Lax'
    PERMANENT_SESSION_LIFETIME = timedelta(days=7)

    SESSION_PROTECTION = 'basic'
    REMEMBER_COOKIE_DURATION = timedelta(days=30)
    REMEMBER_COOKIE_SECURE = SESSION_COOKIE_SECURE
    REMEMBER_COOKIE_HTTPONLY = True
    REMEMBER_COOKIE_SAMESITE = 'Lax'

    MAX_UPLOAD_SIZE = int(os.environ.get('MAX_UPLOAD_SIZE', 524288000))
    CHUNK_SIZE = int(os.environ.get('CHUNK_SIZE', 5242880))
    ALLOWED_EXTENSIONS = {'jpg', 'jpeg', 'png', 'gif', 'webp'}

    GALLERY_DATA_PATH = '/app/data/galleries'
    TEMP_UPLOAD_PATH = '/app/data/temp'
    ZIP_OUTPUT_PATH = '/app/data/zips'
    ORG_DATA_PATH = '/app/data/orgs'

    # The deployment's main domain. Its routes come from the compose labels;
    # every other organization domain is published to Traefik through a
    # generated file-provider config in TRAEFIK_DYNAMIC_DIR (empty disables).
    PRIMARY_DOMAIN = os.environ.get('DOMAIN', '')
    TRAEFIK_DYNAMIC_DIR = os.environ.get('TRAEFIK_DYNAMIC_DIR', '')
    TRAEFIK_CERT_RESOLVER = os.environ.get('TRAEFIK_CERT_RESOLVER', 'letsencrypt')

    CORS_ORIGINS = os.environ.get('CORS_ORIGINS', '*').split(',')

    # Number of trusted reverse proxies (e.g. Traefik) in front of the app.
    # Controls how many values ProxyFix trusts from X-Forwarded-* headers so
    # that request.remote_addr resolves to the real client IP. Set to match
    # your deployment; 0 disables proxy header trust.
    PROXY_FIX_HOPS = int(os.environ.get('PROXY_FIX_HOPS', 1))

    # Outgoing email. A super admin connects a Google account from the
    # platform System page and mail is sent through the Gmail API. Create an
    # OAuth client (type "Web application") in Google Cloud and register
    # <PUBLIC_BASE_URL>/api/platform/email/google/callback as a redirect URI.
    GOOGLE_CLIENT_ID = os.environ.get('GOOGLE_CLIENT_ID', '')
    GOOGLE_CLIENT_SECRET = os.environ.get('GOOGLE_CLIENT_SECRET', '')

    # Optional SMTP fallback, used only when no Google account is connected.
    # SMTP_SECURITY: starttls | ssl | none.
    SMTP_HOST = os.environ.get('SMTP_HOST', '')
    SMTP_PORT = int(os.environ.get('SMTP_PORT', 587))
    SMTP_USERNAME = os.environ.get('SMTP_USERNAME', '')
    SMTP_PASSWORD = os.environ.get('SMTP_PASSWORD', '')
    SMTP_SECURITY = os.environ.get('SMTP_SECURITY', 'starttls').lower()
    SMTP_TIMEOUT = int(os.environ.get('SMTP_TIMEOUT', 20))
    MAIL_FROM = os.environ.get('MAIL_FROM', '')
    MAIL_FROM_NAME = os.environ.get('MAIL_FROM_NAME', 'Gallery')
    # Base URL for links in emails when an organization has no domain of its own.
    PUBLIC_BASE_URL = os.environ.get('PUBLIC_BASE_URL') or (
        f"https://{os.environ['DOMAIN']}" if os.environ.get('DOMAIN') else 'http://localhost')

    # Background jobs (python-rq). With TASKS_EAGER jobs run inline instead
    # of on the worker, which tests use.
    TASKS_EAGER = os.environ.get('TASKS_EAGER', '').lower() in ('1', 'true', 'yes')
    ZIP_PREBUILD_DELAY_SECONDS = int(os.environ.get('ZIP_PREBUILD_DELAY_SECONDS', 120))
    # Rebuild cached copies this long after the last thumbnail/watermark setting change.
    REGENERATE_DELAY_SECONDS = int(os.environ.get('REGENERATE_DELAY_SECONDS', 15))

    # Two-factor authentication
    TOTP_ISSUER = os.environ.get('TOTP_ISSUER', '')
    TWO_FACTOR_PENDING_SECONDS = 600
    TWO_FACTOR_MAX_ATTEMPTS = 5

    COMPRESS_MIMETYPES = [
        'text/html',
        'text/css',
        'text/xml',
        'text/plain',
        'application/json',
        'application/javascript',
        'image/svg+xml',
    ]
    COMPRESS_ALGORITHM = ['br', 'gzip', 'deflate']
    COMPRESS_MIN_SIZE = 500
    COMPRESS_LEVEL = 6
    COMPRESS_BR_LEVEL = 4


class DevelopmentConfig(Config):
    DEBUG = True
    TESTING = False


class ProductionConfig(Config):
    DEBUG = False
    TESTING = False


class TestConfig(Config):
    TESTING = True
    SECRET_KEY = 'test-secret-key'
    SQLALCHEMY_DATABASE_URI = 'sqlite:///:memory:'
    SQLALCHEMY_ENGINE_OPTIONS = {}
    WTF_CSRF_ENABLED = False
    CACHE_TYPE = 'SimpleCache'
    SESSION_COOKIE_SECURE = False
    REMEMBER_COOKIE_SECURE = False
    PROXY_FIX_HOPS = 0
    _DATA_ROOT = os.environ.get('GALLERY_TEST_DATA', '/tmp/gallery-test-data')
    GALLERY_DATA_PATH = os.path.join(_DATA_ROOT, 'galleries')
    TEMP_UPLOAD_PATH = os.path.join(_DATA_ROOT, 'temp')
    ZIP_OUTPUT_PATH = os.path.join(_DATA_ROOT, 'zips')
    ORG_DATA_PATH = os.path.join(_DATA_ROOT, 'orgs')
    TRAEFIK_DYNAMIC_DIR = ''
    TASKS_EAGER = True
    SMTP_HOST = ''
    MAIL_FROM = 'gallery@example.com'
    PUBLIC_BASE_URL = 'https://gallery.example.com'


config = {
    'development': DevelopmentConfig,
    'production': ProductionConfig,
    'test': TestConfig,
    'default': ProductionConfig
}
