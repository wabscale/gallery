"""Traffic recording and the aggregates behind the admin dashboards.

Rows are pulled for the selected period plus the one before it (for deltas)
and bucketed in Python, because days and hours must line up with the
viewer's timezone rather than UTC.
"""
import hashlib
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

from flask import current_app, request
from sqlalchemy import func

from app.models import db, PageView, Gallery, Image, GalleryAccessLog, Inquiry, Organization, Admin, OrganizationMembership
from app.services.tenancy import asset_url
from app.utils.helpers import to_local, to_utc_iso

MAX_DAYS = 365
TOP_N = 8


# -- recording -------------------------------------------------------------

def visitor_hash(ip, user_agent):
    """Daily-rotating anonymous visitor id; the raw IP is never stored."""
    day = datetime.utcnow().strftime('%Y-%m-%d')
    seed = f"{current_app.config['SECRET_KEY']}|{day}|{ip}|{user_agent}"
    return hashlib.sha256(seed.encode()).hexdigest()[:32]


def record_view(org, kind, gallery=None, referrer=None):
    db.session.add(PageView(
        organization_id=org.id,
        gallery_id=gallery.id if gallery else None,
        kind=kind,
        visitor_id=visitor_hash(request.remote_addr, request.headers.get('User-Agent', '')),
        referrer=(referrer or '')[:255] or None,
    ))
    db.session.commit()


def external_referrer(raw, own_host):
    host = urlparse(raw).hostname if raw else None
    if not host:
        return None
    host = host.lower()
    host = host[4:] if host.startswith('www.') else host
    own = (own_host or '').split(':')[0].lower()
    own = own[4:] if own.startswith('www.') else own
    return None if host == own else host


# -- shared helpers --------------------------------------------------------

def clamp_days(days):
    return max(1, min(MAX_DAYS, days or 30))


def _window(days):
    now = datetime.utcnow()
    return now - timedelta(days=days), now - timedelta(days=days * 2)


def _day_keys(days, tz):
    today = datetime.now(timezone.utc).astimezone(tz).date()
    return [(today - timedelta(days=offset)).isoformat() for offset in range(days - 1, -1, -1)]


def _views_query(org_ids, since):
    query = db.session.query(
        PageView.organization_id, PageView.gallery_id, PageView.kind,
        PageView.visitor_id, PageView.referrer, PageView.created_at,
    ).filter(PageView.created_at >= since)
    if org_ids is not None:
        query = query.filter(PageView.organization_id.in_(org_ids))
    return query.all()


def _split_periods(rows, since):
    current = [r for r in rows if r.created_at >= since]
    previous = [r for r in rows if r.created_at < since]
    return current, previous


def _traffic_totals(rows):
    kinds = Counter(r.kind for r in rows)
    return {
        'visitors': len({r.visitor_id for r in rows if r.kind != 'download'}),
        'page_views': kinds['landing'] + kinds['gallery'],
        'landing_views': kinds['landing'],
        'gallery_views': kinds['gallery'],
        'downloads': kinds['download'],
    }


def _upload_times(org_ids, since):
    query = db.session.query(Image.uploaded_at).join(Gallery, Gallery.id == Image.gallery_id)\
        .filter(Image.uploaded_at >= since)
    if org_ids is not None:
        query = query.filter(Gallery.organization_id.in_(org_ids))
    return [r.uploaded_at for r in query.all()]


def _daily_series(day_keys, rows, uploads, tz):
    buckets = {key: {'date': key, 'page_views': 0, 'gallery_views': 0, 'downloads': 0,
                     'uploads': 0, '_visitors': set()} for key in day_keys}
    for r in rows:
        bucket = buckets.get(to_local(r.created_at, tz).date().isoformat())
        if bucket is None:
            continue
        if r.kind == 'download':
            bucket['downloads'] += 1
            continue
        bucket['page_views'] += 1
        bucket['gallery_views'] += r.kind == 'gallery'
        bucket['_visitors'].add(r.visitor_id)
    for ts in uploads:
        bucket = buckets.get(to_local(ts, tz).date().isoformat())
        if bucket:
            bucket['uploads'] += 1
    series = []
    for key in day_keys:
        bucket = buckets[key]
        bucket['visitors'] = len(bucket.pop('_visitors'))
        series.append(bucket)
    return series


