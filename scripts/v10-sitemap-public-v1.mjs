import { spawnSync } from 'node:child_process';
export const V10_SITEMAP='https://gnk-asg.hr/aktual/sitemap.xml';
const BASE=new URL('https://gnk-asg.hr/aktual/');
const SIZE=4*1024*1024;
const assert=(x,msg)=>{if(!x)throw new Error(msg);};
const PARSER=String.raw`
import json
import sys
import xml.etree.ElementTree as ET

namespace = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
tags = {namespace + name for name in ('loc', 'lastmod', 'changefreq', 'priority')}
def empty(value):
    return not value or not value.strip()
root = ET.fromstring(sys.stdin.buffer.read())
if root.tag != namespace+'urlset' or root.attrib or not empty(root.text) or not 1 <= len(root) <= 50000:
    raise ValueError('invalid urlset')
locations = []
for row in root:
    if row.tag != namespace+'url' or row.attrib or not empty(row.text) or not empty(row.tail):
        raise ValueError('invalid URL row')
    seen = set()
    for field in row:
        if field.tag not in tags or field.tag in seen or field.attrib or len(field) or not empty(field.tail):
            raise ValueError('invalid URL field')
        seen.add(field.tag)
        if field.tag == namespace+'loc':
            if not field.text or not field.text.strip():
                raise ValueError('empty location')
            locations.append(field.text.strip())
    if namespace+'loc' not in seen:
        raise ValueError('missing location')
sys.stdout.write(json.dumps(locations, ensure_ascii=False))
`;
export function checkV10Sitemap({url,status,contentType,xml}){
  assert(url===V10_SITEMAP&&status===200,'expected exact V10 sitemap with no redirect');
  assert(/^(?:application|text)\/(?:[a-z0-9.+-]+\+)?xml(?:\s*;|$)/i.test(contentType||''),'expected XML content type');
  assert(typeof xml==='string' && xml.length>0 && Buffer.byteLength(xml)<=SIZE,'invalid V10 sitemap size');
  assert(!/<!\s*(?:DOCTYPE|ENTITY)/i.test(xml),'unexpected XML declaration');
  const p=spawnSync('python3',['-c',PARSER],{input:xml,encoding:'utf8',timeout:5000,maxBuffer:SIZE*3});
  assert(!p.error&&p.status===0,'expected well-formed namespaced V10 URL rows');
  const locs=JSON.parse(p.stdout), urls=new Set();
  for(const raw of locs){
    assert(raw.startsWith(BASE.href)&&!/[\s\\\x00-\x1f\x7f]/.test(raw),'unexpected V10 location');
    const u=new URL(raw);
    assert(u.origin===BASE.origin&&u.pathname.startsWith(BASE.pathname)&&!/%(?:2f|5c)/i.test(u.pathname)&&!u.username&&!u.password&&!u.hash,'unexpected V10 location');
    assert(!urls.has(u.href),'duplicate V10 location');
    urls.add(u.href);
  }
  return urls.size;
}
