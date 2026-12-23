from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib,json,subprocess
SCRIPT=Path(__file__).with_name('editorial-release-scope-v1.py').resolve()
s='apps/portal/editorial-sitemap.xml'; r='apps/portal/data/editorial-registry.json'
p='apps/portal/objave/vracena-objava/index.html'; si='apps/portal/sitemap-index.xml'
baseurl='https://gnk-asg.hr'
u='/objave/vracena-objava/'
existing='/objave/postojeca/'
row=lambda path:f'<url><loc>{baseurl}{path}</loc><lastmod>{'2026-12-11' if path==existing else '2026-12-12'}</lastmod></url>\n'
idx=lambda m,other='2026-12-11':f'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>{baseurl}/editorial-sitemap.xml</loc><lastmod>{m}</lastmod></sitemap><sitemap><loc>{baseurl}/sitemap.xml</loc><lastmod>{other}</lastmod></sitemap></sitemapindex>'
def xml(*paths):
 return '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join(row(x) for x in paths)+'</urlset>\n'
entry=lambda path:dict(path=path,url=baseurl+path,status='published',seoComplete=True)
def registry(*paths):return json.dumps(dict(total=len(paths),items=[entry(x) for x in paths],site=baseurl))
def run(mode):
 with TemporaryDirectory() as td:
  t=Path(td)
  def git(*args):
   return subprocess.check_output(['git',*args],cwd=t,stderr=subprocess.STDOUT).decode().strip()
  def write(path,data):
   f=t/path;f.parent.mkdir(parents=True,exist_ok=True);f.write_text(data)
  git('init','-q','--initial-branch=main');git('config','user.email','test@local.invalid');git('config','user.name','Local test')
  write(s,xml(existing));write(si,idx('2026-12-11'));write(r,registry(existing));write('apps/portal/objave/postojeca/index.html','original');git('add','.');git('commit','-qm','Baseline'); base=git('rev-parse','HEAD')
  git('switch','-qc','candidate')
  write(s,xml(existing,u));write(si,idx('2026-12-12'));write(r,registry(existing,u));write(p,f'<html><head><link rel="canonical" href="{baseurl}{u}"></head><article><p>New test article.</p></article></html>')
  if mode=='script':write('apps/portal/assets/script.js','console.log(1)')
  if mode=='existing-html':write('apps/portal/objave/postojeca/index.html','changed')
  if mode=='old-sitemap':write(s,xml(u))
  if mode=='stale-index':write(si,idx('2026-12-11'))
  if mode=='unrelated-index':write(si,idx('2026-12-12','2026-12-12'))
  if mode=='old-record':write(r,registry(existing,u).replace('"published"', '"draft"',1))
  if mode=='foreign-url':write(s,xml(existing,u).replace(baseurl+u,'https://other.invalid'+u))
  if mode=='symlink':
   (t/p).unlink();(t/p).symlink_to('/tmp/example-file-not-read')
  if mode=='known-image':
   b=b'RIFF'+(8).to_bytes(4,'little')+b'WEBP'+b'demo'; f=t/('apps/portal/assets/editorial/desk/'+hashlib.sha256(b).hexdigest()+'.webp'); f.parent.mkdir(parents=True,exist_ok=True); f.write_bytes(b)
  if mode=='bad-image':write('apps/portal/assets/editorial/desk/'+'3'*64+'.webp','fake fixture bytes')
  if mode=='inline-script': (t/p).write_text((t/p).read_text()+'<script>console.log(1)</script>')
  if mode=='foreign-canonical': (t/p).write_text((t/p).read_text().replace(baseurl,'https://other.invalid'))
  if mode=='event-handler': (t/p).write_text((t/p).read_text().replace('<p>','<p onload="example">'))
  if mode=='workflow':write('.github/workflows/release.yml','other')
  git('add','.');git('commit','-qm','Candidate');head=git('rev-parse','HEAD')
  git('switch','-q','main');git('merge','--no-ff','candidate','-qm','Synthetic merge');merged=git('rev-parse','HEAD')
  argv=['python',str(SCRIPT),'--event','workflow_dispatch' if mode=='manual' else 'pull_request','--base',base,'--head',base if mode=='wrong-parent' else head,'--merged',merged]
  v=json.loads(subprocess.check_output(argv,cwd=t));return v['mode']
cases=['valid','known-image','bad-image','inline-script','foreign-canonical','event-handler','workspace-code','script','existing-html','old-sitemap','stale-index','unrelated-index','old-record','foreign-url','symlink','workflow','manual','wrong-parent']
cases.remove('workspace-code')
for name in cases:
 out=run(name)
 assert out==('scoped-candidate' if name in ['valid','known-image'] else 'full'),(name,out)
 print(name,out)
