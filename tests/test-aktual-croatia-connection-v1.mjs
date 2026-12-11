import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const newLink='https://aktual-media-gnk-asg-nlcc.zai-ai.site/';
const link='https://j1hex9qg03f0-d.space-z.ai/?country=hrvatska';
test('portal and AKTUAL entry points visibly link to the external Croatia test edition',()=>{
 for(const [file,label] of [
  ['apps/portal/index.html','Vanjsko probno izdanje Hrvatska'],['apps/portal/en/index.html','External Croatia test edition'],
  ['apps/portal/aktual-media/index.html','Hrvatska: vanjsko probno izdanje'],['apps/portal/en/aktual-media/index.html','Croatia: external test edition'],
  ['apps/portal/gnk-aktual/index.html','Hrvatska · vanjsko probno izdanje'],['apps/portal/en/gnk-aktual/index.html','Croatia · external test edition'],
 ]){
  const html=fs.readFileSync(file,'utf8');const expected=(file==='apps/portal/index.html'||file.endsWith('/gnk-aktual/index.html'))?newLink:link;assert.ok(html.includes(`href="${expected}" rel="external noopener noreferrer">${label}`),file);
  for(const tag of ['#NerminSefić','#NerminSefic','#AKTUALMEDIA']) assert.ok(html.toLowerCase().includes(tag.toLowerCase()),`${file}: ${tag}`);
  assert.match(html,/<link rel="canonical" href="https:\/\/gnk-asg\.hr\//,file);
 }
 const source=fs.readFileSync('apps/region/engine/data-desk.mjs','utf8');assert.ok(source.includes(link));assert.ok(source.includes('Croatia: external test edition'));
 const js=fs.readFileSync('apps/portal/assets/aktual-media-world-v1.js','utf8');assert.ok(js.includes(link));assert.ok(js.includes('Hrvatska · vanjsko probno izdanje'));
});
test('Croatian hub meta descriptions are consistent, meaningful and stable',()=>{
 const html=fs.readFileSync('apps/portal/gnk-aktual/index.html','utf8');
 const attrs=['name="description"','property="og:description"','name="twitter:description"'];
 const values=attrs.map(a=>html.match(new RegExp(`<meta ${a} content="([^"]*)"`))?.[1]);
 assert.ok(values.every(Boolean));assert.equal(new Set(values).size,1);assert.match(values[0],/Hrvatske i svijeta/);assert.match(values[0],/Nermin Sefić/);assert.ok(values[0].length<=160);
 const source=fs.readFileSync('apps/region/engine/aktual-central.mjs','utf8');assert.ok(source.includes('const metaDesc = `'+values[0]+'`'));
});

test('Both GNK Aktual landing pages keep visual sections, live directory and correct promotion links',()=>{
 for (const [prefix, title] of [['', 'SVIJET JE<br><span>BLIŽE NEGO IKAD.'], ['en/', 'THE WORLD IS<br><span>CLOSER THAN EVER.']]) {
  const page=fs.readFileSync(`apps/portal/${prefix}gnk-aktual/index.html`,'utf8');
  assert.ok(page.includes(title), prefix);
  assert.ok(page.includes('<section class="am-zg-takeover"'), prefix);
  for (const cls of ['am-promo-cta','am-world-preview__cta']) {
   assert.ok(page.includes(`class="${cls}" href="${newLink}"`), prefix+cls);
  }
  for (const cls of ['am-zg-main','am-zg-sponsor']) {
   assert.ok(page.includes(`class="${cls}" href="https://j1hex9qg03f0-d.space-z.ai/"`), prefix+cls);
  }
  assert.ok(page.includes(`class="am-zg-actions"><a href="${newLink}"`), prefix);
  assert.ok(page.includes('href="https://gnk-asg.hr/gnk-aktual/novosti/world-live/povezana-izdanja/"'), prefix);
  assert.ok(!page.includes('href="'+link+'"'), prefix);
  assert.ok(!page.includes(encodeURIComponent(link)), prefix);
  assert.ok(page.includes('href="https://j1hex9qg03f0-d.space-z.ai/"'), prefix);
  assert.ok(page.includes('href="https://j1hex9qg03f0-d.space-z.ai/?city=zagreb"'), prefix);
 }
});
test('runtime reinserts the new href only on GNK Aktual, including feed failure',()=>{
 const source=fs.readFileSync('apps/portal/assets/aktual-media-world-v1.js','utf8');
 const start="  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot,{once:true}); else boot();";
 assert.equal(source.split(start).length,2);
 for(const [pathname,lang,expected,unexpected] of [
  ['/gnk-aktual/','hr',newLink,link],['/gnk-aktual','hr',newLink,link],['/gnk-aktual/index.html','hr',newLink,link],
  ['/en/gnk-aktual/','en',newLink,link],['/gnk-aktual/media/','hr',link,newLink],
 ]){
  const sections={amSectionNav:{},amLead:{}};
  const document={location:{pathname}, documentElement:{lang}, body:{dataset:{}},addEventListener(){},getElementById:name=>sections[name]};
  vm.runInNewContext(source.replace(start,'  renderSectionNav([],{}); renderUnavailable();'),{document});
  for(const name of Object.keys(sections)){
   assert.ok(sections[name].innerHTML.includes('href="'+expected+'"'),pathname+' '+name);
   assert.ok(!sections[name].innerHTML.includes('href="'+unexpected+'"'),pathname+' '+name);
  }
 }
});

test('GNK Aktual pop-up shares the new link, without changing its share action',()=>{
 const html=fs.readFileSync('apps/portal/gnk-aktual/index.html','utf8');
 const links=[...html.matchAll(/<a class="am-promo-share" href="([^"]+)"/g)];
 assert.equal(links.length,1);
 const share=new URL(links[0][1].replaceAll('&amp;','&'));
 assert.equal(share.origin,'https://twitter.com');
 assert.equal(share.pathname,'/intent/tweet');
 assert.deepEqual(share.searchParams.getAll('url'),[newLink]);
 assert.match(share.searchParams.get('text'),/probni pregled Hrvatske/);
});
test('regeneration preserves both languages, approved targets and single promo landmarks', async()=>{
 const {applyWorldPreview,normalizeLandingWorldLinks}=await import('../apps/region/engine/world-external-promo-v1.mjs');
 for(const lang of ['hr','en']){
  const path='apps/portal/'+(lang==='en'?'en/':'')+'gnk-aktual/index.html';
  const page=fs.readFileSync(path,'utf8');
  const stale=page.replaceAll(newLink,link).replaceAll(encodeURIComponent(newLink),encodeURIComponent(link));
  const result=normalizeLandingWorldLinks(applyWorldPreview(stale,lang));
  assert.equal(result.split('id="am-world-preview-title"').length-1,1);
  assert.equal(result.split('id="amZgModal"').length-1,1);
  assert.equal(result.split('id="amPromoModal"').length-1,1);
  assert.ok(result.includes(lang==='en'?'CLOSER THAN EVER.':'BLIŽE NEGO IKAD.'));
  assert.ok(result.includes(`class="am-zg-actions"><a href="${newLink}"`));
  assert.ok(result.includes('href="https://gnk-asg.hr/gnk-aktual/novosti/world-live/povezana-izdanja/"'));
  assert.ok(!result.includes('href="'+link+'"'));
  assert.ok(!result.includes(encodeURIComponent(link)));
  assert.ok(result.includes('href="https://j1hex9qg03f0-d.space-z.ai/"'));
  assert.ok(result.includes('href="https://j1hex9qg03f0-d.space-z.ai/?city=zagreb"'));
  assert.equal(normalizeLandingWorldLinks(applyWorldPreview(result,lang)),result);
 }
});
