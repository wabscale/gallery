"""Crawler-facing endpoints: head tags (via nginx SSI), robots.txt, sitemap, manifest.

Plus the legal template catalog the admin picks from in Site & branding.
"""
from flask import Blueprint, Response, jsonify, request

from app.services import legal_templates
from app.services.site_meta import head_tags, manifest, resolve_org, robots_txt, site_base_url, sitemap_xml
from app.services.tenancy import admin_org, require_public_org
from app.utils.decorators import admin_required

bp = Blueprint('seo', __name__, url_prefix='/api')


def _raw_path():
    """The original request URI, passed raw as everything after "path=".

    nginx cannot URL-encode it, so a query string of its own (e.g. a share
    link's ?key=...) is taken verbatim rather than parsed as our arguments.
    """
    query = request.query_string.decode('utf-8', 'replace')
    return query[len('path='):] if query.startswith('path=') else request.args.get('path', '/')


@bp.route('/seo/head', methods=['GET'])
def seo_head():
    response = Response(head_tags(_raw_path()), mimetype='text/html')
    response.headers['Cache-Control'] = 'no-store'
    return response


@bp.route('/seo/robots.txt', methods=['GET'])
def robots():
    return Response(robots_txt(resolve_org(None)), mimetype='text/plain')


@bp.route('/seo/sitemap.xml', methods=['GET'])
def sitemap():
    return Response(sitemap_xml(resolve_org(None)), mimetype='application/xml')


@bp.route('/seo/manifest.webmanifest', methods=['GET'])
def web_manifest():
    response = jsonify(manifest(require_public_org()))
    response.mimetype = 'application/manifest+json'
    return response


@bp.route('/admin/legal-templates', methods=['GET'])
@admin_required
def legal_template_catalog():
    """Every sample privacy policy and terms page, filled in for this organization."""
    org = admin_org()
    values = legal_templates.placeholders(org, site_base_url(org))
    return jsonify({'templates': legal_templates.catalog(values), 'titles': legal_templates.TITLES,
                    'placeholders': values}), 200
