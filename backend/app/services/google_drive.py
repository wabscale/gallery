"""Read-only Google Drive access through the connected Google account.

A folder can be imported when the connected account can see it: either it
is shared with that account, or it is shared as "Anyone with the link".
"""
import json
import re
import urllib.error
import urllib.parse
import urllib.request

from app.services import mail_transport as mt

API = 'https://www.googleapis.com/drive/v3/files'
FOLDER_MIME = 'application/vnd.google-apps.folder'
IMPORTABLE = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp'}
CHUNK = 1024 * 1024


class DriveError(RuntimeError):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def parse_folder_link(url):
    """(folder_id, resource_key) from any of Drive's folder link formats."""
    url = (url or '').strip()
    match = re.search(r'/folders/([A-Za-z0-9_-]{10,})', url) or re.search(r'[?&]id=([A-Za-z0-9_-]{10,})', url)
    if not match and re.fullmatch(r'[A-Za-z0-9_-]{20,}', url):
        return url, None
    if not match:
        raise DriveError('That does not look like a Google Drive folder link')
    key = urllib.parse.parse_qs(urllib.parse.urlparse(url).query).get('resourcekey', [None])[0]
    return match.group(1), key


def _headers(folder_id, resource_key, token):
    headers = {'Authorization': f'Bearer {token}'}
    if resource_key:
        # Older link-shared items need their resource key to be readable.
        headers['X-Goog-Drive-Resource-Keys'] = f'{folder_id}/{resource_key}'
    return headers


def _error_message(error, account_email):
    try:
        reason = json.loads(error.read() or b'{}').get('error', {}).get('message', '')
    except ValueError:
        reason = ''
    if error.code == 404:
        return (f'Folder not found, or not shared with {account_email}. Share it with that account or set it '
                'to "Anyone with the link".')
    if error.code == 403 and 'scope' in reason.lower():
        return 'The connected Google account has not granted Drive access. Reconnect it under Platform > System.'
    return f'Google Drive error {error.code}: {reason or error.reason}'


REVOKED_MESSAGE = ('Google access for the connected account has expired or was revoked, so Drive cannot be read. '
                   'A super admin needs to reconnect it under Platform > System.')


def _access_token(force_refresh):
    try:
        return mt.google_access_token(force_refresh=force_refresh)
    except mt.MailAccountRevoked as error:
        raise DriveError(REVOKED_MESSAGE, 409) from error


def _get(url, folder_id, resource_key, stream=False):
    """GET with the account's token, retrying once on an expired token."""
    for attempt in range(2):
        token = _access_token(force_refresh=attempt > 0)
        request = urllib.request.Request(url, headers=_headers(folder_id, resource_key, token))
        try:
            response = urllib.request.urlopen(request, timeout=60)
            return response if stream else json.loads(response.read())
        except urllib.error.HTTPError as error:
            if error.code == 401 and attempt == 0:
                continue
            account = mt.MailAccount.query.first()
            raise DriveError(_error_message(error, account.email if account else 'the connected account'),
                             404 if error.code == 404 else 502) from error
    return None


def _require_drive():
    if not mt.drive_enabled():
        raise DriveError('Google Drive imports need a connected Google account with Drive access. '
                         'A super admin can connect or reconnect it under Platform > System.', 409)


def folder_info(folder_id, resource_key=None):
    _require_drive()
    params = urllib.parse.urlencode({'fields': 'id,name,mimeType', 'supportsAllDrives': 'true'})
    meta = _get(f'{API}/{folder_id}?{params}', folder_id, resource_key)
    if meta.get('mimeType') != FOLDER_MIME:
        raise DriveError('That link points to a file, not a folder')
    return meta


def _list_children(folder_id, resource_key, condition, fields):
    """Every non-trashed item in the folder matching the extra query condition."""
    items, page_token = [], None
    query = f"'{folder_id}' in parents and trashed = false and {condition}"
    while True:
        params = {'q': query, 'pageSize': 1000, 'supportsAllDrives': 'true', 'includeItemsFromAllDrives': 'true',
                  'fields': f'nextPageToken,files({fields})', 'orderBy': 'name'}
        if page_token:
            params['pageToken'] = page_token
        page = _get(f'{API}?{urllib.parse.urlencode(params)}', folder_id, resource_key)
        items.extend(page.get('files', []))
        page_token = page.get('nextPageToken')
        if not page_token:
            break
    return items


def list_images(folder_id, resource_key=None):
    """Image files directly inside the folder, sorted by name, plus a count of skipped files."""
    files = _list_children(folder_id, resource_key, f"mimeType != '{FOLDER_MIME}'",
                           'id,name,mimeType,size,modifiedTime')
    images = [f for f in files if f.get('mimeType') in IMPORTABLE]
    return images, len(files) - len(images)


def list_subfolders(folder_id, resource_key=None):
    """Folders directly inside the folder, sorted by name: [{id, name, resourceKey?}]."""
    return _list_children(folder_id, resource_key, f"mimeType = '{FOLDER_MIME}'", 'id,name,resourceKey,modifiedTime')


def download(file_id, folder_id, resource_key, destination):
    params = urllib.parse.urlencode({'alt': 'media', 'supportsAllDrives': 'true'})
    with _get(f'{API}/{file_id}?{params}', folder_id, resource_key, stream=True) as response, \
            open(destination, 'wb') as out:
        while chunk := response.read(CHUNK):
            out.write(chunk)


def import_filename(drive_file):
    """Drive names may lack an extension; add one from the file type."""
    name = drive_file['name']
    extension = IMPORTABLE[drive_file['mimeType']]
    return name if re.search(r'\.(jpe?g|png|gif|webp)$', name, re.I) else f'{name}.{extension}'
