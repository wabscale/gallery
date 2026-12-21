"""The order galleries appear in on an organization's public landing page."""
from flask import Blueprint, request, jsonify
from sqlalchemy import case
from app.models import db, Gallery
from app.services.gallery_access import landing_order
from app.services.tenancy import admin_org
from app.utils.decorators import org_admin_required, audit_log

# Matches MAX_FEATURED in the public FeaturedSection.
MAX_FEATURED = 5

bp = Blueprint('landing_order', __name__, url_prefix='/api/admin/landing-order')


def _card(g):
    return {
        'id': g.id,
        'name': g.name,
        'slug': g.slug,
        'category': g.category,
        'is_public': g.is_public,
        'is_featured': g.is_featured,
        'has_password': bool(g.password_hash),
        'cover_image_id': g.cover_image_id,
        'image_count': g.image_count,
        'landing_position': g.landing_position,
        'featured_position': g.featured_position,
    }


def _payload(org):
    galleries = landing_order(Gallery.query.filter_by(organization_id=org.id)).all()
    return {
        'galleries': [_card(g) for g in galleries],
        'customized': any(g.landing_position is not None for g in galleries),
    }


def _ordered_ids(data, org):
    """The requested gallery ids, or an error message if they are not this organization's galleries."""
    ids = data.get('gallery_ids')
    if not isinstance(ids, list) or not all(isinstance(i, int) and not isinstance(i, bool) for i in ids):
        return None, 'gallery_ids must be a list of gallery ids'
    if len(set(ids)) != len(ids):
        return None, 'gallery_ids contains duplicates'
    owned = {g.id for g in Gallery.query.filter_by(organization_id=org.id).with_entities(Gallery.id)}
    if not set(ids) <= owned:
        return None, 'Unknown gallery in gallery_ids'
    return ids, None


def _featured_ids(data, org):
    """Like _ordered_ids, limited to public galleries and the Featured section's size."""
    ids, error = _ordered_ids(data, org)
    if error:
        return None, error
    if len(ids) > MAX_FEATURED:
        return None, f'The Featured section shows at most {MAX_FEATURED} galleries'
    public = {g.id for g in Gallery.query.filter_by(organization_id=org.id, is_public=True).with_entities(Gallery.id)}
    if not set(ids) <= public:
        return None, 'Only public galleries can be featured'
    return ids, None


def _set_positions(org, position):
    # Reordering is not an edit of the gallery, so updated_at is left alone.
    Gallery.query.filter_by(organization_id=org.id).update(
        {'landing_position': position, 'updated_at': Gallery.updated_at}, synchronize_session=False)
    db.session.commit()


@bp.route('', methods=['GET'])
@org_admin_required
def get_landing_order():
    return jsonify(_payload(admin_org())), 200


@bp.route('', methods=['PUT'])
@org_admin_required
@audit_log('reorder_landing', 'organization')
def set_landing_order():
    org = admin_org()
    ids, error = _ordered_ids(request.get_json(silent=True) or {}, org)
    if error:
        return jsonify({'error': error}), 400
    # Galleries left out of the list go back to the default order after the placed ones.
    position = case({gallery_id: i for i, gallery_id in enumerate(ids)}, value=Gallery.id, else_=None) \
        if ids else None
    _set_positions(org, position)
    return jsonify(_payload(org)), 200


@bp.route('', methods=['DELETE'])
@org_admin_required
@audit_log('reset_landing_order', 'organization')
def reset_landing_order():
    org = admin_org()
    _set_positions(org, None)
    return jsonify(_payload(org)), 200


@bp.route('/featured', methods=['PUT'])
@org_admin_required
@audit_log('reorder_featured', 'organization')
def set_featured_order():
    """The listed public galleries become the Featured section, in this order; other public ones are unfeatured."""
    org = admin_org()
    ids, error = _featured_ids(request.get_json(silent=True) or {}, org)
    if error:
        return jsonify({'error': error}), 400
    Gallery.query.filter_by(organization_id=org.id, is_public=True).update({
        'is_featured': Gallery.id.in_(ids) if ids else False,
        'featured_position': case({gallery_id: i for i, gallery_id in enumerate(ids)}, value=Gallery.id, else_=None)
        if ids else None,
        'updated_at': Gallery.updated_at,
    }, synchronize_session=False)
    db.session.commit()
    return jsonify(_payload(org)), 200
