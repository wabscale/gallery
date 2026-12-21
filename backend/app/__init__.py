import logging
import os
from flask import Flask
from flask_login import LoginManager
from flask_bcrypt import Bcrypt
from flask_compress import Compress
from flask_caching import Cache
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix

from app.config import config
from app.models import db, Admin

login_manager = LoginManager()
bcrypt = Bcrypt()
compress = Compress()
cache = Cache()


def _configure_logging(app):
    # Route app logs (including tracebacks) to the container's stdout/stderr.
    # Under gunicorn, reuse its error-log handlers so everything lands in one
    # stream; otherwise attach a plain StreamHandler for CLI/test runs.
    gunicorn_logger = logging.getLogger('gunicorn.error')
    if gunicorn_logger.handlers:
        app.logger.handlers = gunicorn_logger.handlers
        app.logger.setLevel(gunicorn_logger.level)
    else:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter(
            '[%(asctime)s] %(levelname)s in %(module)s: %(message)s'))
        app.logger.addHandler(handler)
        app.logger.setLevel(logging.INFO)


def _configure_login(app):
    login_manager.login_view = 'admin.login'
    # 'basic', not 'strong': strong mode ties a login to the client IP and logs
    # the user out whenever it changes, which mobile networks do constantly
    # (carrier NAT, IPv6 address rotation, Wi-Fi to cellular handoffs).
    login_manager.session_protection = app.config['SESSION_PROTECTION']

    @login_manager.user_loader
    def load_user(user_id):
        # IDs are "<id>:<session_token>" (see Admin.get_id). Logins from before
        # two-factor existed carry a bare id and must sign in again.
        admin_id, _, token = user_id.partition(':')
        admin = db.session.get(Admin, int(admin_id)) if admin_id.isdigit() else None
        if admin is None or not token or token != admin.session_token:
            return None
        return admin


def _startup(app):
    db.create_all()

    from app.migrations import run_migrations
    run_migrations()

    from app.services.traefik_sync import sync_traefik_domains
    sync_traefik_domains()

    # Gunicorn preloads the app and forks workers from this process. Close
    # the connections opened above so no two workers share a MariaDB socket
    # (shared sockets interleave replies and corrupt query results).
    # (SQLite has no server sockets, and disposing would drop in-memory test DBs.)
    db.session.remove()
    if db.engine.dialect.name != 'sqlite':
        db.engine.dispose()


def _register_blueprints(app):
    from app.api import (
        galleries, admin_galleries, images, admin, downloads, site, org_admin, platform, proofing, account, jobs,
        platform_email, seo, admin_drive_sync, account_links, landing_order, image_order,
    )
    for module in (galleries, admin_galleries, images, admin, downloads, site, org_admin, platform, proofing,
                   account, jobs, platform_email, seo, admin_drive_sync, account_links, landing_order,
                   image_order):
        app.register_blueprint(module.bp)


def create_app(config_name=None, run_startup=True):
    """run_startup=False skips schema migrations and Traefik sync (the worker uses it)."""
    if config_name is None:
        config_name = os.environ.get('FLASK_ENV', 'production')

    app = Flask(__name__)
    app.config.from_object(config[config_name])

    _configure_logging(app)

    # Behind Traefik (or any reverse proxy) the socket peer is the proxy, so
    # request.remote_addr would be the proxy IP. Trust the X-Forwarded-* headers
    # for the configured number of proxy hops so remote_addr is the real client.
    proxy_hops = app.config['PROXY_FIX_HOPS']
    if proxy_hops:
        app.wsgi_app = ProxyFix(
            app.wsgi_app, x_for=proxy_hops, x_proto=proxy_hops,
            x_host=proxy_hops, x_port=proxy_hops
        )

    db.init_app(app)
    login_manager.init_app(app)
    bcrypt.init_app(app)
    compress.init_app(app)
    cache.init_app(app)
    CORS(app, origins=app.config['CORS_ORIGINS'], supports_credentials=True)

    _configure_login(app)

    with app.app_context():
        for key in ('GALLERY_DATA_PATH', 'TEMP_UPLOAD_PATH', 'ZIP_OUTPUT_PATH', 'ORG_DATA_PATH'):
            os.makedirs(app.config[key], exist_ok=True)

        if run_startup:
            _startup(app)

        _register_blueprints(app)

    return app
