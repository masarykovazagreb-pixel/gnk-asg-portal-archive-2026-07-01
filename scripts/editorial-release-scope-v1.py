#!/usr/bin/env python3
"""Classify a proposed editorial patch. Read-only; unknown or mixed patches stay on full CI."""
import argparse, hashlib, json, re, subprocess
from datetime import datetime
from html.parser import HTMLParser
from urllib.parse import urlsplit
from pathlib import PurePosixPath
from xml.etree import ElementTree as ET

SHA = re.compile(r"[0-9a-f]{40}\Z")
ARTICLES = re.compile(r"apps/portal/(objave|komentari|analize|gnk-aktual/kolumne|en/publications|en/commentary|en/analyses|en/gnk-aktual/columns)/([a-z0-9]+(?:-[a-z0-9]+){0,45})/index\.html\Z")
ASSETS = re.compile(r"apps/portal/assets/editorial/desk/[a-f0-9]{64}\.webp\Z")
SITEMAP = "apps/portal/editorial-sitemap.xml"
SITEMAP_INDEX = "apps/portal/sitemap-index.xml"
REGISTRY = "apps/portal/data/editorial-registry.json"
PREFIX = "https://gnk-asg.hr"
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
TOP = frozenset(("generatedAt", "total", "inPlan", "outsidePlan", "seoIncomplete", "byType", "items"))

def git(*args):
    return subprocess.check_output(["git", *args], stderr=subprocess.DEVNULL, timeout=9)

def file_at(sha, p):
    return git("show", f"{sha}:{p}")

def changed(before, after):
    v = git("diff", "--no-renames", "--name-status", "-z", before, after).split(b"\0")
    if v.pop() != b"" or len(v) % 2:
        raise ValueError("Unexpected diff record format.")
    return [(v[i].decode("ascii"), v[i+1].decode("utf-8")) for i in range(0, len(v), 2)]

def rows(xml_bytes, kind="urlset", element="url", strip_editorial_lastmod=False):
    node = ET.fromstring(xml_bytes)
    if node.tag != NS+kind:
        raise ValueError("Expected a sitemap URL set.")
    d = {}
    for e in node:
        u=e.findtext(NS+"loc")
        if e.tag != NS+element or not u or u in d:
            raise ValueError("Invalid or duplicate sitemap row.")
        if strip_editorial_lastmod and u==PREFIX+"/editorial-sitemap.xml":
            dates=e.findall(NS+"lastmod")
            if len(dates)!=1:
                raise ValueError("Editorial sitemap-index lastmod must be singular.")
            e.remove(dates[0])
        e.tail = None  # indentation between records is not a sitemap field
        d[u] = ET.tostring(e)
    return d

def registry(raw):
    a=json.loads(raw)
    items={}
    for entry in a["items"]:
        p=entry["path"]
        if not isinstance(p,str) or not p.endswith("/") or p in items:
            raise ValueError("Duplicate or invalid registry path.")
        items[p]=entry
    return a,items

