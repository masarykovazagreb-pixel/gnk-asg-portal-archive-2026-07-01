import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkV10Sitemap, V10_SITEMAP } from '../scripts/v10-sitemap-public-v1.mjs';
const root=x=>'<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+x+'</urlset>';
const row=x=>'<url><loc>'+x+'</loc></url>';
const one=row('https://gnk-asg.hr/aktual/');
const defaults={url:V10_SITEMAP,status:200,contentType:'application/xml; charset=utf-8',xml:root(one)};
test('accept exact good URLset',()=>assert.equal(checkV10Sitemap(defaults),1));
test('reject redirect, fake XML and out-of-scope children',()=>{
 for(const bad of [{url:'https://gnk-asg.hr/sitemap.xml'},{status:302},{contentType:'text/html'},{xml:'<html>'+root(one)+'</html>'},{xml:root(one+one)},{xml:root(row('https://example.net/aktual/'))},{xml:root(row('https://gnk-asg.hr/aktual-admin/'))},{xml:root('')},{xml:root(row('https://gnk-asg.hr/aktuality/'))}]){
  assert.throws(()=>checkV10Sitemap({...defaults,...bad}));
 }
});

test('validate the namespace rather than the spelling of an XML prefix',()=>{
 const xml='<s:urlset xmlns:s="http://www.sitemaps.org/schemas/sitemap/0.9"><s:url><s:loc>https://gnk-asg.hr/aktual/?a=1&amp;b=2</s:loc></s:url></s:urlset>';
 assert.equal(checkV10Sitemap({...defaults,xml}),1);
});
test('reject malformed or structurally misleading XML',()=>{
 for(const xml of [
  root(one).slice(0,-2),
  root(one+'<unknown/>'),
  root('<outer>'+one+'</outer>'),
  root('<url><loc><loc>https://gnk-asg.hr/aktual/</loc></loc></url>'),
  root('<url><loc>https://gnk-asg.hr/aktual/</loc><loc>https://gnk-asg.hr/aktual/sport</loc></url>'),
  root('<url xmlns="urn:other"><loc>https://gnk-asg.hr/aktual/</loc></url>'),
  root('<url><loc xmlns="urn:other">https://gnk-asg.hr/aktual/</loc></url>'),
  root(one).replace('http://www.sitemaps.org/schemas/sitemap/0.9','urn:other'),
  root(one+'junk'),
  root('<url><loc>https://gnk-asg.hr/aktual/</loc><lastmod>2026-12-12</lastmod><lastmod>2026-12-12</lastmod></url>'),
  '<!DOCTYPE urlset>'+root(one).replace('<?xml version="1.0"?>','')
 ]) assert.throws(()=>checkV10Sitemap({...defaults,xml}));
});
test('reject noncanonical hosts and V10 path escapes',()=>{
 for(const u of ['http://gnk-asg.hr/aktual/','https://www.gnk-asg.hr/aktual/','https://x@gnk-asg.hr/aktual/','https://gnk-asg.hr/aktual/../a','https://gnk-asg.hr/aktual/a%2fb','https://gnk-asg.hr/aktual/a#b'])assert.throws(()=>checkV10Sitemap({...defaults,xml:root(row(u))}));
});
