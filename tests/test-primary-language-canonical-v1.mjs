import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const script=fs.readFileSync('apps/portal/assets/language-routing.js','utf8');
function run(path,stored=null) {
 const langHref=path.startsWith('/en/')?path.slice(3):'/en'+path;
 const nav={redirects:[],links:[]};let pref=stored;
 const anchors=['Hrvatski','English'].map(textContent=>({textContent,href:'',attrs:{},getAttribute(name){return this.attrs[name]},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]}}));
 const location={pathname:path,href:'https://gnk-asg.hr'+path,search:'',hash:'',replace(v){nav.redirects.push(v)},assign(v){nav.redirects.push(v)}};
 const document={querySelector(q){return {getAttribute:()=>q.includes('canonical')?path:langHref}},querySelectorAll(q){return q==='.lang a'?anchors:[]}};
 vm.runInNewContext(script,{window:{location}, navigator:{webdriver:false},document,localStorage:{getItem:()=>pref,setItem:(_,v)=>{pref=v}},URL,setInterval(){},clearInterval(){},setTimeout(){}});
 return {nav,anchors,pref};
}
test('first live visitor keeps the requested language on canonical brand routes',()=>{
 for (const path of ['/', '/index.html', '/gnk-aktual', '/gnk-aktual/', '/aktual-media/', '/nermin-sefic/', '/usa/', '/gnk-aktual/novosti/']) assert.deepEqual(run(path).nav.redirects,[],path);
 assert.deepEqual(run('/en/gnk-aktual/').nav.redirects,[]);
 assert.deepEqual(run('/existing-legacy/').nav.redirects,[], 'legacy URLs keep the requested language');
});
test('manual reciprocal language links remain usable',()=>{
 const h=run('/gnk-aktual/'); assert.equal(h.anchors[0].attrs['aria-current'],'page');assert.equal(h.anchors[1].href,'/en/gnk-aktual/');assert.equal(h.pref,'hr');
 const e=run('/en/gnk-aktual/'); assert.equal(e.anchors[1].attrs['aria-current'],'page');assert.equal(e.anchors[0].href,'/gnk-aktual/');
});
