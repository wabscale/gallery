from datetime import datetime
from flask_login import UserMixin
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


class Organization(db.Model):
    __tablename__ = 'organizations'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    slug = db.Column(db.String(100), unique=True, nullable=False, index=True)
    tagline = db.Column(db.String(300), nullable=True)
    contact_email = db.Column(db.String(255), nullable=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    is_default = db.Column(db.Boolean, default=False, nullable=False)
    theme = db.Column(db.String(30), default='neon', nullable=False)
    accent_color = db.Column(db.String(7), nullable=True)
    logo_filename = db.Column(db.String(255), nullable=True)
    favicon_filename = db.Column(db.String(255), nullable=True)
    portrait_filename = db.Column(db.String(255), nullable=True)
    storage_quota_mb = db.Column(db.Integer, nullable=True)
    # Credited as Photographer on galleries created for this organization.
    photographer_instagram = db.Column(db.String(100), nullable=True)
    # Settings every gallery created by the Drive sync starts with (services/gallery_defaults).
    drive_gallery_defaults = db.Column(db.JSON, nullable=True)
    # Highest storage warning already emailed (0, 80 or 100 percent).
    quota_alert_level = db.Column(db.Integer, default=0, nullable=False)
    settings = db.Column(db.JSON, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    domains = db.relationship('OrganizationDomain', backref='organization', cascade='all, delete-orphan',
                              order_by='OrganizationDomain.id')
    galleries = db.relationship('Gallery', backref='organization', lazy='dynamic', cascade='all, delete-orphan')
    # Home organization of an account (its default context); access itself
    # comes from memberships.
    home_members = db.relationship('Admin', backref='organization', lazy='dynamic')
    memberships = db.relationship('OrganizationMembership', backref='organization', lazy='dynamic',
                                  cascade='all, delete-orphan')
    page_views = db.relationship('PageView', lazy='dynamic', cascade='all, delete-orphan')
    inquiries = db.relationship('Inquiry', lazy='dynamic', cascade='all, delete-orphan')
    drive_source = db.relationship('DriveSyncSource', uselist=False, cascade='all, delete-orphan')
    drive_folders = db.relationship('DriveSyncFolder', lazy='dynamic', cascade='all, delete-orphan')

    def __repr__(self):
        return f'<Organization {self.slug}>'

    @property
    def primary_domain(self):
        primary = next((d for d in self.domains if d.is_primary), None)
        return (primary or (self.domains[0] if self.domains else None))


class OrganizationDomain(db.Model):
    __tablename__ = 'organization_domains'

    id = db.Column(db.Integer, primary_key=True)
    organization_id = db.Column(db.Integer, db.ForeignKey('organizations.id'), nullable=False, index=True)
    domain = db.Column(db.String(255), unique=True, nullable=False, index=True)
    is_primary = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    def __repr__(self):
        return f'<OrganizationDomain {self.domain}>'


class Admin(UserMixin, db.Model):
    __tablename__ = 'admins'

    ROLES = ('admin', 'editor')

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False, index=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    is_super_admin = db.Column(db.Boolean, default=False, nullable=False)
    organization_id = db.Column(db.Integer, db.ForeignKey('organizations.id'), nullable=True, index=True)
    role = db.Column(db.String(20), default='admin', nullable=False)
    last_login_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    # Part of the login cookie; rotating it signs the user out everywhere.
    session_token = db.Column(db.String(64), nullable=True)
    totp_secret = db.Column(db.String(64), nullable=True)
    totp_enabled = db.Column(db.Boolean, default=False, nullable=False)
    totp_enabled_at = db.Column(db.DateTime, nullable=True)
    totp_last_counter = db.Column(db.BigInteger, nullable=True)
    recovery_codes = db.Column(db.JSON, nullable=True)
    notification_prefs = db.Column(db.JSON, nullable=True)
    password_changed_at = db.Column(db.DateTime, nullable=True)

    # Galleries belong to their organization, so removing a user must not
    # take the galleries with it; the user API reassigns ownership first.
    galleries = db.relationship('Gallery', backref='owner', lazy='dynamic')
    audit_logs = db.relationship('AuditLog', backref='admin', lazy='dynamic', cascade='all, delete-orphan')
    memberships = db.relationship('OrganizationMembership', backref='admin', cascade='all, delete-orphan',
                                  order_by='OrganizationMembership.id')

    def __repr__(self):
        return f'<Admin {self.username}>'

    def membership_in(self, org_id):
        return next((m for m in self.memberships if m.organization_id == org_id), None)

    def role_in(self, org_id):
        """'admin', 'editor' or None. Super admins act as admins everywhere."""
        if self.is_super_admin:
            return 'admin'
        membership = self.membership_in(org_id)
        return membership.role if membership else None

    def is_admin_of(self, org_id):
        return self.role_in(org_id) == 'admin'

    def get_id(self):
        # Flask-Login stores this in the session and remember cookie, so a
        # rotated session_token invalidates every existing login.
        return f'{self.id}:{self.session_token}'


class OrganizationMembership(db.Model):
    """An account's role in one organization; an account can belong to several."""
    __tablename__ = 'organization_memberships'
    __table_args__ = (db.UniqueConstraint('admin_id', 'organization_id', name='uq_membership_admin_org'),)

    ROLES = ('admin', 'editor')

    id = db.Column(db.Integer, primary_key=True)
    admin_id = db.Column(db.Integer, db.ForeignKey('admins.id'), nullable=False, index=True)
    organization_id = db.Column(db.Integer, db.ForeignKey('organizations.id'), nullable=False, index=True)
    role = db.Column(db.String(20), default='admin', nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)


class Gallery(db.Model):
    __tablename__ = 'galleries'
    __table_args__ = (db.UniqueConstraint('organization_id', 'slug', name='uq_gallery_org_slug'),)

    id = db.Column(db.Integer, primary_key=True)
    organization_id = db.Column(db.Integer, db.ForeignKey('organizations.id'), nullable=False, index=True)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    slug = db.Column(db.String(200), nullable=False, index=True)
    category = db.Column(db.String(100), nullable=True)
    is_featured = db.Column(db.Boolean, default=False, nullable=False)
    display_theme = db.Column(db.String(30), nullable=True)
    lock_cover = db.Column(db.Boolean, default=True, nullable=False)
    proofing_enabled = db.Column(db.Boolean, default=False, nullable=False)
    proofing_limit = db.Column(db.Integer, nullable=True)
    share_token = db.Column(db.String(64), nullable=True, unique=True)
    is_public = db.Column(db.Boolean, default=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=True)
    allow_download = db.Column(db.Boolean, default=True, nullable=False)
    thumbnail_only = db.Column(db.Boolean, default=False, nullable=False)
    collect_emails = db.Column(db.Boolean, default=False, nullable=False)
    watermark_enabled = db.Column(db.Boolean, default=False, nullable=False)
    watermark_opacity = db.Column(db.Integer, default=30, nullable=False)
    watermark_text = db.Column(db.String(200), nullable=True)
    watermark_position = db.Column(db.String(30), default='bottom_right', nullable=False)
    watermark_position_thumbnail = db.Column(db.String(30), default='bottom_right', nullable=False)
    watermark_color = db.Column(db.String(7), default='#ffffff', nullable=False)
    watermark_font = db.Column(db.String(30), default='dejavu_sans', nullable=False)
    watermark_font_size = db.Column(db.Integer, default=0, nullable=False)
    watermark_type = db.Column(db.String(10), default='text', nullable=False)
    watermark_image_path = db.Column(db.String(500), nullable=True)
    watermark_repeat = db.Column(db.String(10), default='none', nullable=False)
    watermark_spacing = db.Column(db.Integer, default=100, nullable=False)
    watermark_grid_angle = db.Column(db.Integer, default=0, nullable=False)
    watermark_quality = db.Column(db.Integer, default=95, nullable=False)
    thumbnail_quality = db.Column(db.Integer, default=85, nullable=False)
    image_sort = db.Column(db.String(30), default='name_asc', nullable=False)
    thumbnail_aspect_ratio = db.Column(db.String(10), default='4x5', nullable=False)
    hover_animation = db.Column(db.String(20), default='crossfade', nullable=False)
    cover_image_id = db.Column(db.Integer, nullable=True)
    # Place on the public landing page; NULL galleries follow, newest first.
    landing_position = db.Column(db.Integer, nullable=True)
    # Order within the landing page's Featured section (featured galleries only).
    featured_position = db.Column(db.Integer, nullable=True)
    owner_id = db.Column(db.Integer, db.ForeignKey('admins.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    images = db.relationship('Image', backref='gallery', lazy='dynamic', cascade='all, delete-orphan', order_by='Image.order')
    access_logs = db.relationship('GalleryAccessLog', backref='gallery', lazy='dynamic', cascade='all, delete-orphan')
    credits = db.relationship('GalleryCredit', backref='gallery', cascade='all, delete-orphan', order_by='GalleryCredit.order')
    page_views = db.relationship('PageView', backref='gallery', lazy='dynamic', cascade='all, delete-orphan')
    selections = db.relationship('ProofingSelection', backref='gallery', lazy='dynamic', cascade='all, delete-orphan')

    def __repr__(self):
        return f'<Gallery {self.name}>'

    @property
    def image_count(self):
        return self.images.count()


class GalleryCredit(db.Model):
    __tablename__ = 'gallery_credits'

    DEFAULT_ROLE = 'Photographer'

    id = db.Column(db.Integer, primary_key=True)
    gallery_id = db.Column(db.Integer, db.ForeignKey('galleries.id'), nullable=False, index=True)
    role = db.Column(db.String(100), nullable=False, default=DEFAULT_ROLE)
    instagram = db.Column(db.String(100), nullable=True)
    order = db.Column(db.Integer, default=0, nullable=False)

    def __repr__(self):
        return f'<GalleryCredit {self.role} @{self.instagram}>'


class Image(db.Model):
    __tablename__ = 'images'
    __table_args__ = (db.Index('idx_gallery_order', 'gallery_id', 'order'),)

    id = db.Column(db.Integer, primary_key=True)
    gallery_id = db.Column(db.Integer, db.ForeignKey('galleries.id'), nullable=False, index=True)
    filename = db.Column(db.String(255), nullable=False)
    original_filename = db.Column(db.String(255), nullable=False)
    file_size = db.Column(db.Integer, nullable=False)
    width = db.Column(db.Integer, nullable=False)
    height = db.Column(db.Integer, nullable=False)
    file_path = db.Column(db.String(500), nullable=False)
    is_hidden = db.Column(db.Boolean, default=False, nullable=False)
    order = db.Column(db.Integer, default=0, nullable=False)
    uploaded_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    file_modified_at = db.Column(db.DateTime, nullable=True)
    uploaded_by = db.Column(db.Integer, db.ForeignKey('admins.id'), nullable=False)

    def __repr__(self):
        return f'<Image {self.filename}>'


class GalleryAccessLog(db.Model):
    __tablename__ = 'gallery_access_logs'
    __table_args__ = (
        db.Index('idx_access_gallery_email', 'gallery_id', 'email'),
        db.Index('idx_access_created', 'created_at'),
    )

    id = db.Column(db.Integer, primary_key=True)
    gallery_id = db.Column(db.Integer, db.ForeignKey('galleries.id'), nullable=False, index=True)
    email = db.Column(db.String(255), nullable=False)
    action = db.Column(db.String(50), nullable=False)
    image_id = db.Column(db.Integer, db.ForeignKey('images.id'), nullable=True)
    ip_address = db.Column(db.String(45), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    image = db.relationship('Image', backref='access_logs')

    def __repr__(self):
        return f'<GalleryAccessLog {self.email} {self.action}>'


class ProofingSelection(db.Model):
    """One client's set of favorites in a proofing gallery.

    The client keeps editing it through an opaque token stored in a cookie;
    submitting marks it as ready for the photographer.
    """
    __tablename__ = 'proofing_selections'

    id = db.Column(db.Integer, primary_key=True)
    gallery_id = db.Column(db.Integer, db.ForeignKey('galleries.id'), nullable=False, index=True)
    token = db.Column(db.String(64), unique=True, nullable=False, index=True)
    client_name = db.Column(db.String(200), nullable=False)
    client_email = db.Column(db.String(255), nullable=False)
    note = db.Column(db.Text, nullable=True)
    submitted_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    favorites = db.relationship('ProofingFavorite', backref='selection', cascade='all, delete-orphan',
                                order_by='ProofingFavorite.created_at')


class ProofingFavorite(db.Model):
    __tablename__ = 'proofing_favorites'
    __table_args__ = (db.UniqueConstraint('selection_id', 'image_id', name='uq_favorite_selection_image'),)

    id = db.Column(db.Integer, primary_key=True)
    selection_id = db.Column(db.Integer, db.ForeignKey('proofing_selections.id'), nullable=False, index=True)
    image_id = db.Column(db.Integer, db.ForeignKey('images.id', ondelete='CASCADE'), nullable=False, index=True)
    note = db.Column(db.String(500), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    image = db.relationship('Image', backref=db.backref('favorites', cascade='all, delete-orphan'))


class PageView(db.Model):
    """Anonymous traffic for the public site, used by the analytics dashboards.

    visitor_id is a daily-rotating salted hash of IP and user agent, so it
    counts unique visitors without storing anything that identifies them.
    """
    __tablename__ = 'page_views'
    __table_args__ = (
        db.Index('idx_pv_org_created', 'organization_id', 'created_at'),
        db.Index('idx_pv_gallery_created', 'gallery_id', 'created_at'),
    )

    KINDS = ('landing', 'gallery', 'download')

    id = db.Column(db.Integer, primary_key=True)
    organization_id = db.Column(db.Integer, db.ForeignKey('organizations.id'), nullable=False)
    gallery_id = db.Column(db.Integer, db.ForeignKey('galleries.id'), nullable=True)
    kind = db.Column(db.String(20), nullable=False)
    visitor_id = db.Column(db.String(32), nullable=False)
    referrer = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)


class Inquiry(db.Model):
    __tablename__ = 'inquiries'
    __table_args__ = (db.Index('idx_inquiry_org_created', 'organization_id', 'created_at'),)

    id = db.Column(db.Integer, primary_key=True)
    organization_id = db.Column(db.Integer, db.ForeignKey('organizations.id'), nullable=False)
    name = db.Column(db.String(200), nullable=False)
    email = db.Column(db.String(255), nullable=False)
    phone = db.Column(db.String(50), nullable=True)
    service = db.Column(db.String(200), nullable=True)
    event_date = db.Column(db.String(50), nullable=True)
    message = db.Column(db.Text, nullable=False)
    is_read = db.Column(db.Boolean, default=False, nullable=False)
    is_archived = db.Column(db.Boolean, default=False, nullable=False)
    ip_address = db.Column(db.String(45), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)


class JobRun(db.Model):
    """A background job as the admin UI sees it: what, for whom, how far along."""
    __tablename__ = 'job_runs'
    __table_args__ = (
        db.Index('idx_jobrun_org_created', 'organization_id', 'created_at'),
        db.Index('idx_jobrun_status_created', 'status', 'created_at'),
    )

    KINDS = ('email', 'image', 'zip', 'import', 'maintenance', 'regenerate', 'cleanup')
    ACTIVE = ('queued', 'scheduled', 'running', 'retrying')

    id = db.Column(db.Integer, primary_key=True)
    kind = db.Column(db.String(20), nullable=False)
    title = db.Column(db.String(255), nullable=False)
    organization_id = db.Column(db.Integer, nullable=True)
    gallery_id = db.Column(db.Integer, nullable=True, index=True)
    rq_job_id = db.Column(db.String(64), nullable=True, index=True)
    status = db.Column(db.String(20), default='queued', nullable=False)
    progress = db.Column(db.Integer, default=0, nullable=False)
    detail = db.Column(db.String(500), nullable=True)
    error = db.Column(db.Text, nullable=True)
    attempts = db.Column(db.Integer, default=0, nullable=False)
    meta = db.Column(db.JSON, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    started_at = db.Column(db.DateTime, nullable=True)
    finished_at = db.Column(db.DateTime, nullable=True)


class MailAccount(db.Model):
    """The Google account the platform sends email from (a single row)."""
    __tablename__ = 'mail_accounts'

    id = db.Column(db.Integer, primary_key=True)
    provider = db.Column(db.String(20), default='gmail', nullable=False)
    email = db.Column(db.String(255), nullable=False)
    display_name = db.Column(db.String(255), nullable=True)
    refresh_token_encrypted = db.Column(db.Text, nullable=False)
    access_token_encrypted = db.Column(db.Text, nullable=True)
    access_token_expires_at = db.Column(db.DateTime, nullable=True)
    connected_by_id = db.Column(db.Integer, nullable=True)
    connected_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    last_used_at = db.Column(db.DateTime, nullable=True)
    last_error = db.Column(db.Text, nullable=True)
    last_error_at = db.Column(db.DateTime, nullable=True)
    sent_count = db.Column(db.Integer, default=0, nullable=False)
    # Space-separated OAuth scopes Google granted (Drive imports need drive.readonly).
    scopes = db.Column(db.Text, nullable=True)


class DriveSyncSource(db.Model):
    """An organization's watched Google Drive folder: each subfolder becomes a private gallery."""
    __tablename__ = 'drive_sync_sources'

    INTERVALS = (2, 3, 5, 15, 30, 60, 360, 1440)

    id = db.Column(db.Integer, primary_key=True)
    organization_id = db.Column(db.Integer, db.ForeignKey('organizations.id'), nullable=False, unique=True)
    folder_id = db.Column(db.String(128), nullable=False)
    resource_key = db.Column(db.String(128), nullable=True)
    folder_name = db.Column(db.String(255), nullable=False)
    enabled = db.Column(db.Boolean, default=True, nullable=False)
    interval_minutes = db.Column(db.Integer, default=15, nullable=False)
    created_by_id = db.Column(db.Integer, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    last_checked_at = db.Column(db.DateTime, nullable=True)
    last_synced_at = db.Column(db.DateTime, nullable=True)
    last_error = db.Column(db.Text, nullable=True)
    # JobRun of the sync in progress (or the most recent one).
    current_run_id = db.Column(db.Integer, nullable=True)
    initial_run_id = db.Column(db.Integer, nullable=True)


class DriveSyncFolder(db.Model):
    """One subfolder of the watched folder and the gallery it fills.

    Rows outlive the source and the gallery so a deleted gallery stays
    'ignored' (never re-imported) even if the folder is connected again.
    """
    __tablename__ = 'drive_sync_folders'
    __table_args__ = (db.UniqueConstraint('organization_id', 'drive_folder_id', name='uq_drive_folder_org'),)

    STATUSES = ('linked', 'ignored')

    id = db.Column(db.Integer, primary_key=True)
    organization_id = db.Column(db.Integer, db.ForeignKey('organizations.id'), nullable=False, index=True)
    drive_folder_id = db.Column(db.String(128), nullable=False)
    name = db.Column(db.String(255), nullable=False)
    gallery_id = db.Column(db.Integer, nullable=True, index=True)
    status = db.Column(db.String(20), default='linked', nullable=False)
    photo_count = db.Column(db.Integer, default=0, nullable=False)
    # {drive file id: modifiedTime} of every file already imported or tried,
    # so photos deleted from the gallery are not imported again.
    seen_files = db.Column(db.JSON, nullable=True)
    last_synced_at = db.Column(db.DateTime, nullable=True)
    last_error = db.Column(db.String(500), nullable=True)
    ignored_at = db.Column(db.DateTime, nullable=True)
    ignored_by_id = db.Column(db.Integer, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)


class AccountLink(db.Model):
    """A one-time setup link: an invite to create an account, or a reset of an
    existing one (new password and two-factor). Only a hash of the token is
    stored; an invite has no Admin row until it is used."""
    __tablename__ = 'account_links'

    PURPOSES = ('invite', 'reset')

    id = db.Column(db.Integer, primary_key=True)
    token_hash = db.Column(db.String(64), unique=True, nullable=False)
    purpose = db.Column(db.String(10), nullable=False)
    email = db.Column(db.String(120), nullable=False)
    # What an invite grants: a membership (organization + role) and/or super admin.
    organization_id = db.Column(db.Integer, db.ForeignKey('organizations.id', ondelete='CASCADE'), nullable=True,
                                index=True)
    role = db.Column(db.String(20), nullable=True)
    is_super_admin = db.Column(db.Boolean, default=False, nullable=False)
    # Whose account a reset link is for.
    user_id = db.Column(db.Integer, db.ForeignKey('admins.id', ondelete='CASCADE'), nullable=True, index=True)
    created_by_id = db.Column(db.Integer, nullable=True)
    emailed = db.Column(db.Boolean, default=False, nullable=False)
    expires_at = db.Column(db.DateTime, nullable=False)
    used_at = db.Column(db.DateTime, nullable=True)
    revoked_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    organization = db.relationship('Organization')
    user = db.relationship('Admin', foreign_keys=[user_id])


class SchemaMigration(db.Model):
    __tablename__ = 'schema_migrations'

    id = db.Column(db.String(100), primary_key=True)
    applied_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)


class SiteSettings(db.Model):
    __tablename__ = 'site_settings'

    key = db.Column(db.String(100), primary_key=True)
    value = db.Column(db.Text, nullable=True)

    def __repr__(self):
        return f'<SiteSettings {self.key}>'

    @staticmethod
    def get(key, default=None):
        setting = SiteSettings.query.get(key)
        return setting.value if setting else default

    @staticmethod
    def set(key, value):
        setting = SiteSettings.query.get(key)
        if setting:
            setting.value = value
        else:
            setting = SiteSettings(key=key, value=value)
            db.session.add(setting)
        db.session.commit()


class AuditLog(db.Model):
    __tablename__ = 'audit_logs'
    __table_args__ = (
        db.Index('idx_admin_created', 'admin_id', 'created_at'),
        db.Index('idx_created_at', 'created_at'),
    )

    id = db.Column(db.Integer, primary_key=True)
    admin_id = db.Column(db.Integer, db.ForeignKey('admins.id'), nullable=False)
    organization_id = db.Column(db.Integer, nullable=True, index=True)
    action = db.Column(db.String(100), nullable=False)
    resource_type = db.Column(db.String(50), nullable=False)
    resource_id = db.Column(db.Integer, nullable=True)
    details = db.Column(db.JSON, nullable=True)
    ip_address = db.Column(db.String(45), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False, index=True)

    def __repr__(self):
        return f'<AuditLog {self.action} by Admin#{self.admin_id}>'
