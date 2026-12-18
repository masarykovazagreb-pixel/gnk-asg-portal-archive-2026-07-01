"""Private release preflight. Reads Git and snapshots only, never deploys."""
import argparse, hashlib, importlib.util, json, os, re, subprocess, sys
from pathlib import Path
from urllib.parse import urlsplit
sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
load = importlib.util.spec_from_file_location('archive_guard', HERE/'verify-public-only-archive.py')
guard = importlib.util.module_from_spec(load)
load.loader.exec_module(guard)
SHA = re.compile(r'[0-9a-f]{40}')
def require(ok, reason):
    if not ok:
        raise ValueError(reason)
def git(repo, *args):
    return subprocess.check_output(['git', '-C', str(repo), *args])
def headers(data):
    rx = re.compile(rb'^x-gnk-deploy-revision:\s*([0-9a-f]{40})\s*$', re.M|re.I)
    statuses=re.findall(rb'^HTTP/\S+ ([0-9]{3})(?: |\r?$)',data,re.M)
    require(statuses and statuses[-1]==b'200', 'final live snapshot is not HTTP 200')
    found = rx.findall(data)
    require(len(found) == 1, 'live snapshot must have one exact revision marker')
    return found[0].decode()
def read_changes(repo, baseline, candidate):
    raw = git(repo, 'diff', '--name-status', '--no-renames', '-z', baseline, candidate)
    parts = raw.decode('utf-8').split('\0')
    require(parts.pop() == '' and not len(parts)%2, 'invalid NUL-delimited git diff')
    return list(zip(parts[::2], parts[1::2]))
def verify(repo, baseline, candidate, root_header, map_header, live_xml, expected, reviewed_guard=None, manifest_digest=None):
    require(not sys.flags.optimize, 'do not disable the archive policy checks')
    require(bool(SHA.fullmatch(baseline) and SHA.fullmatch(candidate)), 'expected exact full SHAs')
    require(headers(root_header) == headers(map_header) == baseline, 'public release changed or disagrees')
    require(git(repo, 'rev-parse', 'HEAD').decode().strip() == candidate, 'checkout differs from approved candidate')
    require(git(repo, 'rev-parse', 'refs/remotes/origin/main').decode().strip() == candidate, 'trusted origin/main differs from approved candidate')
    require(not git(repo, 'status', '--porcelain', '--untracked-files=no'), 'dirty tracked checkout')
    require(git(repo, 'merge-base', baseline, candidate).decode().strip() == baseline, 'public baseline is not an ancestor')
    changes = read_changes(repo, baseline, candidate)
    metadata = {'.github/workflows/deploy-admin-auth-v6.yml',
                'scripts/prepare-zagreb-archive-release.py',
                'scripts/verify-public-only-archive.py','scripts/deploy-zagreb-archive-guarded.mjs',
                'scripts/region/recover-items-from-pages-v1.mjs',
                'apps/region/engine/archive-additive-v1.mjs',
                'apps/region/engine/build.mjs'}
    manifest='scripts/zagreb-archive-approved-sha256.json'
    inventory='apps/region/data/archive/zagreb.json'
    if reviewed_guard is not None:
        require(bool(SHA.fullmatch(reviewed_guard)), 'require exact independently reviewed guard revision')
        require(git(repo,'merge-base',reviewed_guard,candidate).decode().strip()==reviewed_guard, 'reviewed guard revision is not on approved main history')
        for path in metadata:
            expected_guard=git(repo,'show',f'{reviewed_guard}:{path}')
            require((repo/path).read_bytes()==expected_guard, 'trusted guard blob changed: '+path)
        metadata.add(manifest)
        require(changes.count(('A',inventory)) == 1, 'expected one additive Zagreb archive inventory')
        metadata.add(inventory)
    require(all(status in ('A','M') for status,path in changes if path in metadata), 'deploy guard files may not be removed')
    changes = [(status,path) for status,path in changes if path not in metadata]
    require(git(repo, 'show', f'{baseline}:{guard.SITEMAP}') == live_xml, 'committed baseline does not match the live XML')
    files = guard.classify(changes)
    require(len(files) == expected, 'candidate has unexpected article count')
    required = files + [guard.SITEMAP] + ([inventory] if reviewed_guard is not None else [])
    for f in required:
        tree = git(repo, 'ls-tree', '-z', candidate, '--', f)
        require(tree.startswith(b'100644 blob ') and tree.count(b'\0') == 1, 'expected a regular file, got ' + f)
        require(git(repo, 'show', f'{candidate}:{f}') == (repo/f).read_bytes(), 'tracked bytes differ on disk: ' + f)
    if reviewed_guard is not None:
        raw=(repo/manifest).read_bytes()
        require(hashlib.sha256(raw).hexdigest()==manifest_digest, 'approved manifest checksum differs')
        approved=json.loads(raw)
        require(approved=={f:hashlib.sha256((repo/f).read_bytes()).hexdigest() for f in required},'approved per-path checksums differ')
        archive=json.loads((repo/inventory).read_bytes())
        expected_slugs={Path(f).parent.name for f in files}
        require(archive.get('version') == 1 and archive.get('channel') == 'zagreb' and
                len(archive['items']) == len(expected_slugs) and
                {row['slug'] for row in archive['items']} == expected_slugs,
                'archive inventory does not match the reviewed URLs')
        subprocess.run(['node', 'scripts/region/recover-items-from-pages-v1.mjs', '--check-zagreb-archive'],
                       cwd=repo, check=True, stdout=subprocess.DEVNULL)
    proof = guard.verify(changes, live_xml, (repo/guard.SITEMAP).read_bytes(), repo)
    return dict(proof, baseline=baseline, candidate=candidate)
def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repo', type=Path, required=True)
    p.add_argument('--baseline', required=True)
    p.add_argument('--candidate', required=True)
    p.add_argument('--root-header', type=Path, required=True)
    p.add_argument('--map-header', type=Path, required=True)
    p.add_argument('--live-xml', type=Path, required=True)
    p.add_argument('--expected', type=int, default=236)
    p.add_argument('--reviewed-guard', required=True)
    p.add_argument('--manifest-sha256', required=True)
    a=p.parse_args()
    print(json.dumps(verify(a.repo.resolve(), a.baseline, a.candidate, a.root_header.read_bytes(), a.map_header.read_bytes(), a.live_xml.read_bytes(), a.expected, a.reviewed_guard, a.manifest_sha256), sort_keys=True))
if __name__ == '__main__':
    main()
