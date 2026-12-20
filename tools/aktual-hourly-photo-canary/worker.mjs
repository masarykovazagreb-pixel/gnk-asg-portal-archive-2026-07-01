import {SaxesParser} from 'saxes';
import catalog from './reviewed-photo-manifest.json' with {type:'json'};
const origin='https://gnk-asg.hr';
const atom='http://www.w3.org/2005/Atom';
const sourceBase='https://www150.statcan.gc.ca/n1/rss/dai-quo/';
const licence='https://www.statcan.gc.ca/en/terms-conditions/open-licence';
const imageBase=origin+'/gnk-aktual/novosti/galerija/kanada-rss/';
const MAX=2_000_000;
const FOUR_DAYS=96*60*60*1000;
const LANG={eng:'en-CA',fra:'fr-CA'};

function fullStoryLink(url,language){
  try{
    const u=new URL(url);
    const m=/^\/daily-quotidien\/(\d{6})\/dq(\1[a-z0-9]+)-(eng|fra)\.htm$/.exec(u.pathname);
    if(u.protocol!=='https:'||!['www.statcan.gc.ca','www150.statcan.gc.ca'].includes(u.host)||u.username||u.password||u.search||u.hash||!m||m[3]!==language)return null;
    return {link:u.href,key:m[2]};
  }catch{return null;}
}
function approvedPhoto(key,language){
  if(!Object.hasOwn(catalog,key))return null;
  const p=catalog[key], src=new URL(p.source), lic=new URL(p.license_url);
  if(!/^[a-z0-9-]+\.jpg$/.test(p.file)||!['https://commons.wikimedia.org'].includes(src.origin)||!['https://commons.wikimedia.org','https://creativecommons.org'].includes(lic.origin)||!p.author||!p.license||!Number.isSafeInteger(p.w)||!Number.isSafeInteger(p.h))return null;
  return {url:imageBase+p.file,source:p.source,license:p.license,licenseUrl:p.license_url,author:p.author,width:p.w,height:p.h,alt:language==='eng'?p.en:p.fr,context:language==='eng'?'File photo, not a photograph of the statistical release.':'Photo d’archives, non liée à la publication statistique.'};
}

export function parseAtom(input,language,now){
  if(!Object.hasOwn(LANG,language)||!Number.isSafeInteger(now)||input.length>MAX)throw Error('invalid input');
  let depth=0, capture=null, raw=null, found=false;
  const rows=new Map();
  const parser=new SaxesParser({xmlns:true});
  parser.on('doctype',()=>{throw Error('DOCTYPE forbidden')});
  parser.on('error',()=>{throw Error('malformed Atom feed')});
  parser.on('opentag',tag=>{
    depth++;
    if(depth===1){
      if(tag.uri!==atom||tag.local!=='feed')throw Error('unexpected feed');
      found=true;
    }
    if(depth===2&&tag.uri===atom&&tag.local==='entry'){raw={title:'',summary:'',date:'',ref:'',links:[]};return;}
    if(raw&&depth===3&&tag.uri===atom){
      if(['title','summary','updated'].includes(tag.local))capture=tag.local==='updated'?'date':tag.local;
      if(tag.local==='link'){
        const {href,rel}=tag.attributes;
        if(href?.value&&(!rel||rel.value==='alternate'))raw.links.push(href.value);
      }
    }
    if(raw&&capture==='title'&&tag.local==='span'&&tag.attributes.class?.value==='refper'){raw.refDepth=depth;}
  });
  const consume=s=>{if(raw&&capture){raw[capture]+=s;if(raw.refDepth)raw.ref+=s;}};
  parser.on('text',consume);parser.on('cdata',consume);
  parser.on('closetag',()=>{
    if(raw?.refDepth===depth)raw.refDepth=null;
    if(depth===3)capture=null;
    if(depth===2&&raw){
      const clean=s=>s.replace(/\s+/gu,' ').trim();
      const l=raw.links.length===1?fullStoryLink(raw.links[0],language):null;
      const title=clean(raw.title),text=clean(raw.summary), dateText=clean(raw.date);
      const short=/^.{32,245}?[.!?](?=\s+\D|$)/u.exec(text)?.[0];
      const date=Date.parse(dateText);
      const image=l?approvedPhoto(l.key,language):null;
      if(l&&image&&title.length>=8&&title.length<=180&&short&&short.split(/\s+/u).length<=25&&!/[<>]/.test(title+short)&&date>=now-FOUR_DAYS&&date<=now+300000&&!rows.has(l.key)){
        const ref=clean(raw.ref)||dateText.slice(0,10);
        const credit=language==='eng'
          ?`Source: Statistics Canada, ${title}, ${ref}. Reproduced and distributed on an "as is" basis with the permission of Statistics Canada.`
          :`Source : Statistique Canada, ${title}, ${ref}. Reproduit et diffusé « tel quel » avec la permission de Statistique Canada.`;
        rows.set(l.key,{id:l.key,url:l.link,title,summary:short,date:new Date(date).toISOString(),credit,licence,image});
      }
      raw=null;
    }
    depth--;
  });
  parser.write(input).close();
  if(!found)throw Error('empty Atom feed');
  return [...rows.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)).slice(0,12);
}

