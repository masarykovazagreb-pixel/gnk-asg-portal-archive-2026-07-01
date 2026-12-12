"""Verify approved editorial-only Git diff against the current public version."""
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import subprocess
import sys

sys.dont_write_bytecode = True
spec=importlib.util.spec_from_file_location('archive',Path(__file__).with_name('verify-editorial-restore.py'))
archive=importlib.util.module_from_spec(spec); spec.loader.exec_module(archive)
req=archive.require
controls={'.github/workflows/deploy-admin-auth-v6.yml',
          'scripts/prepare-editorial-restore.py','scripts/verify-editorial-restore.py','scripts/deploy-editorial-restore.mjs'}
manifest_path='scripts/editorial-restore-approved-sha256.json'
pat=re.compile('[0-9a-f]{40}')

def git(*args):
    return subprocess.check_output(['git',*args])
def at(rev,path):
    return git('show',rev+':'+path)
def header(p):
    data=Path(p).read_bytes()
    codes=re.findall(rb'^HTTP/\S+ ([0-9]{3})',data,re.M)
    rev=re.findall(rb'^x-gnk-deploy-revision:[ \t]*([0-9a-f]{40})[ \t]*\r?$',data,re.I|re.M)
    req(codes and codes[-1]==b'200' and len(rev)==1,'invalid production response')
    return rev[0].decode()
def main(baseline,approved,reviewed,manifest_sha,expected,home,xmlhdr,live_xml,idxhdr,live_idx):
    req(all(pat.fullmatch(s) for s in (baseline,approved,reviewed)) and bool(re.fullmatch('[0-9a-f]{64}',manifest_sha)),'malformed approval')
    req(header(home)==header(xmlhdr)==header(idxhdr)==baseline,'production revision changed')
    req(git('rev-parse','HEAD').decode().strip()==git('rev-parse','origin/main').decode().strip()==approved,'main or checkout changed')
    req(not git('status','--porcelain','--untracked-files=no'),'dirty tracked checkout')
    for s in (baseline,reviewed):
        req(git('merge-base',s,approved).decode().strip()==s,'untrusted ancestry')
    for f in controls:
        req(at(reviewed,f)==at(approved,f)==Path(f).read_bytes(),'reviewed release logic changed: '+f)
    raw=Path(manifest_path).read_bytes()
    req(hashlib.sha256(raw).hexdigest()==manifest_sha,'unapproved manifest')
    manifest=json.loads(raw)
    req(set(manifest)=={'routes','files'} and len(manifest['routes'])==len(set(manifest['routes']))==int(expected),'unexpected scope count')
    req(0<int(expected)<=132,'scope limit')
    changes=git('diff','--name-status','--no-renames','-z',baseline,approved).decode().split('\0')
    req(changes.pop()=='' and len(changes)%2==0,'bad diff')
    rows=dict(zip(changes[1::2],changes[::2]))
    files=manifest['files']
    # The master index date may already equal the actual new edition day.
    # An unchanged index is still manifest-bound, fetched, and checked live.
    unchanged_index = archive.INDEX in files and archive.INDEX not in rows
    tracked_payload = set(files) - ({archive.INDEX} if unchanged_index else set())
    req(set(rows)-controls==tracked_payload|{manifest_path} and rows.get(manifest_path) in {'A','M'},'unexpected trackable diff')
    current={}
    for f in files:
        if unchanged_index and f==archive.INDEX:
            req(at(baseline,f)==at(approved,f),'unchanged index mismatch')
        else:
            req(rows[f]==('M' if f in {archive.REGISTRY,archive.SITEMAP,archive.INDEX} else 'A'),'destructive change: '+f)
        req(git('ls-tree',approved,'--',f).startswith(b'100644 blob '),'non-regular tracked file: '+f)
        current[f]=at(approved,f)
        req(current[f]==Path(f).read_bytes(),'checkout byte mismatch')
    public=Path(live_xml).read_bytes()
    req(at(baseline,archive.SITEMAP)==public and at(baseline,archive.INDEX)==Path(live_idx).read_bytes(),'public sitemap baseline changed')
    req(archive.verify(public,at(baseline,archive.REGISTRY),at(baseline,archive.INDEX),current,manifest['routes'])==files,'unapproved package bytes')
    print(json.dumps({'routes':manifest['routes'],'sha256':files[archive.SITEMAP],'indexSha256':files[archive.INDEX]},sort_keys=True))
if __name__=='__main__':
    main(*sys.argv[1:])
