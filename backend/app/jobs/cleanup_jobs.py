"""Removing deleted photos and galleries from disk in the background.

The request deletes the database rows, then `discard` renames each folder
into a `.trash` folder beside it (instant, same filesystem) so it is gone
from view at once, and a cleanup job deletes the files. The job skips paths
that are already gone, so it is safe to run again.
"""
import os
import secrets

from app.services.tasks import tracked, report, enqueue

KIND = 'cleanup'
TRASH = '.trash'
REPORT_EVERY_FILES = 250


def _to_trash(path):
    parent, name = os.path.split(os.path.normpath(path))
    trash = os.path.join(parent, TRASH)
    os.makedirs(trash, exist_ok=True)
    target = os.path.join(trash, f'{name}-{secrets.token_hex(4)}')
    os.rename(path, target)
    return target


def discard(paths, title, org_id=None, gallery_id=None):
    """Move existing paths aside now and queue their deletion. Returns the JobRun, or None if nothing existed."""
    moved = [_to_trash(path) for path in paths if os.path.lexists(path)]
    if not moved:
        return None
    return enqueue('maintenance', remove_paths, moved, kind=KIND, title=title, org_id=org_id, gallery_id=gallery_id,
                   meta={'paths': len(moved)}, retries=(60, 600))


def _remove_tree(run, path, totals):
    for root, dirs, files in os.walk(path, topdown=False):
        for name in files:
            file_path = os.path.join(root, name)
            totals['bytes'] += os.lstat(file_path).st_size
            os.remove(file_path)
            totals['files'] += 1
            if totals['files'] % REPORT_EVERY_FILES == 0:
                report(run, None, f"Removed {totals['files']:,} files")
        for name in dirs:
            sub = os.path.join(root, name)
            if os.path.islink(sub):
                os.remove(sub)
            else:
                os.rmdir(sub)
    os.rmdir(path)


def _remove(run, path, totals):
    if os.path.isdir(path) and not os.path.islink(path):
        _remove_tree(run, path, totals)
    elif os.path.lexists(path):
        totals['bytes'] += os.lstat(path).st_size
        os.remove(path)
        totals['files'] += 1


def _size(n):
    for unit in ('B', 'KB', 'MB', 'GB'):
        if n < 1024:
            return f'{n:.0f} {unit}' if unit == 'B' else f'{n:.1f} {unit}'
        n /= 1024
    return f'{n:.1f} TB'


@tracked
def remove_paths(run, paths):
    totals = {'files': 0, 'bytes': 0}
    for index, path in enumerate(paths):
        report(run, index * 100 / len(paths), f'Removing files ({index + 1} of {len(paths)})')
        _remove(run, path, totals)
    report(run, 100, f"Removed {totals['files']:,} files, freed {_size(totals['bytes'])}")
