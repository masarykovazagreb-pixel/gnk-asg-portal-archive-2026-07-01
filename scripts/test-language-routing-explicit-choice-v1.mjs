import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs.readFileSync(process.argv[2] || new URL('../apps/portal/assets/language-routing.js', import.meta.url), 'utf8');
const host = 'https://gnk-asg.hr';
function visit(path, counterpart, stored, webdriver = false) {
  const events = [], links = new Map(), en = /\/en(?:\/|$)/.test(path);
  const buttons = ['hr', 'en'].map(lang => ({ dataset: {lang}, classList: {toggle() {}}, setAttribute(k,v) {this[k]=v}, removeAttribute(k) {delete this[k]} }));
  const base = new URL(path, host);
  links.set('link[rel="canonical"]', base.href);
  if (counterpart) links.set('link[rel="alternate"][hreflang="' + (en ? 'hr' : 'en') + '"]', new URL(counterpart, host).href);
  const location = {href:base.href, pathname:base.pathname, search:base.search, hash:base.hash, replace(p) {events.push(['replace',p])}, assign(p) {events.push(['assign',p])}};
  const localStorage = stored === 'blocked' ? {getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}} : {getItem:()=>stored,setItem(){}};
  vm.runInNewContext(source,{URL,window:{location}, navigator:{webdriver}, localStorage,
    document:{querySelector(k){return links.has(k)?{getAttribute:()=>links.get(k)}:null},querySelectorAll(k){return k.startsWith('.language-switch')?buttons:[]}},
    setInterval(){throw Error('expected language buttons')},setTimeout(){},clearInterval(){}});
  return {events,buttons};
}
for (const [path,other] of [['/','/en/'], ['/gnk-aktual/','/en/gnk-aktual/'], ['/en/','/'], ['/en/gnk-aktual/','/gnk-aktual/']]) {
  const en = path.startsWith('/en/');
  for (const stored of [null,'en','hr','blocked']) for (const automated of [false,true]) {
    const {events,buttons} = visit(path,other,stored,automated);
    assert.deepEqual(events,[],`unexpected navigation on loading ${path} (storage=${stored}, webdriver=${automated})`);
    buttons[en ? 0 : 1].onclick({preventDefault(){}});
    assert.deepEqual(events,[['assign',other]],`explicit switch for ${path}`);
  }
}
const missing=visit('/nermin-sefic/',null,null);
assert.deepEqual(missing.events,[]);
assert.equal(missing.buttons[1]['aria-disabled'],'true');
missing.buttons[1].onclick({preventDefault(){}});
assert.deepEqual(missing.events,[]);
console.log('33 language-routing cases passed; locale changed only by explicit choice.');
