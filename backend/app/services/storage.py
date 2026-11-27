"""Organization storage usage and quota warning emails."""
from sqlalchemy import func

from app.models import db, Gallery, Image
from app.services import notifications


def org_usage_bytes(org):
    return int(db.session.query(func.coalesce(func.sum(Image.file_size), 0))
               .join(Gallery, Gallery.id == Image.gallery_id)
               .filter(Gallery.organization_id == org.id).scalar())


def check_storage_alert(org):
    """Email once when usage crosses 80% and again at 100%; re-arm when it drops."""
    if not org.storage_quota_mb:
        return
    quota = org.storage_quota_mb * 1024 * 1024
    used = org_usage_bytes(org)
    level = 100 if used >= quota else 80 if used >= quota * 0.8 else 0
    if level > org.quota_alert_level:
        notifications.storage_threshold(org, level, used, quota)
    if level != org.quota_alert_level:
        org.quota_alert_level = level
        db.session.commit()