class ArticleHead(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.canonicals=[]
        self.bad=False
        self.scripts=None

    def handle_starttag(self, tag, raw):
        if len(dict(raw))!=len(raw) or any(k.startswith("on") for k,_ in raw):
            self.bad=True
        a={k:(v or "") for k,v in raw}
        if tag in {"base","iframe","frame","object","embed","form","input","svg","math","linkset"}:
            self.bad=True
        if tag=="meta" and (
            "http-equiv" in a or a.get("name","").lower() in {"robots","googlebot"} and "noindex" in a.get("content","").lower()
        ):
            self.bad=True
        if tag=="script":
            if a.get("type","").lower()!="application/ld+json" or "src" in a or self.scripts is not None:
                self.bad=True
            self.scripts=[]
        if tag=="link" and "canonical" in a.get("rel","").lower().split():
            self.canonicals.append(a.get("href"))
        for k in ("href","src","poster","action","formaction","xlink:href","data"):
            if k not in a:
                continue
            v=a[k]
            if any(ord(c)<32 for c in v) or v!=v.strip() or v.startswith("//") or "\\" in v:
                self.bad=True
            parsed=urlsplit(v)
            if parsed.scheme and parsed.scheme.lower() not in ({"https","mailto","tel"} if tag=="a" else {"https"}):
                self.bad=True
            if tag in {"img","source","video","audio"} and parsed.netloc not in {"","gnk-asg.hr"}:
                self.bad=True
            if parsed.username or parsed.password:
                self.bad=True
        if "srcset" in a and any(not part.strip().startswith("/") or part.strip().startswith("//") for part in a["srcset"].split(",")):
            self.bad=True

    def handle_data(self,data):
        if self.scripts is not None:
            self.scripts.append(data)

    def handle_endtag(self,tag):
        if tag=="script":
            if self.scripts is None:
                self.bad=True
            else:
                json.loads("".join(self.scripts))
            self.scripts=None

def html_safe(raw, canonical):
    if not 30<=len(raw)<=3*1024*1024:
        return False
    h=ArticleHead()
    h.feed(raw.decode("utf-8"))
    h.close()
    return not h.bad and h.scripts is None and h.canonicals==[canonical]

def image_safe(raw,p):
    return (16<=len(raw)<=3*1024*1024 and raw[:4]==b"RIFF" and raw[8:12]==b"WEBP"
        and int.from_bytes(raw[4:8],"little")==len(raw)-8
        and hashlib.sha256(raw).hexdigest()==PurePosixPath(p).stem)

def check_exact(event, base, head, merged):
    if event!="pull_request" or not all(SHA.fullmatch(x or "") for x in (base, head, merged)):
        return "full", "Only an exact pull-request synthetic merge can use this scope."
    parents=git("rev-list","--parents","-n","1",merged).decode().split()
    if parents!=[merged,base,head]:
        return "full","Base or head does not match the reviewed merge."
    patch=changed(base,merged)
    paths={p for s,p in patch if s=="M"}; added={p for s,p in patch if s=="A"}
    if paths not in ({SITEMAP,REGISTRY},{SITEMAP,REGISTRY,SITEMAP_INDEX}) or len(patch)!=len(paths)+len(added):
        return "full","Unexpected modifications or removals; no scope exception."
    if git("diff","--raw","--no-renames",base,merged).splitlines() and any(
        not re.fullmatch(rb":(?:000000|100644) 100644 [a-f0-9]+ [a-f0-9]+ [AM]\t[^\t]+",row)
        for row in git("diff","--raw","--no-renames",base,merged).splitlines()):
        return "full","Unexpected file mode or special path."
    article={p for p in added if ARTICLES.fullmatch(p)}
    media=added-article
    if not 1<=len(article)<=200 or len(media)>600 or any(not ASSETS.fullmatch(p) for p in media):
        return "full","Unapproved destination, code, assets, or batch size."
    expected={f"/{str(PurePosixPath(p).parent.relative_to('apps/portal'))}/" for p in article}
    if any(not html_safe(file_at(merged,p),PREFIX+"/"+str(PurePosixPath(p).parent.relative_to('apps/portal'))+"/") for p in article):
        return "full","Unexpected article canonical, active content or indexing settings."
    if any(not image_safe(file_at(merged,p),p) for p in media):
        return "full","A new image byte check does not match the authorized media format."
    old,new=rows(file_at(base,SITEMAP)),rows(file_at(merged,SITEMAP))
    if any(new.get(u)!=row for u,row in old.items()) or set(new)-set(old)!={PREFIX+p for p in expected}:
        return "full","Editorial sitemap is not strictly additive on the same addresses."
    cfg0,reg0=registry(file_at(base,REGISTRY));cfg1,reg1=registry(file_at(merged,REGISTRY))
    if {k:v for k,v in cfg1.items() if k not in TOP}!={k:v for k,v in cfg0.items() if k not in TOP}:
        return "full","Unexpected change to the registry schema or policy."
    if any(reg1.get(p)!=x for p,x in reg0.items()) or set(reg1)-set(reg0)!=expected:
        return "full","Existing registry records changed or new ones mismatch."
    if cfg1.get("total")!=len(reg1) or any(
        reg1[p].get("url")!=PREFIX+p or reg1[p].get("status")!="published" or reg1[p].get("seoComplete") is not True
        for p in expected):
        return "full","New rows are not exact canonical publication records."
    editorial_index=PREFIX+"/editorial-sitemap.xml"
    idx_old=file_at(base,SITEMAP_INDEX)
    idx_new=file_at(merged,SITEMAP_INDEX)
    if rows(idx_new,"sitemapindex","sitemap",True)!=rows(idx_old,"sitemapindex","sitemap",True):
        return "full","Unexpected sitemap-index change outside the editorial lastmod."
    def date_only(value):
        if not value:
            raise ValueError("Missing canonical editorial date.")
        return datetime.fromisoformat(value.replace("Z","+00:00")).date().isoformat()
    def lastmod(e):
        v=e.findall(NS+"lastmod")
        if len(v)!=1 or not v[0].text:
            raise ValueError("Editorial lastmod is missing or not singular.")
        return date_only(v[0].text)
    and_new={e.findtext(NS+"loc"):e for e in ET.fromstring(file_at(merged,SITEMAP))}
    latest_base_index=[e for e in ET.fromstring(idx_old) if e.findtext(NS+"loc")==editorial_index]
    next_index=[e for e in ET.fromstring(idx_new) if e.findtext(NS+"loc")==editorial_index]
    if len(latest_base_index)!=1 or len(next_index)!=1:
        return "full","The sitemap index must uniquely reference the editorial XML."
    for p in expected:
        e=reg1[p]; date=e.get("modifiedAt") or e.get("dateModified") or e.get("publishedAt") or e.get("datePublished")
        if date and lastmod(and_new[PREFIX+p])<date_only(date):
            return "full","An article's map date is inconsistent with its known update."
    corpus_date=max(lastmod(latest_base_index[0]),*[lastmod(and_new[PREFIX+p]) for p in expected])
    if lastmod(next_index[0])!=corpus_date:
        return "full","The editorial sitemap-index lastmod does not match the added records."
    return "scoped-candidate","Only safe-shaped additive editorial routes and their canonical records changed. Existing release checks still apply."

def main():
    a=argparse.ArgumentParser()
    for k in ("event","base","head","merged"):a.add_argument("--"+k,required=True)
    opt=a.parse_args()
    try:
        mode,note=check_exact(opt.event,opt.base,opt.head,opt.merged)
    except (ValueError, KeyError, TypeError, ET.ParseError, subprocess.SubprocessError, OSError):
        mode,note="full","Could not establish a safe exact content scope."
    print(json.dumps({"mode":mode,"note":note},ensure_ascii=False))

if __name__=="__main__":main()
