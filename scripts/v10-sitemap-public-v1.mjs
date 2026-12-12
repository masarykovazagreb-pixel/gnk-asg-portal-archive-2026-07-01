export const V10_SITEMAP='https://gnk-asg.hr/aktual/sitemap.xml';
const BASE=new URL('https://gnk-asg.hr/aktual/');
const SCOPE='http://www.sitemaps.org/schemas/sitemap/0.9';
const assert=(x,msg)=>{if(!x)throw new Error(msg);};
export function checkV10Sitemap({url,status,contentType,xml}){
  assert(url===V10_SITEMAP&&status===200,'expected exact V10 sitemap with no redirect');
  assert(/^(?:application|text)\/(?:[a-z0-9.+-]+\+)?xml(?:\s*;|$)/i.test(contentType||''),'expected XML content type');
  assert(!/<!\s*(?:DOCTYPE|ENTITY)/i.test(xml),'unexpected XML declaration');
  const root=xml.match(/^\s*(?:<\?xml[^?]*\?>\s*)?<urlset\b([^>]*)>([\s\S]*)<\/urlset>\s*$/);
  assert(root&&new RegExp('(?:^|\\s)xmlns=["\']'+SCOPE.replaceAll('.','\\.')+'["\'](?:\\s|$)').test(root[1]),'expected namespaced V10 urlset');
  const rows=[...root[2].matchAll(/<url>([\s\S]*?)<\/url>/g)];
  const close=(root[2].match(/<\/url>/g)||[]).length;
  assert(rows.length>0&&rows.length===close&&rows.length<=50000,'empty or malformed V10 URL rows');
  const urls=new Set();
  for(const [,body] of rows){
    const locs=[...body.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)];
    assert(locs.length===1,'expected one page location per V10 row');
    const raw=locs[0][1].replace(/&amp;/g,'&');
    const u=new URL(raw);
    assert(u.origin===BASE.origin&&u.pathname.startsWith(BASE.pathname)&&!u.username&&!u.password&&!u.hash,'unexpected V10 location');
    assert(!urls.has(u.href),'duplicate V10 location');
    urls.add(u.href);
  }
  return urls.size;
}
