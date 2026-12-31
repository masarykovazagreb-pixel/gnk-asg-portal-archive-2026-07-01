// Ordinary server-rendered editorial navigation from the same public Press.list as RSS.
const PATH=/^\/aktual\/(?:vijesti|komentari|analize|intervjui|kolumne|priopcenja)\/[a-z0-9-]+-[a-f0-9]{12}\/$/;
const LANG=/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i;
const AGE=48*60*60*1000,LIMIT=15,SCAN=100;
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function recentOwnRows(list,now=Date.now()){
 if(!Array.isArray(list))return [];
 const seen=new Set(),rows=[];
 for(const a of list.slice(0,SCAN)){
  if(!a||a.hidden===true||a.hidden===1||typeof a.url!=='string'||!PATH.test(a.url)||typeof a.title!=='string'||!a.title.trim()||a.title.length>400||/[\x00-\x1f\x7f<>]/.test(a.title)||typeof a.lang!=='string'||!LANG.test(a.lang))continue;
  const t=Date.parse(a.date);if(!Number.isFinite(t)||t>now||t<now-AGE||seen.has(a.url))continue;seen.add(a.url);rows.push({url:a.url,title:a.title,lang:a.lang,published:new Date(t).toISOString(),at:t});
 }
 return rows.sort((a,b)=>b.at-a.at||a.url.localeCompare(b.url)).slice(0,LIMIT);
}
export function recentOwnLinks(list,now=Date.now()){
 const rows=recentOwnRows(list,now);if(!rows.length)return '';
 return '<section data-am-recent-own="1" aria-labelledby="am-recent-own-title" style="background:#131722;color:#f8f6f1;padding:20px 6%;font:16px/1.5 system-ui"><h2 id="am-recent-own-title" style="margin:0 0 12px">Najnovije iz svih izdanja</h2><ol style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px 24px;padding-left:1.5rem">'+rows.map(a=>'<li><a lang="'+escape(a.lang)+'" href="'+escape(a.url)+'" style="color:#fff;text-decoration:underline">'+escape(a.title)+'</a><br><time datetime="'+a.published+'" style="color:#c7c9d0;font-size:.8rem">'+escape(new Date(a.at).toLocaleString('hr-HR',{timeZone:'Europe/Zagreb',dateStyle:'short',timeStyle:'short'}))+' Zagreb</time></li>').join('')+'</ol><a href="/aktual/arhiva/" style="color:#ffb4ba;text-decoration:underline">Sve uredničke objave u arhivi</a></section>';
}
