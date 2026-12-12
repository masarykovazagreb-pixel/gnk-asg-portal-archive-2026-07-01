import fs from 'node:fs/promises'
const base='https://gnk-asg.hr'
const pages=JSON.parse(await fs.readFile(new URL('./pages.json',import.meta.url),'utf8'))
const decode=s=>s.replaceAll('&amp;','&')
const get=async url=>fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000)})
const sitemap=await get(base+'/aktual/sitemap.xml')
if(!sitemap.ok)throw Error('Sitemap HTTP '+sitemap.status)
const urls=new Set([... (await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>decode(m[1])))
const paths=[...new Set([...Object.keys(pages).map(p=>base+p),...urls])].filter(u=>u.startsWith(base+'/aktual/'))
const results=[]
for(let i=0;i<paths.length;i+=6){
 await Promise.all(paths.slice(i,i+6).map(async url=>{
  try{
   const r=await get(url),html=await r.text()
   const canonical=decode(html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/i)?.[1]||'')
   const title=html.match(/<title[^>]*>(.*?)<\/title>/is)?.[1]||''
   const noindex=/noindex/i.test(r.headers.get('x-robots-tag')||'')||/<meta[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(html)
   results.push({url,status:r.status,location:r.headers.get('location'),canonical,title,noindex,inSitemap:urls.has(url),html:r.headers.get('content-type')?.includes('text/html')})
  }catch(e){results.push({url,error:String(e)})}
 }))
}
const failures=results.filter(r=>r.error||(r.inSitemap&&(r.status!==200||!r.html||r.noindex||r.canonical!==r.url||!r.title)))
const robots=await get(base+'/robots.txt')
const report={checked:results.length,failures,robots:{status:robots.status,body:await robots.text()},results}
await fs.writeFile('audit-public.json',JSON.stringify(report,null,2))
console.log(JSON.stringify({checked:results.length,failures:failures.length,robotsStatus:robots.status}))
if(failures.length)process.exitCode=1
