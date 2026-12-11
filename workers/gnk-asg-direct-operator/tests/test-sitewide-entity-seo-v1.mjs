import assert from 'node:assert/strict';
import {enhancePublicEntitySeo,VERSION} from '../src/sitewide-entity-seo-v1.js';

const html='<!doctype html><html><head><title>Tržišta</title><link rel="canonical" href="https://gnk-asg.hr/markets/"><meta property="og:image" content="https://gnk-asg.hr/assets/market.webp"></head><body><main>Tržišta</main></body></html>';
const request=new Request('https://gnk-asg.hr/markets/');
const response=new Response(html,{status:200,headers:{'content-type':'text/html'}});
const enriched=await enhancePublicEntitySeo(response,request);
const body=await enriched.text();
assert.equal(enriched.headers.get('x-gnk-entity-seo'),VERSION);
assert.match(body,/Nermin Sefi(?:ć|c)/);
assert.match(body,/GNK ASG d\.o\.o\./);
assert.match(body,/GNK DINAMO Ltd\./);
assert.match(body,/https:\/\/gnk-asg\.hr\/markets\//);
assert.match(body,/og:image:alt/);
assert.match(body,/ImageObject/);
assert.match(body,/data-gnk-entity-seo="v1"/);

const english=await enhancePublicEntitySeo(new Response(html.replace('https://gnk-asg.hr/markets/','https://gnk-asg.hr/en/markets/'),{headers:{'content-type':'text/html'}}),new Request('https://gnk-asg.hr/en/markets/'));
assert.match(await english.text(),/https:\/\/gnk-asg\.hr\/en\/markets\//);

const noindexHtml='<!doctype html><html><head><meta name="robots" content="noindex,follow"></head><body>private</body></html>';
const noindex=await enhancePublicEntitySeo(new Response(noindexHtml,{headers:{'content-type':'text/html'}}),new Request('https://gnk-asg.hr/private/'));
assert.equal(await noindex.text(),noindexHtml);
assert.equal(noindex.headers.get('x-gnk-entity-seo'),null);

const json='{"ok":true}';
const api=await enhancePublicEntitySeo(new Response(json,{headers:{'content-type':'application/json'}}),new Request('https://gnk-asg.hr/api/test'));
assert.equal(await api.text(),json);
assert.equal(api.headers.get('x-gnk-entity-seo'),null);

// A collection with an existing entity graph must not acquire invented author metadata.
const existing={'@context':'https://schema.org','@graph':[
 {'@type':'WebSite','@id':'https://gnk-asg.hr/#website',name:'GNK ASG'},
 {'@type':'Organization','@id':'https://gnk-asg.hr/#gnk-dinamo-ltd',url:'https://gnk-asg.hr/usa/'},
 {'@type':'Person','@id':'https://gnk-asg.hr/#nermin-sefic',name:'Nermin Sefić'},
 {'@type':'CollectionPage','@id':'https://gnk-asg.hr/gnk-aktual/#webpage'}]};
const newsHtml='<html><head><title>Aktual Media</title><link rel="canonical" href="https://gnk-asg.hr/gnk-aktual/"><script type="application/ld+json">'+JSON.stringify(existing)+'</script></head><body>News</body></html>';
const newsRequest=new Request('https://gnk-asg.hr/gnk-aktual/');
const news=await enhancePublicEntitySeo(new Response(newsHtml,{headers:{'content-type':'text/html'}}),newsRequest);
const newsBody=await news.text();
assert.doesNotMatch(newsBody,/<meta name="author"|<link rel="author"|<meta name="keywords"/i);
assert.equal((newsBody.match(/"@type":"WebSite"/g)||[]).length,1);
assert.equal((newsBody.match(/"@id":"https:\/\/gnk-asg.hr\/#gnk-dinamo-ltd","url"/g)||[]).length,1);
assert.equal(await (await enhancePublicEntitySeo(new Response(newsBody,{headers:{'content-type':'text/html'}}),newsRequest)).text(),newsBody);
const blocked=await enhancePublicEntitySeo(new Response(newsHtml,{headers:{'content-type':'text/html','x-robots-tag':'noindex'}}),newsRequest);
assert.equal(await blocked.text(),newsHtml);
assert.equal(blocked.headers.get('x-gnk-entity-seo'),null);
console.log(JSON.stringify({ok:true,version:VERSION}));
