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
  const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const html=(title,body)=>new Response('<!doctype html><html lang="hr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style>body{font:18px system-ui;background:#111;color:#eee;max-width:1000px;margin:40px auto;padding:20px}a{color:#8ab4ff}li{margin:8px 0}</style><nav><a href="/aktual/">Aktual Media</a> · <a href="/aktual/izdanja">Sva izdanja</a></nav>'+body+'</html>',{headers:{...headers,'content-type':'text/html; charset=utf-8','cache-control':'public,max-age=60'}})
  if(p==='izdanja')return html('Aktual Media — sva izdanja','<h1>Sva izdanja i rubrike</h1><ul>'+Object.keys(pages).filter(k=>k.startsWith(root)).sort().map(k=>'<li><a href="'+escapeHtml(k)+'">'+escapeHtml(k.slice(root.length)||'Naslovnica')+'</a></li>').join('')+'</ul>')
  if(!p&&q.has('napadi'))return html('Sentinel Shield SOC — GNK ASG','<h1>Sentinel Shield SOC — GNK ASG</h1><p>Sigurnosni panel otvara se izravno zbog ograničenja ugrađivanja vanjskog izvora.</p><p><a href="https://aktualmedia.netlify.app/" target="_blank" rel="noopener noreferrer">Otvori sigurnosni panel</a></p>')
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
  if(Object.hasOwn(pages,key)){
    const response=await asset(pages[key],'text/html; charset=utf-8')
    if(response.status!==200)return response
    return new HTMLRewriter().on('img',{element(el){
      const src=el.getAttribute('src')
      if(src?.startsWith('/nermin-photos/'))el.setAttribute('src','/aktual'+src)
      const alt=el.getAttribute('alt')
      if(alt)el.setAttribute('alt',alt.replace(/\s*#[\p{L}\p{N}_]+/gu,'').trim())
    }}).on('body',{element(el){el.append('<nav aria-label="Izdanja"><a href="/aktual/izdanja">Sva izdanja i rubrike</a></nav>',{html:true})}}).transform(response)
  }
  return new Response(null,{status:404})
}
export default {async fetch(req,env){const response=await serve(req,env);return req.method==='HEAD'?new Response(null,response):response}}
