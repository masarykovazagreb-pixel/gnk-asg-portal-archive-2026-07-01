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
  const html=fs.readFileSync(file,'utf8');const expected=newLink;assert.ok(!html.includes(link),file);assert.ok(html.includes(`href="${expected}" rel="external noopener noreferrer">${label}`),file);
  for(const tag of ['#NerminSefić','#NerminSefic','#AKTUALMEDIA']) assert.ok(html.toLowerCase().includes(tag.toLowerCase()),`${file}: ${tag}`);
  assert.match(html,/<link rel="canonical" href="https:\/\/gnk-asg\.hr\//,file);
 }
 const source=fs.readFileSync('apps/region/engine/data-desk.mjs','utf8');assert.ok(source.includes(newLink));assert.ok(source.includes('Croatia: external test edition'));
 const js=fs.readFileSync('apps/portal/assets/aktual-media-world-v1.js','utf8');assert.ok(js.includes(newLink));assert.ok(js.includes('Hrvatska · vanjsko probno izdanje'));
});
test('Croatian hub meta descriptions are consistent, meaningful and stable',()=>{
 const html=fs.readFileSync('apps/portal/gnk-aktual/index.html','utf8');
 const attrs=['name="description"','property="og:description"','name="twitter:description"'];
 const values=attrs.map(a=>html.match(new RegExp(`<meta ${a} content="([^"]*)"`))?.[1]);
 assert.ok(values.every(Boolean));assert.equal(new Set(values).size,1);assert.match(values[0],/Hrvatske i svijeta/);assert.match(values[0],/Nermin Sefić/);assert.ok(values[0].length<=160);
 const source=fs.readFileSync('apps/region/engine/aktual-central.mjs','utf8');assert.ok(source.includes('const metaDesc = `'+values[0]+'`'));
});

test('GNK Aktual replaces all five Croatia preview hrefs, including its pop-up',()=>{
 const html=fs.readFileSync('apps/portal/gnk-aktual/index.html','utf8');
 assert.equal(html.split('href="'+newLink+'"').length-1,5);
 assert.equal(html.split('href="'+link+'"').length-1,0);
 assert.ok(html.includes('class="am-promo-cta" href="'+newLink+'"'));
 assert.ok(html.includes('class="am-world-preview__cta" href="'+newLink+'"'));
});
test('runtime reinserts the approved Croatia href, including feed failure',()=>{
 const source=fs.readFileSync('apps/portal/assets/aktual-media-world-v1.js','utf8');
 const start="  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot,{once:true}); else boot();";
 assert.equal(source.split(start).length,2);
 for(const [pathname,lang,expected,unexpected] of [
  ['/gnk-aktual/','hr',newLink,link],['/gnk-aktual','hr',newLink,link],['/gnk-aktual/index.html','hr',newLink,link],
  ['/en/gnk-aktual/','en',newLink,link],['/gnk-aktual/media/','hr',newLink,link],
  ['/aktual-media/','hr',newLink,link],['/en/aktual-media/','en',newLink,link],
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


test('regenerating the Croatia promotion cannot restore the retired link',async()=>{
 const {applyWorldPreview}=await import('../apps/region/engine/world-external-promo-v1.mjs');
 const input=fs.readFileSync('apps/portal/gnk-aktual/index.html','utf8');
 const generated=applyWorldPreview(input);
 assert.ok(generated.includes('href="'+newLink+'"'));
 assert.ok(!generated.includes('href="'+link+'"'));
 assert.ok(!generated.includes(encodeURIComponent(link)));
 assert.ok(generated.includes('href="https://j1hex9qg03f0-d.space-z.ai/"'));
 assert.ok(generated.includes('href="https://j1hex9qg03f0-d.space-z.ai/?city=zagreb"'));
 assert.equal(applyWorldPreview(generated),generated);
});
