"""Read-only Zagreb candidate policy. Never writes or deploys."""
from pathlib import Path
from urllib.parse import urlparse
from xml.etree import ElementTree as E
from html.parser import HTMLParser
import re, json, hashlib, sys

SITEMAP='apps/portal/kanal/zagreb/sitemap.xml'
PREFIX='https://gnk-asg.hr/kanal/zagreb/clanak/'
PATH=re.compile(r'apps/portal/kanal/zagreb/clanak/[a-z0-9-]+/index\.html')
ROWS=re.compile(rb'<url>[\s\S]*?</url>')
NS='http://www.sitemaps.org/schemas/sitemap/0.9'
SCRIPTS={'/assets/aktual-radio-mini-v1.js?v=20261023-edmini',
         '../../assets/spiderweb-v1.js?v=20261023',
         '/assets/am-refresh-v1.js?v=2026-12-11',
         '/assets/am-refresh-v1.js?v=2026-12-12'}
class Metadata(HTMLParser):
 def __init__(self):super().__init__();self.canon=[];self.robots=[];self.entries=[];self.active=False;self.ld=None
 def handle_starttag(self,k,atts):
  a=dict(atts)
  if k=='link' and a.get('rel')=='canonical':self.canon.append(a.get('href'))
  if k=='meta' and a.get('name','').lower()=='robots':self.robots.append(a.get('content','').lower())
  if k=='script' and a.get('type')=='application/ld+json':self.ld=''
  if k=='script' and a.get('type')!='application/ld+json' and a.get('src') not in SCRIPTS:self.active=True
  if k=='script' and a.get('type')=='application/ld+json' and a.get('src'):self.active=True
  if k=='meta' and a.get('http-equiv','').casefold()=='refresh':self.active=True
  if k in ('iframe','object','embed','form','base') or any(n.startswith('on') or (n in ('href','src','action') and (v or '').lstrip().lower().startswith(('javascript:','data:text/html'))) for n,v in atts):self.active=True
 def handle_data(self,d):
  if self.ld is not None:self.ld+=d
 def handle_endtag(self,k):
  if k=='script' and self.ld is not None:
   m=json.loads(self.ld);self.ld=None
   def read_news(value):
    if isinstance(value,list):
     for i in value:read_news(i)
    elif isinstance(value,dict):
     if value.get('datePublished'):self.entries.append(value)
     if '@graph' in value:read_news(value['@graph'])
   read_news(m)
def rows(data):
 root=E.fromstring(data)
 assert root.tag=='{'+NS+'}urlset' and not root.attrib
 rawrows=ROWS.findall(data); assert len(rawrows)==len(root)
 out={}
 for raw,node in zip(rawrows,root):
  assert node.tag=='{'+NS+'}url' and not node.attrib
  assert [x.tag for x in node].count('{'+NS+'}loc')==1
  assert all(not x.attrib and not len(x) and x.tag in {'{'+NS+'}'+k for k in ('loc','lastmod','priority','changefreq')} for x in node)
  e=E.fromstring(raw);u=e.findtext('loc')
  assert u and node.findtext('{'+NS+'}loc')==u and u not in out
  out[u]=(raw,e.findtext('lastmod'))
 return out
def classify(changes):
 assert changes.count(('M',SITEMAP))==1,'one existing city XML change required'
 paths=[p for status,p in changes if status=='A' and PATH.fullmatch(p)]
 assert len(changes)==1+len(paths)==1+len(set(paths)) and paths,'candidate must only add canonical Zagreb HTML'
 return paths
def verify(changes,baseline,bundle,fixture):
 old,new=rows(baseline),rows(bundle)
 assert old and old.keys()<new.keys()
 assert all(new[u]==v for u,v in old.items()),'prior XML rows changed'
 paths=classify(changes)
 added=set(new)-set(old)
 assert added=={'https://gnk-asg.hr/'+p.removeprefix('apps/portal/').removesuffix('index.html') for p in paths},'article/XML scope mismatch'
 for rel in paths:
  url='https://gnk-asg.hr/'+rel.removeprefix('apps/portal/').removesuffix('index.html')
  h=Metadata();h.feed((fixture/rel).read_text())
  assert url.startswith(PREFIX) and h.canon==[url] and h.entries and not h.active
  assert all('noindex' not in s for s in h.robots)
  dates={r['datePublished'][:10] for r in h.entries}
  assert len(dates)==1 and new[url][1] in dates
 return {'added':len(paths),'old_exact':len(old),'total':len(new),'sha256':hashlib.sha256(bundle).hexdigest()}
