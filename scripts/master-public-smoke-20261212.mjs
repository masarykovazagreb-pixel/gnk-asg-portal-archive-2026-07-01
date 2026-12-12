import assert from 'node:assert/strict'
const base='https://gnk-asg.hr'
const targets=['/','/robots.txt','/sitemap.xml','/aktual/','/aktual/sitemap.xml','/aktual/news-sitemap.xml','/aktual/image-sitemap.xml','/aktual/radioaktual','/radio/','/gnk-aktual/','/aktual/nermin-sefic','/aktual/?napadi=1']
const get=async url=>fetch(url,{redirect:'follow',signal:AbortSignal.timeout(20000)})
const rows=[]
for(const path of targets){
 try{
 const r=await get(base+path),body=await r.text()
 rows.push({path,finalUrl:r.url,status:r.status,location:r.headers.get('location'),type:r.headers.get('content-type'),robots:r.headers.get('x-robots-tag'),canonical:body.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)/i)?.[1],title:body.match(/<title[^>]*>(.*?)<\/title>/is)?.[1],sitemapEntries:[...body.matchAll(/<loc>/g)].length})
 }catch(e){rows.push({path,error:String(e)})}
}
console.log(JSON.stringify(rows,null,2))
const failures=rows.filter(r=>r.error||r.status!==200||!r.finalUrl||new URL(r.finalUrl).origin!==base|| (r.path.endsWith('sitemap.xml') && (!r.sitemapEntries||! /xml/i.test(r.type||''))) || (r.path==='/robots.txt' && !/text\/plain/i.test(r.type||'')) || (!r.path.endsWith('.xml') && r.path!=='/robots.txt' && !/text\/html/i.test(r.type||'')))
assert.equal(failures.length,0,`Public smoke failures: ${JSON.stringify(failures)}`)
