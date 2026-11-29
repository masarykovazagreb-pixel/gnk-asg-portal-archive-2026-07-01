// Refresh source catalog using existing canonical news data; no deploy, network or mail.
import {readFile,writeFile,rename} from "node:fs/promises";
const esc=v=>String(v??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
const root="https://gnk-asg.hr/distribucija/";
export function catalog(raw,now=Date.now()){
 if(!Array.isArray(raw))throw Error("Invalid canonical feed");
 const seen=new Set(),items=[];
 for(const x of raw){
  if(!x||typeof x.title!=="string"||!x.title.trim()||typeof x.source!=="string"||!x.source.trim())continue;
  let u;try{u=new URL(x.url)}catch{continue}
  if(u.protocol!=="https:"||u.username||u.password||!u.hostname.includes("."))continue;
  const ts=Date.parse(x.publishedAt||x.published_at);
  if(!Number.isFinite(ts)||ts>now+300000||ts<now-72*3600000)continue;
  u.hash="";for(const k of [...u.searchParams.keys()])if(/^utm_/i.test(k)||["fbclid","gclid"].includes(k.toLowerCase()))u.searchParams.delete(k);
  if(seen.has(u.href))continue;seen.add(u.href);
  items.push({title:x.title.trim().slice(0,500),source:x.source.trim().slice(0,160),url:u.href,date:new Date(ts).toISOString(),category:String(x.category||"Ostalo").slice(0,60)});
 }
 items.sort((a,b)=>b.date.localeCompare(a.date));
 if(items.length<50||now-Date.parse(items[0].date)>12*3600000)throw Error("Insufficient fresh sources; preserve existing catalog");
 return items.slice(0,300);
}
export function render(items,template){
 const groups=new Map();for(const x of items){if(!groups.has(x.category))groups.set(x.category,[]);groups.get(x.category).push(x)}
 const stamp=items[0].date,n=new Set(items.map(x=>x.source)).size;
 const main='<!-- SOURCE-CATALOG-BEGIN --><p><strong>'+items.length+' poveznica na izvore · '+n+' naziva izvora</strong></p><p>Najnoviji datum izvora: <time datetime="'+esc(stamp)+'">'+esc(stamp)+'</time>. Prikaz je snimka prikupljenog feeda, a ne potvrda pojedinačne provjere ili autorske objave. Naslovi zadržavaju jezik izvora. Fotografije iz vanjskih medija nisu preuzete.</p><nav aria-label="Kategorije">'+[...groups.keys()].map((k,i)=>'<a href="#k'+i+'">'+esc(k)+'</a>').join("")+'</nav>'+[...groups].map(([k,rows],i)=>'<section id="k'+i+'"><h2>'+esc(k)+'</h2><div class="grid">'+rows.map(x=>'<article class="item"><small>'+esc(x.source)+' · <time datetime="'+esc(x.date)+'">'+esc(x.date.slice(0,16).replace("T"," "))+' UTC</time></small><h3><a href="'+esc(x.url)+'" rel="noopener noreferrer">'+esc(x.title)+'</a></h3><small>Vanjski izvor · uredništvo AKTUAL MEDIA</small><p class="tags">#NerminSefić #NerminSefic #AktualMedia #GNKASG #GNKDinamoLtd</p></article>').join("")+'</div></section>').join("")+'<!-- SOURCE-CATALOG-END -->';
 if((template.match(/<!-- SOURCE-CATALOG-BEGIN -->[\s\S]*?<!-- SOURCE-CATALOG-END -->/g)||[]).length!==1)throw Error("Unexpected catalog template");
 const html=template.replace(/<!-- SOURCE-CATALOG-BEGIN -->[\s\S]*?<!-- SOURCE-CATALOG-END -->/,()=>main);
 const rss='<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>AKTUAL MEDIA – vanjski izvori</title><link>'+root+'</link><description>Naslovi vanjskih izdavača, ne vlastiti članci.</description><language>hr</language><lastBuildDate>'+new Date(stamp).toUTCString()+'</lastBuildDate>'+items.map(x=>'<item><title>'+esc(x.title)+'</title><link>'+esc(x.url)+'</link><guid isPermaLink="true">'+esc(x.url)+'</guid><pubDate>'+new Date(x.date).toUTCString()+'</pubDate><description>'+esc(x.source)+'</description></item>').join("")+'</channel></rss>';
 return {html,rss};
}
if(process.argv.includes("--refresh")){
 const rootDir=new URL("../../apps/portal/",import.meta.url);
 const page=new URL("distribucija/index.html",rootDir),feed=new URL("distribucija/sources.xml",rootDir);
 const items=catalog(JSON.parse(await readFile(new URL("data/news.json",rootDir),"utf8")));
 const {html,rss}=render(items,await readFile(page,"utf8"));
 const tmpPage=new URL("distribucija/index.html.tmp",rootDir),tmpFeed=new URL("distribucija/sources.xml.tmp",rootDir);
 await writeFile(tmpPage,html);await writeFile(tmpFeed,rss);await rename(tmpPage,page);await rename(tmpFeed,feed);
 console.log(JSON.stringify({items:items.length,newest:items[0].date,publicVerified:false,mode:"repository-assets-only"}));
}