def _heatmap(rows, tz):
    grid = [[0] * 24 for _ in range(7)]
    for r in rows:
        if r.kind != 'download':
            local = to_local(r.created_at, tz)
            grid[local.weekday()][local.hour] += 1
    return grid


def _storage_totals(org_ids=None):
    query = db.session.query(
        Gallery.organization_id, func.count(Image.id), func.coalesce(func.sum(Image.file_size), 0)
    ).join(Image, Gallery.id == Image.gallery_id).group_by(Gallery.organization_id)
    if org_ids is not None:
        query = query.filter(Gallery.organization_id.in_(org_ids))
    return {org_id: {'photos': count, 'storage_bytes': int(size)} for org_id, count, size in query.all()}


# -- organization dashboard ------------------------------------------------

def _email_stats(org_id, since, previous_since):
    rows = db.session.query(GalleryAccessLog.email, GalleryAccessLog.created_at)\
        .join(Gallery, Gallery.id == GalleryAccessLog.gallery_id)\
        .filter(Gallery.organization_id == org_id, GalleryAccessLog.action == 'access',
                GalleryAccessLog.created_at >= previous_since).all()
    current = {r.email for r in rows if r.created_at >= since}
    previous = {r.email for r in rows if r.created_at < since}
    return len(current), len(previous)


def _inquiry_counts(org_id, since, previous_since):
    rows = db.session.query(Inquiry.created_at).filter(
        Inquiry.organization_id == org_id, Inquiry.created_at >= previous_since).all()
    current = sum(1 for r in rows if r.created_at >= since)
    unread = Inquiry.query.filter_by(organization_id=org_id, is_read=False, is_archived=False).count()
    return current, len(rows) - current, unread


def _top_galleries(org_id, rows):
    views, visitors, downloads = Counter(), defaultdict(set), Counter()
    for r in rows:
        if r.gallery_id is None:
            continue
        if r.kind == 'download':
            downloads[r.gallery_id] += 1
        elif r.kind == 'gallery':
            views[r.gallery_id] += 1
            visitors[r.gallery_id].add(r.visitor_id)
    ranked = sorted(set(views) | set(downloads), key=lambda gid: (views[gid], downloads[gid]), reverse=True)[:TOP_N]
    galleries = {g.id: g for g in Gallery.query.filter(Gallery.id.in_(ranked)).all()} if ranked else {}
    return [{
        'id': gid, 'name': galleries[gid].name, 'slug': galleries[gid].slug,
        'cover_image_id': galleries[gid].cover_image_id, 'is_public': galleries[gid].is_public,
        'views': views[gid], 'visitors': len(visitors[gid]), 'downloads': downloads[gid],
    } for gid in ranked if gid in galleries]


def _top_referrers(rows):
    counts = Counter(r.referrer for r in rows if r.referrer and r.kind != 'download')
    direct = sum(1 for r in rows if not r.referrer and r.kind != 'download')
    ranked = [{'source': source, 'count': count} for source, count in counts.most_common(TOP_N - 1)]
    if direct:
        ranked.append({'source': None, 'count': direct})
    return sorted(ranked, key=lambda r: r['count'], reverse=True)


def _gallery_storage(org_id):
    rows = db.session.query(
        Gallery.id, Gallery.name, func.count(Image.id), func.coalesce(func.sum(Image.file_size), 0)
    ).join(Image, Gallery.id == Image.gallery_id).filter(Gallery.organization_id == org_id)\
        .group_by(Gallery.id, Gallery.name).order_by(func.sum(Image.file_size).desc()).limit(TOP_N).all()
    return [{'id': gid, 'name': name, 'count': count, 'size': int(size)} for gid, name, count, size in rows]


def _org_inventory(org):
    storage = _storage_totals([org.id]).get(org.id, {'photos': 0, 'storage_bytes': 0})
    galleries = Gallery.query.filter_by(organization_id=org.id)
    return {
        'galleries': galleries.count(),
        'public_galleries': galleries.filter_by(is_public=True).count(),
        'members': OrganizationMembership.query.filter_by(organization_id=org.id).count(),
        'quota_bytes': org.storage_quota_mb * 1024 * 1024 if org.storage_quota_mb else None,
        **storage,
    }


