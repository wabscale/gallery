"""Shared gallery lookups, access checks and serializers."""
import os
import secrets

from flask import jsonify, session, request, current_app
from flask_login import current_user

from app.models import Gallery, GalleryCredit, Image
from app.services.tenancy import require_public_org, can_manage_gallery, public_site_url
from app.utils.helpers import to_utc_iso


def image_sort_order(sort_setting):
    sort_map = {
        'name_asc': Image.original_filename.asc(),
        'name_desc': Image.original_filename.desc(),
        'modified_asc': Image.file_modified_at.asc(),
        'modified_desc': Image.file_modified_at.desc(),
        'upload_asc': Image.uploaded_at.asc(),
        'upload_desc': Image.uploaded_at.desc(),
    }
    return sort_map.get(sort_setting, Image.order.asc())


def apply_image_sort(query, sort_setting):
    # The Gallery.images relationship declares order_by='Image.order', which
    # SQLAlchemy would otherwise keep as the primary sort and append ours as a
    # tiebreaker. Reset it first so the requested sort actually takes effect.
    return query.order_by(None).order_by(image_sort_order(sort_setting))


def serialize_credits(gallery, require_instagram=False):
    return [{'id': c.id, 'role': c.role, 'instagram': c.instagram}
            for c in gallery.credits if c.instagram or not require_instagram]


def set_credits(gallery, credits):
    gallery.credits = [
        GalleryCredit(
            role=(c.get('role') or '').strip() or GalleryCredit.DEFAULT_ROLE,
            instagram=(c.get('instagram') or '').strip().lstrip('@') or None,
            order=i,
        )
        for i, c in enumerate(credits)
    ]


def find_public_gallery(slug):
    org = require_public_org()
    return Gallery.query.filter_by(organization_id=org.id, slug=slug).first()


def has_session_access(gallery):
    return gallery.is_public or session.get(f'gallery_auth:{gallery.id}') or can_manage_gallery(gallery)


def grant_session_access(gallery):
    session[f'gallery_auth:{gallery.id}'] = True
    session.permanent = True


def redeem_share_key(gallery, key):
    """A valid client share key unlocks a private gallery for this browser."""
    if key and gallery.share_token and secrets.compare_digest(key, gallery.share_token):
        grant_session_access(gallery)
        return True
    return False


def cover_url(gallery, size='large'):
    if not gallery.cover_image_id:
        return None
    return f'/images/cover/{gallery.id}?size={size}&v={gallery.cover_image_id}'


def effective_theme(gallery):
    return gallery.display_theme or gallery.organization.theme


def lock_payload(gallery):
    """What a visitor may see of a gallery before unlocking it."""
    return {
        'gallery_name': gallery.name,
        'gallery_id': gallery.id,
        'theme': effective_theme(gallery),
        'cover_url': cover_url(gallery) if gallery.lock_cover else None,
        'proofing_enabled': gallery.proofing_enabled,
    }


def visitor_email(gallery):
    return request.cookies.get(f'gallery_email_{gallery.id}')


def access_error(gallery):
    """JSON error tuple when the visitor cannot open the gallery yet, else None."""
    if not has_session_access(gallery):
        return jsonify({'error': 'Authentication required', 'requires_password': True,
                        **lock_payload(gallery)}), 401
    if gallery.collect_emails and not current_user.is_authenticated and not visitor_email(gallery):
        return jsonify({'error': 'Email required', 'requires_email': True, **lock_payload(gallery)}), 403
    return None


def public_gallery_card(g):
    return {
        'id': g.id,
        'name': g.name,
        'slug': g.slug,
        'description': g.description,
        'category': g.category,
        'is_featured': g.is_featured,
        'image_count': g.image_count,
        'hover_animation': g.hover_animation,
        'cover_image_id': g.cover_image_id,
        'created_at': to_utc_iso(g.created_at),
    }


def public_gallery_detail(gallery, images):
    return {
        'id': gallery.id,
        'name': gallery.name,
        'description': gallery.description,
        'category': gallery.category,
        'credits': serialize_credits(gallery, require_instagram=True),
        'slug': gallery.slug,
        'is_public': gallery.is_public,
        'allow_download': gallery.allow_download,
        'thumbnail_only': gallery.thumbnail_only,
        'collect_emails': gallery.collect_emails,
        'thumbnail_aspect_ratio': gallery.thumbnail_aspect_ratio,
        'theme': effective_theme(gallery),
        'cover_image_id': gallery.cover_image_id,
        'created_at': to_utc_iso(gallery.created_at),
        'proofing': {'enabled': gallery.proofing_enabled, 'limit': gallery.proofing_limit},
        'image_count': len(images),
        'images': [{
            'id': img.id,
            'filename': img.filename,
            'original_filename': img.original_filename,
            'width': img.width,
            'height': img.height,
            'order': img.order,
        } for img in images],
    }


def public_url(gallery):
    """Gallery URL on its organization's site (absolute when it has a domain)."""
    return f'{public_site_url(gallery.organization)}/gallery/{gallery.slug}'


def share_url(gallery):
    if not gallery.share_token:
        return None
    return f'{public_url(gallery)}?key={gallery.share_token}'


def gallery_dir(gallery_id):
    return os.path.join(current_app.config['GALLERY_DATA_PATH'], str(gallery_id))
