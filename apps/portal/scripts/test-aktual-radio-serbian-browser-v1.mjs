import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import {pathToFileURL} from 'node:url'
const playwright=process.env.RADIO_PLAYWRIGHT_MODULE
assert(playwright,'Set RADIO_PLAYWRIGHT_MODULE to the installed Playwright module')
const {chromium}=await import(pathToFileURL(playwright).href)
import os from 'node:os'
import {execFileSync} from 'node:child_process'
const candidate=path.resolve(process.env.RADIO_TEST_CANDIDATE_DIR||'apps/portal')
const baseSha=process.env.RADIO_TEST_BASE_SHA||'18f0090300dc07d1d232d8b8775180694d559dae'
assert.match(baseSha,/^[0-9a-f]{40}$/)
function readBase(){
 if(process.env.RADIO_TEST_BASE_DIR)return path.resolve(process.env.RADIO_TEST_BASE_DIR)
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aktual-radio-pr-base-'))
 process.on('exit',()=>fs.rmSync(dir,{recursive:true,force:true}))
 for(const name of ['assets/aktual-radio-player-v1.js','assets/aktual-media-radio-install-v1.js','radio/player/index.html']){
  const file=path.join(dir,name);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,execFileSync('git',['show',baseSha+':apps/portal/'+name],{maxBuffer:2*1024*1024}))
 }
 return dir
}
const base=readBase()
const allow=new Set(['/radio/player/','/assets/aktual-radio-player-v1.js','/assets/aktual-media-radio-install-v1.js'])
function serve(root){
 return new Promise(resolve=>{
  const server=http.createServer((req,res)=>{
   const u=new URL(req.url,'http://127.0.0.1');if(!allow.has(u.pathname)){res.writeHead(404);res.end();return}
   const f=path.join(root,u.pathname==='/radio/player/'?'radio/player/index.html':u.pathname.slice(1));res.writeHead(200,{'content-type':f.endsWith('.html')?'text/html;charset=utf-8':'application/javascript;charset=utf-8'});res.end(fs.readFileSync(f))
  });server.listen(0,'127.0.0.1',()=>resolve({server,origin:'http://127.0.0.1:'+server.address().port}))
 })
}
const old=await serve(base),current=await serve(candidate)
const executablePath=process.env.RADIO_CHROME_BIN;assert(executablePath,'Set RADIO_CHROME_BIN to a Chrome/Chromium executable');
let browser;try{browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']})}catch(err){old.server.close();current.server.close();throw err}
async function rendered(origin,lang,station,{change=false,autoplay=false}={}){
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'})
 await context.addInitScript(()=>{
  const log={created:0,play:0,src:0,load:0};window.__audioGuard=log
  class SilentAudio {
   constructor(){log.created++;this.volume=1;this.paused=true;this._src='';this.readyState=0;}addEventListener(){}removeEventListener(){}set preload(x){}get src(){return this._src}set src(v){log.src++;this._src=v}getAttribute(a){return a==='src'?this._src:null}removeAttribute(a){if(a==='src')this._src=''}play(){log.play++;return Promise.reject(new Error('Audio forbidden in UI fixture'))}pause(){this.paused=true}load(){log.load++}dispatchEvent(){}
  }
  Object.defineProperty(window,'Audio',{value:SilentAudio,configurable:true});Object.defineProperty(window,'BroadcastChannel',{value:class {addEventListener(){}postMessage(){}close(){}},configurable:true})
  if(window.HTMLMediaElement){window.HTMLMediaElement.prototype.play=function(){log.play++;return Promise.reject(new Error('Audio forbidden in UI fixture'))}}
 })
 const page=await context.newPage();let mediaRequests=0
 await page.route('**/*',route=>{const u=new URL(route.request().url());if(route.request().resourceType()==='media'){mediaRequests++;return route.abort()}if(u.origin!==origin||!allow.has(u.pathname))return route.abort();return route.continue()})
 const target=origin+'/radio/player/?lang='+encodeURIComponent(lang)+'&station='+encodeURIComponent(station)+(autoplay?'&autoplay=1':'')
 await page.goto(target,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__aktualRadio&&document.querySelectorAll('#radioStationChips button').length===6)
 if(change){
  // The actual player intentionally nests the station select in a collapsed
  // native details disclosure. Open it through its visible summary just as a
  // listener would; do not force interaction with a hidden element.
  const disclosure=page.locator('.rp-more')
  await disclosure.locator('summary').click()
  await page.locator('.rp-more[open]').waitFor({state:'visible'})
  const select=page.locator('#radioStationSelect')
  await select.waitFor({state:'visible'})
  await select.selectOption('5')
  await page.waitForFunction(()=>window.__aktualRadio.currentStation.id==='usa-jazz-soul')
  await page.evaluate(()=>window.__aktualRadio.onPlayRejected({name:'NotAllowedError'}))
 }
 const ui=await page.evaluate(()=>{
  const el=id=>document.getElementById(id),text=id=>el(id)?.textContent.trim(),link=document.querySelector('.rp-brand a');return {lang:document.documentElement.lang,title:document.title,station:window.__aktualRadio.currentStation.id,playing:window.__aktualRadio.isPlaying,href:link.getAttribute('href'),link:link.textContent.trim(),status:text('radioStatusLabel'),play:text('radioPlayBtn'),tag:text('radioStationTag'),track:text('radioTrackName'),artist:text('radioTrackArtist'),summary:document.querySelector('.rp-more summary').textContent.trim(),volume:el('radioVolSlider').getAttribute('aria-label'),help:text('radioInstallHelp'),install:text('radioInstallBtn'),next:text('radioNextBtn'),banner:text('radioAnnounceBanner'),options:el('radioStationSelect').options.length,chips:document.querySelectorAll('#radioStationChips button').length,audio:window.__audioGuard}
 })
 assert.equal(mediaRequests,0);assert.equal(ui.audio.play,0);assert.equal(ui.audio.src,0);assert.equal(ui.audio.load,0);assert.equal(ui.playing,false);assert.equal(ui.options,6);assert.equal(ui.chips,6)
 console.log('PASS browser case',lang,station,change?'paused station dropdown after opening disclosure':'standby',autoplay?'ignored autoplay query':'',ui.lang,ui.station)
 await context.close();return ui
}
try{
 const hr0=await rendered(old.origin,'hr','usa-rock'),hr=await rendered(current.origin,'hr','usa-rock');assert.deepEqual(hr,hr0)
 const en0=await rendered(old.origin,'en','usa-rock'),en=await rendered(current.origin,'en','usa-rock');assert.deepEqual(en,en0)
 const oldSR=await rendered(old.origin,'sr','synthwave-energy');assert.equal(oldSR.lang,'hr');assert.equal(oldSR.status,'○ RADIO U PRIPRAVNOSTI')
 const sr=await rendered(current.origin,'sr','synthwave-energy');assert.equal(sr.lang,'sr-Latn');assert.equal(sr.station,'synthwave-energy');assert.equal(sr.status,'○ RADIO SPREMAN');assert.equal(sr.play,'▶ POKRENI RADIO');assert.equal(sr.artist,'Podaci o pesmi nisu dostupni');assert.equal(sr.track,'Audio prenos uživo');assert.equal(sr.href,'/aktual/?country=srbija');assert.match(sr.link,/Srbija/);assert.match(sr.tag,/sajber ritmovi/);assert.equal(sr.summary,'Svi prenosi i najave');assert.equal(sr.volume,'Jačina zvuka');assert.match(sr.install,/ZAKAČI/);assert.match(sr.help,/pregledači/)
 const jazz=await rendered(current.origin,'sr','usa-jazz-soul');assert.equal(jazz.station,'usa-jazz-soul');assert.match(jazz.tag,/džez/)
 const invalid=await rendered(current.origin,'sr','unrecognized',{autoplay:true});assert.equal(invalid.station,'synthwave-energy');assert.equal(invalid.playing,false)
 const changed=await rendered(current.origin,'sr','usa-rock',{change:true});assert.equal(changed.station,'usa-jazz-soul');assert.match(changed.tag,/džez/);assert.match(changed.banner,/Pritisnite POKRENI RADIO/)
 console.log('PASS 9 rendered Chromium pages: HR/EN original parity, explicit SR Latin locale, actual station query, Serbia navigation, six station UI, correct fallback, no autoplay, local paused selector action, zero media requests/Audio.play/Audio.src/Audio.load');console.log(JSON.stringify({sr:{lang:sr.lang,station:sr.station,href:sr.href,status:sr.status,artist:sr.artist,summary:sr.summary,volume:sr.volume},hr:hr.lang,en:en.lang},null,2))
}finally{await browser.close();old.server.close();current.server.close()}
