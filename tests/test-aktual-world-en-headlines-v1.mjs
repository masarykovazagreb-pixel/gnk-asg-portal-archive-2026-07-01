import test from 'node:test';
import assert from 'node:assert/strict';
import {updateHeadlineBlock} from '../scripts/materialize-aktual-world-en-headlines-v1.mjs';
const now=Date.parse('2026-12-04T10:00:00Z'),slug='hrvatska';
const page='<html><head><meta name="robots" content="noindex,follow"></head><main>preserve https://aktualmedia.netlify.app/</main></html>';
const row={title:'<script>bad</script>',source:'Publisher & co',url:'https://publisher.org/news?a=1&b=2',publishedAt:'2026-12-04T09:00:00Z',body:'DO_NOT_COPY'};
const cache={scopeUpdatedAt:{countries:{[slug]:'2026-12-04T09:30:00Z'}},countries:{[slug]:[row,{...row,url:'javascript:alert(1)'},{...row,url:'https://publisher.org/future',publishedAt:'2026-12-05'}]}};
test('materializes source links, escapes untrusted text, preserves metadata and is idempotent',()=>{
 const first=updateHeadlineBlock(page,cache,slug,now);
 assert.equal(first.count,1);assert.match(first.html,/&lt;script&gt;bad/);assert.doesNotMatch(first.html,/<script>|DO_NOT_COPY|javascript:|publisher.org\/future/);
 assert.match(first.html,/a=1&amp;b=2/);assert.match(first.html,/noindex,follow/);assert.match(first.html,/https:\/\/aktualmedia.netlify.app\//);
 assert.equal(updateHeadlineBlock(first.html,cache,slug,now).html,first.html);
 assert.match(first.html,/not independently verified AKTUAL MEDIA articles/);
 assert.equal(first.html.replace(/<!-- AKTUAL-WORLD-EN-HEADLINES-V1:START -->[\s\S]*?<!-- AKTUAL-WORLD-EN-HEADLINES-V1:END -->\n/,''),page);
});
test('stale or absent scope clears old links; partial refresh cannot make other scopes fresh',()=>{
 const first=updateHeadlineBlock(page,cache,slug,now);
 const old=updateHeadlineBlock(first.html,cache,slug,now+25*3600000);
 assert.equal(old.count,0);assert.doesNotMatch(old.html,/publisher.org/);
 assert.equal(updateHeadlineBlock(page,{...cache,updatedAt:new Date(now).toISOString()},'japan',now).count,0);
 assert.throws(()=>updateHeadlineBlock(page.replace('</main>',''),cache,slug,now));
 assert.throws(()=>updateHeadlineBlock(page+'<!-- AKTUAL-WORLD-EN-HEADLINES-V1:START -->',cache,slug,now));
});
