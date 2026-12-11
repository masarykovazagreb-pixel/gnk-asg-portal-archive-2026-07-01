#!/usr/bin/env python3
"""Read-only comparison of exact previously deployed and candidate Git trees."""
import argparse
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import PurePosixPath
from urllib.parse import unquote, urlsplit

CITY = 'apps/portal/kanal/'
ASSETS = 'apps/portal/assets/'
IMAGES = {'.png', '.webp', '.jpg', '.jpeg', '.svg', '.gif', '.avif', '.ico'}
CANON = 'gnk-asg.hr'


def git(*args, acceptable=(0,)):
    result = subprocess.run(['git', *args], capture_output=True, check=False)
    if result.returncode not in acceptable:
        raise RuntimeError(f'git {args[0]} failed: {result.stderr.decode(errors="replace").strip()}')
    return result


def entries(sha):
    result = {}
    for value in git('ls-tree', '-r', '-z', sha, '--', CITY, ASSETS).stdout.split(b'\0'):
        if value:
            stat, path = value.split(b'\t', 1)
            mode, kind, oid = stat.decode().split()
            result[path.decode()] = (mode, kind, oid)
    return result


def regular(entry):
    return entry is not None and entry[0] in ('100644', '100755') and entry[1] == 'blob'


def xml_info(entry, path):
    raw = git('cat-file', 'blob', entry[2]).stdout
    if re.search(rb'<!\s*(DOCTYPE|ENTITY)\b', raw, re.I):
        raise ValueError(f'XML declaration not allowed: {path}')
    root = ET.fromstring(raw)
    local = lambda tag: tag.rsplit('}', 1)[-1]
    kind = local(root.tag)
    if kind in ('urlset', 'sitemapindex'):
        locations = {(i.text or '').strip() for i in root.iter() if local(i.tag) == 'loc'}
        if not locations or '' in locations:
            raise ValueError(f'Empty sitemap location: {path}')
    else:
        locations = set()
    return root.tag, kind, locations


def target(location):
    url = urlsplit(location)
    if url.hostname != CANON:
        return None
    path = unquote(url.path, errors='strict')
    if not path.startswith('/kanal/'):
        return None
    if any(p in ('.', '..') for p in path.split('/')) or '\\' in path:
        raise ValueError(f'Invalid city sitemap path: {location}')
    return 'apps/portal' + path + ('index.html' if path.endswith('/') else '')


def verify(baseline, candidate):
    for sha in (baseline, candidate):
        if not re.fullmatch('[a-f0-9]{40}', sha):
            raise ValueError('Both baselines must be explicit full commit SHAs')
        if git('cat-file', '-t', sha).stdout.strip() != b'commit':
            raise ValueError(f'Not a commit SHA: {sha}')
    git('merge-base', '--is-ancestor', baseline, candidate)
    old, new = (entries(x) for x in (baseline, candidate))
    old_city = {p for p in old if p.startswith(CITY)}
    archived = [p for p in old_city if '/clanak/' in p and p.endswith('/index.html')]
    sitemaps = [p for p in old_city if p.endswith('/sitemap.xml')]
    immutable = set(archived) | {p for p in old_city if PurePosixPath(p).suffix.lower() in IMAGES}
    if not old_city or not archived or not sitemaps:
        raise ValueError('Prior production tree has no city articles or sitemaps; cannot establish protection')
    city_ids = {p[len(CITY):].split('/')[0] for p in old_city if '/' in p[len(CITY):]}
    errors = []
    for path in sorted(old_city):
        before, after = old[path], new.get(path)
        if not regular(before) or not regular(after):
            errors.append(f'Missing or non-regular existing city artifact: {path}')
            continue
        suffix = PurePosixPath(path).suffix.lower()
        if path in immutable and before != after:
            errors.append(f'Existing city article/image changed: {path}')
        if suffix == '.xml':
            try:
                prior_tag, kind, old_locations = xml_info(before, path)
                new_tag, _, new_locations = xml_info(after, path)
                if new_tag != prior_tag:
                    raise ValueError(f'XML root changed: {path}')
                if kind in ('urlset', 'sitemapindex'):
                    for loc in sorted(old_locations - new_locations):
                        errors.append(f'Existing sitemap URL removed: {path}: {loc}')
                    for loc in sorted(new_locations):
                        file = target(loc)
                        # Do not silently bless missing targets; all local /kanal/ sitemap
                        # destinations in the candidate must resolve to tracked static files.
                        if file and not regular(new.get(file)):
                            errors.append(f'City sitemap target is not a regular file: {path}: {loc}')
                elif kind == 'rss':
                    raw = git('cat-file', 'blob', after[2]).stdout
                    if ET.fromstring(raw).find('channel') is None:
                        raise ValueError(f'RSS channel missing: {path}')
            except (ValueError, ET.ParseError) as error:
                errors.append(f'Invalid XML: {path}: {error}')
    for path in sorted(old):
        if not path.startswith(ASSETS) or PurePosixPath(path).suffix.lower() not in IMAGES or old[path] == new.get(path):
            continue
        url = '/' + path.removeprefix('apps/portal/')
        owned = any(url.startswith((f'/assets/izdanja/{c}-', f'/assets/brand/kanal-{c}-')) for c in city_ids)
        cited = False if owned else git('grep', '-l', '-F', '-e', url, baseline, '--', CITY, acceptable=(0, 1)).returncode == 0
        if owned or cited:
            errors.append(f'Existing city-owned or cited shared image changed/removed: {path}')
    return len(old_city), len(archived), len(sitemaps), errors

if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--baseline', required=True, help='independently verified prior deployed full SHA')
    args.add_argument('--candidate', required=True, help='reviewed candidate full SHA')
    ns = args.parse_args()
    try:
        files, articles, sitemaps, failures = verify(ns.baseline, ns.candidate)
        print(f'City archive: {files} prior files; {articles} prior articles; {sitemaps} city sitemaps; {len(failures)} failures')
        for line in failures[:40]:
            print(line, file=sys.stderr)
        if len(failures) > 40:
            print(f'… {len(failures) - 40} more failures', file=sys.stderr)
        sys.exit(bool(failures))
    except (ValueError, RuntimeError, UnicodeError) as error:
        print(f'City archive verification unavailable: {error}', file=sys.stderr)
        sys.exit(2)