async function fetchFeed(lang,supplier=fetch){
  const u=sourceBase+'0-'+lang+'.atom';
  const r=await supplier(u,{redirect:'error',headers:{Accept:'application/atom+xml'},signal:AbortSignal.timeout(9000)});
  if(r.status!==200||!/^application\/(atom\+xml|xml)(?:;|$)/i.test(r.headers.get('content-type')||''))throw Error('upstream response rejected');
  const rd=r.body.getReader(), dec=new TextDecoder('utf-8',{fatal:true});
  let n=0,s='';
  try{
    for(;;){const {done,value}=await rd.read();if(done)break;n+=value.length;if(n>MAX)throw Error('upstream response too large');s+=dec.decode(value,{stream:true});}
    return s+dec.decode();
  } finally {await rd.cancel().catch(()=>{});}
}

export async function collect(db,scheduledTime,supplier=fetch){
  const snapshot={};
  const rows=await Promise.all(Object.entries(LANG).map(async ([lng,locale])=>[locale,parseAtom(await fetchFeed(lng,supplier),lng,scheduledTime)]));
  for(const [locale,entries] of rows){
    if(!entries.length)return {status:'preserved',reason:'no_fresh_photo_approved_items'};
    snapshot[locale]=entries;
  }
  const payload=JSON.stringify(snapshot);
  const buffer=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload));
  const hash=[...new Uint8Array(buffer)].map(b=>b.toString(16).padStart(2,'0')).join('');
  const sql=`INSERT INTO country_snapshot VALUES ('kanada',?1,?2,?3,?3)
     ON CONFLICT(edition) DO UPDATE SET content_json=excluded.content_json, content_hash=excluded.content_hash,
     checked_at=excluded.checked_at, changed_at=CASE WHEN country_snapshot.content_hash=excluded.content_hash THEN country_snapshot.changed_at ELSE excluded.changed_at END
     WHERE excluded.checked_at>country_snapshot.checked_at`;
  await db.prepare(sql).bind(payload,hash,scheduledTime).run();
  return {status:'checked',editions:Object.fromEntries(rows.map(([l,t])=>[l,t.length]))};
}

export default {
  async scheduled(e,env,ctx){ctx.waitUntil(collect(env.NEWS_DB,e.scheduledTime));},
  async fetch(req,env){
    const u=new URL(req.url);
    const m=/^\/pilot\/kanada\/(en-CA|fr-CA)\.json$/.exec(u.pathname);
    if(!m||u.search)return new Response('Not found',{status:404});
    if(!['GET','HEAD'].includes(req.method))return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}});
    const row=await env.NEWS_DB.prepare("SELECT * FROM country_snapshot WHERE edition='kanada'").first();
    if(!row)return new Response('No verified snapshot yet',{status:503,headers:{'Cache-Control':'no-store'}});
    const state=Date.now()-row.checked_at>7200000?'last_known':'fresh';
    const headers={'Cache-Control':'public, max-age=120','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'};
    return new Response(req.method==='HEAD'?null:JSON.stringify({edition:'kanada',language:m[1],state,checkedAt:new Date(row.checked_at).toISOString(),changedAt:new Date(row.changed_at).toISOString(),items:JSON.parse(row.content_json)[m[1]]}),{headers});
  },
};
