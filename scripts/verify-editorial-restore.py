"""Private, read-only verifier for an append-only editorial archive bundle."""
from collections import Counter
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET

ROOT = 'https://gnk-asg.hr'
PREFIX = 'apps/portal/'
SITEMAP = PREFIX + 'editorial-sitemap.xml'
INDEX = PREFIX + 'sitemap-index.xml'
REGISTRY = PREFIX + 'data/editorial-registry.json'
NS = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
ROUTE = re.compile(r'/(?:objave|komentari|analize|en/(?:publications|commentary|analyses))/[a-z0-9]+(?:-[a-z0-9]+)*/')

def require(p, message):
    if not p:
        raise ValueError(message)

def sha(b):
    return hashlib.sha256(b).hexdigest()

def unique(rows, key):
    out = {}
    for row in rows:
        k = key(row)
        require(isinstance(k, str) and k.startswith(ROOT+'/') and k not in out, 'missing, external or repeated canonical: '+str(k))
        out[k] = row
    return out

class Article(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.canonicals, self.robots, self.titles = [], [], 0
    def handle_starttag(self, name, attrs):
        d = dict(attrs)
        if name == 'link' and 'canonical' in (d.get('rel') or '').lower().split():
            self.canonicals.append(d.get('href'))
        if name == 'meta' and (d.get('name') or '').lower() in {'robots','googlebot','bingbot'}:
            self.robots.append(d.get('content') or '')
        if name == 'h1':
            self.titles += 1

def maps(data):
    x = ET.fromstring(data)
    require(x.tag == NS+'urlset' and all(e.tag == NS+'url' for e in x), 'not a sitemap urlset')
    for e in x:
        e.tail=None  # formatting between URL elements is not part of the node
    return unique(x, lambda e: e.findtext(NS+'loc'))

def verify(old_xml, old_registry, old_index, current, expected):
    def index_parts(data):
        node=ET.fromstring(data)
        require(node.tag == NS+'sitemapindex', 'invalid sitemap index')
        target=[e for e in node if e.findtext(NS+'loc')==ROOT+'/editorial-sitemap.xml']
        require(len(target)==1, 'editorial sitemap index entry missing or duplicated')
        stamp=target[0].find(NS+'lastmod')
        require(stamp is not None and bool(re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}',stamp.text or '')), 'invalid editorial index lastmod')
        value=stamp.text; stamp.text='SCOPED-DATE'
        return value,ET.tostring(node)
    require(bool(expected) and all(ROUTE.fullmatch(route) for route in expected), 'unapproved route')
    paths = {ROOT+u: PREFIX+u.lstrip('/')+'index.html' for u in expected}
    require(set(current)==set(paths.values())|{SITEMAP,REGISTRY,INDEX}, 'unexpected path or missing required file')
    before, after = maps(old_xml), maps(current[SITEMAP])
    require(set(after)-set(before)==set(paths) and set(before)<=set(after), 'unexpected sitemap additions or losses')
    require(all(ET.tostring(before[u])==ET.tostring(after[u]) for u in before), 'existing sitemap record changed')
    old, new = json.loads(old_registry), json.loads(current[REGISTRY])
    br, ar = (unique(j['items'],lambda row:row['url']) for j in (old,new))
    require(set(ar)-set(br)==set(paths) and set(br)<=set(ar) and all(br[u]==ar[u] for u in br), 'existing editorial record changed or unexpected additions')
    derived={'byType':dict(Counter(row['type'] for row in ar.values())),
             'inPlan':sum(bool(row.get('inPlan')) for row in ar.values()),
             'seoIncomplete':sum(not row.get('seoComplete') for row in ar.values()),
             'total':len(ar)}
    derived['outsidePlan']=derived['total']-derived['inPlan']
    require(set(old)==set(new) and all(new[k]==value for k,value in derived.items()), 'registry header or derived counters mismatch')
    require(all(new[k]==old[k] for k in old if k not in {*derived,'items'}), 'registry metadata changed')
    before_date,before_index=index_parts(old_index)
    after_date,after_index=index_parts(current[INDEX])
    require(before_index==after_index and after_date>=before_date, 'unrelated sitemap index edit')
    require(after_date==max([before_date]+[str(ar[u].get('modifiedAt') or '')[:10] for u in paths]), 'editorial index date not derived from reviewed records')
    for u, f in paths.items():
        parser = Article()
        parser.feed(current[f].decode('utf-8'))
        require(parser.canonicals==[u] and parser.titles==1 and not any(re.search(r'\b(?:noindex|none)\b', x, re.I) for x in parser.robots), 'bad canonical, heading, or robots: '+f)
        require(ar[u].get('status')=='published' and ar[u].get('in_sitemap') is True, 'not a published registry record: '+f)
    return {f:sha(b) for f,b in sorted(current.items())}

def main(argv):
    before, after, scope = map(Path,argv)
    expected=json.loads(scope.read_text())
    require(isinstance(expected,list) and len(expected)==len(set(expected)), 'scope must be an explicit, unique URL-path array')
    current={str(f.relative_to(after)):f.read_bytes() for f in after.rglob('*') if f.is_file()}
    print(json.dumps(verify((before/SITEMAP).read_bytes(),(before/REGISTRY).read_bytes(),(before/INDEX).read_bytes(),current,expected),sort_keys=True,indent=2))
if __name__ == '__main__':
    main(sys.argv[1:])
