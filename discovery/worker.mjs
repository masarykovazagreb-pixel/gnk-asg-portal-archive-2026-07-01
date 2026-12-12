const host='https://gnk-asg.hr/'
export const routes=['robots.txt','sitemap.xml','sitemap-index.xml','visual-sitemap.xml','editorial-sitemap.xml','image-sitemap-01.xml','image-sitemap-03.xml']
export function clean(path,text,seed){
 const excluded=new Set(seed.exclude)
 if(path==='robots.txt'){
  const links=['sitemap-index.xml','aktual/sitemap.xml','aktual/image-sitemap.xml','aktual/news-sitemap.xml','gnk-aktual/novosti/sitemap-index.xml']
  return text.trimEnd()+'\n'+links.filter(x=>!text.includes('Sitemap: '+host+x)).map(x=>'Sitemap: '+host+x+'\n').join('')
 }
 const locs=[...text.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map(m=>m[1]).filter(x=>x.startsWith(host))
 if(path==='sitemap-index.xml'||path==='sitemap.xml'){
  const index=path==='sitemap-index.xml'
  const urls=new Set([...locs,...(index?seed.maps:seed.extra)])
  const [root,item]=index?['sitemapindex','sitemap']:['urlset','url']
  const rows=[...urls].filter(u=>index?u!==host+'image-sitemap.xml'&&!u.endsWith('/sitemap-index.xml'):!excluded.has(u)&&u.endsWith('/')&&!u.includes('?'))
  return '<?xml version="1.0" encoding="UTF-8"?>\n<'+root+' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+rows.map(u=>'<'+item+'><loc>'+u+'</loc></'+item+'>').join('\n')+'\n</'+root+'>'
 }
 return text.replace(/<url>[^]*?<\/url>/g,entry=>excluded.has(entry.match(/<loc>([^<]+)<\/loc>/)?.[1])?'':entry)
}
export default {async fetch(req,env){
 const path=new URL(req.url).pathname.slice(1)
 if(!routes.includes(path)||!['GET','HEAD'].includes(req.method))return new Response(null,{status:404})
 const src=await env[SOURCE[path]].fetch(host+path)
 if(!src.ok)return src
 const headers={'content-type':path==='robots.txt'?'text/plain;charset=utf-8':'application/xml;charset=utf-8','cache-control':'public,max-age=120','x-gnk-discovery':SHA}
 if(req.method==='HEAD')return new Response(null,{headers})
 if(path.startsWith('image-sitemap-')){
  let rules=SEED
  if(path==='image-sitemap-03.xml'){
   const city=await env.PORTAL.fetch(host+'kanal/zagreb/sitemap.xml')
   if(city.ok){
    const xml=await city.text()
    if(xml.includes('</urlset>')){
     const restored=new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]))
     rules={exclude:SEED.exclude.concat(SEED.missingZagreb.filter(u=>!restored.has(u)))}
    }
   }
  }
  const decoder=new TextDecoder(),encoder=new TextEncoder()
  let rest=''
  return new Response(src.body.pipeThrough(new TransformStream({
   transform(bytes,out){
    rest+=decoder.decode(bytes,{stream:true})
    const end=rest.lastIndexOf('</url>')
    if(end>=0){out.enqueue(encoder.encode(clean(path,rest.slice(0,end+6),rules)));rest=rest.slice(end+6)}
   },flush(out){out.enqueue(encoder.encode(rest+decoder.decode()))}
  })),{headers})
 }
 return new Response(clean(path,await src.text(),SEED),{headers})
}}
