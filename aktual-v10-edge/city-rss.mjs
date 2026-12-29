// Link-only city RSS. The same source review policy and freshness checks govern
// both the city page and its feed; publisher headlines, body and pictures are never copied.
import {fetchCitySources,localSourceListing,reviewedCitySourceIds} from './city-editions.mjs'
export const cityRssPath='/aktual/api/rss/city/banja-luka'
const cityCanonical='https://gnk-asg.hr/aktual/?city=banja-luka'
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c])
const descriptions={
 available:'Poveznice iz posljednjeg svježeg i provjerenog ciklusa.',
 unavailable:'Trenutno nije dostupan potvrđeni ciklus izvora.',
 stale:'Zadnji ciklus nije svjež. Stare poveznice nisu prikazane.',
 'unavailable-local':'Nema potvrđenih zapisa s oznakom Banja Luka.',
 'review-pending':'Lokalne poveznice čekaju potvrdu opsega i prava izvora.'
}
function cityRssXml(listing){
 const description=descriptions[listing.status]||descriptions.unavailable
 // Emit only the already policy-filtered metadata. Date precision remains a
 // day, rather than fabricating a publication time for date-only RSS inputs.
 const items=listing.status==='available'?listing.items:[]
 return '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>Aktual Media · Banja Luka — izvori</title><link>'+esc(cityCanonical)+'</link><atom:link href="https://gnk-asg.hr'+cityRssPath+'" rel="self" type="application/rss+xml"/><description>'+esc(description)+'</description><language>bs</language>'+items.map(x=>'<item><title>'+esc(x.source+' · izvorna poveznica')+'</title><link>'+esc(x.href)+'</link><guid isPermaLink="true">'+esc(x.href)+'</guid><dc:date>'+esc(x.date)+'</dc:date><source url="'+esc(new URL(x.href).origin)+'">'+esc(x.source)+'</source></item>').join('')+'</channel></rss>'
}
export async function cityRssResponse(sync,headers={},now=Date.now(),reviewed=reviewedCitySourceIds){
 const data=await fetchCitySources(sync)
 const listing=localSourceListing(data,now,reviewed)
 const available=listing.status==='available'&&listing.items.length>0
 const h=new Headers(headers)
 h.set('content-type','application/rss+xml; charset=utf-8')
 h.set('cache-control','no-store')
 h.set('x-aktual-city-feed-status',listing.status)
 if(!available)h.set('retry-after','120')
 return new Response(cityRssXml(listing),{status:available?200:503,headers:h})
}
