import pages from './pages.json'
import geo from './geo.json'
const root='/aktual/', origin='https://aktual-media-gnk-asg-nlcc.zai-ai.site'
const source='e3194dadd04cb1e88b512d5ede44eb1561f63aae'
const headers={'x-aktual-source':source,'x-content-type-options':'nosniff'}
const json=(data,status=200)=>Response.json(data,{status,headers:{...headers,'cache-control':'no-store'}})
async function serve(request,env){
  const u=new URL(request.url),path=u.pathname
  if(u.hostname!=='gnk-asg.hr'||!(path=== '/aktual'||path.startsWith(root)))return new Response(null,{status:404})
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405})
  if(path==='/aktual'){u.pathname=root;return Response.redirect(u.href,308)}
  const p=path.slice(root.length), q=u.searchParams
  async function asset(key,type,cache='public,max-age=60'){
    const url=new URL(request.url);url.pathname=key;url.search=''
    const a=await env.ASSETS.fetch(new Request(url.href))
    if(a.status!==200)return new Response(null,{status:a.status})
    const h=new Headers(a.headers)
    for(const [k,v] of Object.entries(headers))h.set(k,v)
    h.set('cache-control',cache)
    if(type)h.set('content-type',type)
    return new Response(a.body,{headers:h})
  }
  if(p==='api/health')return json({status:'degraded',mode:'edge-read-only',db:'unavailable',source})
  if(p==='api/geoip'){
    const code=(q.get('cc')||request.cf?.country||'').toUpperCase()
    const c=Object.hasOwn(geo,code)?geo[code]:null
    return json({...c||geo.HR,detected:!!c,fallback:!c})
  }
  if(p==='api/stats'||p==='api/network-agents')return asset('/'+p.replace('/','-'),'application/json')
  if(p==='api/rss/central')return asset('/api-rss-central','application/rss+xml; charset=utf-8')
  if(['api/news','api/breaking','api/rotate'].includes(p)){
    const target=new URL('/'+p,origin)
    for(const k of ['country','limit','mode']){
      const v=q.get(k)
      if(v&&/^[a-z0-9-]{1,60}$/i.test(v))target.searchParams.set(k,v)
    }
    if(!target.searchParams.has('country'))target.searchParams.set('country','hrvatska')
    try{
      const r=await fetch(target,{redirect:'manual',headers:{accept:'application/json'},signal:AbortSignal.timeout(18000),cf:{cacheTtl:45,cacheEverything:true}})
      if(r.ok&&r.headers.get('content-type')?.includes('application/json'))return json(await r.json())
    }catch{}
    return json({error:'Feed unavailable'},502)
  }
  if(p==='sw.js')return asset('/sw.js','application/javascript','no-cache')
  if(p==='manifest.webmanifest')return asset('/'+p,'application/manifest+json')
  if(['sitemap.xml','news-sitemap.xml','image-sitemap.xml'].includes(p))return asset('/'+p,'application/xml; charset=utf-8')
  if(p.startsWith('_next/static/'))return asset('/'+p,null,'public,max-age=31536000,immutable')
  if(p==='robots.txt'||/^(deploy\/[^/]+\.png|nermin-photos\/.+\.(webp|jpg|svg|png)|[\w-]+\.svg)$/.test(p))return asset('/'+p)
  let key=path
  if(!p){
    for(const k of ['automatizacija','api-docs','admin'])if(q.has(k))return new Response(null,{status:403})
    for(const k of ['napadi','country','city','tema','autor','stats','mapa','gnk-asg','foto-galerija']){
      if(q.has(k)){key=root+'?'+k+'='+encodeURIComponent(q.get(k)||'1');break}
    }
  }
  if(Object.hasOwn(pages,key))return asset(pages[key],'text/html; charset=utf-8')
  return new Response(null,{status:404})
}
export default {async fetch(req,env){const response=await serve(req,env);return req.method==='HEAD'?new Response(null,response):response}}
