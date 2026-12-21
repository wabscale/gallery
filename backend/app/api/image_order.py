"""A gallery's custom photo arrangement, used when its sort is set to 'custom'."""
from flask import Blueprint, request, jsonify
from sqlalchemy import case

from app.models import db, Image
from app.services.tenancy import org_gallery_or_404
from app.utils.decorators import admin_required, audit_log

bp = Blueprint('image_order', __name__, url_prefix='/api/admin/galleries')

CUSTOM_SORT = 'custom'


def _requested_ids(data, gallery):
    """The requested photo ids, or an error message if they are not this gallery's photos."""
    ids = data.get('image_ids')
    if not isinstance(ids, list) or not all(isinstance(i, int) and not isinstance(i, bool) for i in ids):
        return None, 'image_ids must be a list of photo ids'
    if len(set(ids)) != len(ids):
        return None, 'image_ids contains duplicates'
    owned = {image_id for (image_id,) in db.session.query(Image.id).filter_by(gallery_id=gallery.id)}
    if not set(ids) <= owned:
        return None, 'Unknown photo in image_ids'
    return ids, None


def _full_order(gallery, ids):
    """Listed photos first, then any others (e.g. added by a sync meanwhile) in their current order."""
    listed = set(ids)
    current = db.session.query(Image.id).filter_by(gallery_id=gallery.id).order_by(Image.order, Image.id)
    return ids + [image_id for (image_id,) in current if image_id not in listed]


@bp.route('/<int:id>/images/order', methods=['PUT'])
@admin_required
@audit_log('reorder', 'image')
def set_image_order(id):
    """Save the gallery's photo arrangement and switch it to the custom sort."""
    gallery = org_gallery_or_404(id)
    ids, error = _requested_ids(request.get_json(silent=True) or {}, gallery)
    if error:
        return jsonify({'error': error}), 400

    order = _full_order(gallery, ids)
    if order:
        positions = {image_id: position for position, image_id in enumerate(order, start=1)}
        # A photo imported while this request runs keeps its place at the end.
        Image.query.filter_by(gallery_id=gallery.id).update(
            {'order': case(positions, value=Image.id, else_=Image.order)}, synchronize_session=False)
    # Choosing an arrangement is a settings change, so updated_at only moves if the sort changes.
    if gallery.image_sort != CUSTOM_SORT:
        gallery.image_sort = CUSTOM_SORT
    db.session.commit()
    return jsonify({'image_sort': CUSTOM_SORT, 'image_ids': order}), 200
