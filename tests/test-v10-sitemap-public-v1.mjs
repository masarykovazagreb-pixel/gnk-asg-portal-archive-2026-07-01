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