def org_analytics(org, days, tz):
    days = clamp_days(days)
    since, previous_since = _window(days)
    rows = _views_query([org.id], previous_since)
    current, previous = _split_periods(rows, since)
    uploads = _upload_times([org.id], previous_since)
    emails, prev_emails = _email_stats(org.id, since, previous_since)
    inquiries, prev_inquiries, unread = _inquiry_counts(org.id, since, previous_since)

    totals = {**_traffic_totals(current), 'emails': emails, 'inquiries': inquiries,
              'uploads': sum(1 for ts in uploads if ts >= since)}
    previous_totals = {**_traffic_totals(previous), 'emails': prev_emails, 'inquiries': prev_inquiries,
                       'uploads': sum(1 for ts in uploads if ts < since)}
    return {
        'days': days,
        'totals': totals,
        'previous': previous_totals,
        'inventory': _org_inventory(org),
        'series': _daily_series(_day_keys(days, tz), current, [ts for ts in uploads if ts >= since], tz),
        'top_galleries': _top_galleries(org.id, current),
        'referrers': _top_referrers(current),
        'heatmap': _heatmap(current, tz),
        'storage_by_gallery': _gallery_storage(org.id),
        'unread_inquiries': unread,
    }


# -- platform dashboard ----------------------------------------------------

def _org_rows(orgs, current, previous, day_keys, tz, uploads_by_org):
    storage = _storage_totals()
    gallery_counts = dict(db.session.query(Gallery.organization_id, func.count(Gallery.id))
                          .group_by(Gallery.organization_id).all())
    member_counts = dict(db.session.query(OrganizationMembership.organization_id, func.count(OrganizationMembership.id))
                         .group_by(OrganizationMembership.organization_id).all())
    by_org_current, by_org_previous = defaultdict(list), defaultdict(list)
    for r in current:
        by_org_current[r.organization_id].append(r)
    for r in previous:
        by_org_previous[r.organization_id].append(r)

    result = []
    for org in orgs:
        rows = by_org_current[org.id]
        daily = _daily_series(day_keys, rows, uploads_by_org[org.id], tz)
        last = max((r.created_at for r in rows), default=None)
        result.append({
            'id': org.id, 'name': org.name, 'slug': org.slug, 'is_active': org.is_active,
            'is_default': org.is_default, 'theme': org.theme, 'accent_color': org.accent_color,
            'logo_url': asset_url(org, 'logo'),
            'totals': _traffic_totals(rows),
            'previous': _traffic_totals(by_org_previous[org.id]),
            'uploads': len(uploads_by_org[org.id]),
            'galleries': gallery_counts.get(org.id, 0),
            'members': member_counts.get(org.id, 0),
            'quota_bytes': org.storage_quota_mb * 1024 * 1024 if org.storage_quota_mb else None,
            **storage.get(org.id, {'photos': 0, 'storage_bytes': 0}),
            'daily_views': [d['page_views'] for d in daily],
            'last_activity': to_utc_iso(last),
        })
    return result


def _uploads_by_org(since):
    rows = db.session.query(Gallery.organization_id, Image.uploaded_at)\
        .join(Gallery, Gallery.id == Image.gallery_id).filter(Image.uploaded_at >= since).all()
    grouped = defaultdict(list)
    for org_id, ts in rows:
        grouped[org_id].append(ts)
    return grouped


def platform_analytics(days, tz):
    days = clamp_days(days)
    since, previous_since = _window(days)
    rows = _views_query(None, previous_since)
    current, previous = _split_periods(rows, since)
    uploads = _upload_times(None, previous_since)
    day_keys = _day_keys(days, tz)
    orgs = Organization.query.order_by(Organization.name).all()
    storage = _storage_totals()

    return {
        'days': days,
        'totals': {**_traffic_totals(current), 'uploads': sum(1 for ts in uploads if ts >= since)},
        'previous': {**_traffic_totals(previous), 'uploads': sum(1 for ts in uploads if ts < since)},
        'inventory': {
            'organizations': len(orgs),
            'active_organizations': sum(1 for o in orgs if o.is_active),
            'galleries': Gallery.query.count(),
            'admins': Admin.query.count(),
            'photos': sum(s['photos'] for s in storage.values()),
            'storage_bytes': sum(s['storage_bytes'] for s in storage.values()),
        },
        'series': _daily_series(day_keys, current, [ts for ts in uploads if ts >= since], tz),
        'heatmap': _heatmap(current, tz),
        'organizations': _org_rows(orgs, current, previous, day_keys, tz, _uploads_by_org(since)),
    }
