import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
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
const decode=s=>(s||'').replace(/<!--.*?-->/g,'').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim()
const parse=s=>{const out={};for(const m of s.matchAll(/([\w:-]+)(?:="([^"]*)")?/g))out[m[1]]=m[2]??'';return out}
class Element{
 constructor(tag,attrs={},content=''){this.tag=tag;this.attrs={...attrs};this.dataset={};for(const [k,v] of Object.entries(attrs))if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,a)=>a.toUpperCase())]=decode(v);this.value=attrs.value||'';this.title=attrs.title||'';this.hidden=false;this.events={};this.style={};this.options=[];this.children=[];this.classList={add(){},remove(){},toggle(){}};this.innerHTML=content}
 set textContent(x){this._text=String(x);this._html=String(x)}get textContent(){return this._text}
 set innerHTML(x){this._html=String(x);this._text=decode(x);this.options=[...this._html.matchAll(/<option\s([^>]+)>([\s\S]*?)<\/option>/g)].map(m=>new Element('option',parse(m[1]),m[2]));this.children=[...this._html.matchAll(/<button\s([^>]+)>([\s\S]*?)<\/button>/g)].map(m=>new Element('button',parse(m[1]),m[2]));}
 get innerHTML(){return this._html}set href(x){this.attrs.href=x}get href(){return this.attrs.href}
 getAttribute(k){return this.attrs[k]??null}setAttribute(k,v){this.attrs[k]=String(v)}addEventListener(k,fn){this.events[k]=fn}querySelectorAll(s){return s==='[data-station-index]'?this.children:[]}
}
function fixture(root,lang,station,{change=false,autoplay=false}={}){
 const html=fs.readFileSync(path.join(root,'radio/player/index.html'),'utf8'), ids=new Map(),elements=[]
 for(const m of html.matchAll(/<([a-z][a-z0-9]*)\b([^>]*)>/gi)){
  const [whole,tag,raw]=m,attrs=parse(raw);if(!attrs.id&&!Object.keys(attrs).some(k=>k.startsWith('data-en')||k.startsWith('data-sr'))&&!(tag==='a'&&attrs.href==='/gnk-aktual/'))continue
  const end=html.indexOf('</'+tag+'>',m.index+whole.length);const body=['input','meta','link','img'].includes(tag)||end<0?'':html.slice(m.index+whole.length,end);const e=new Element(tag,attrs,body)
  if(attrs.id)ids.set(attrs.id,e);elements.push(e)
 }
 const htmlEl=new Element('html',{lang:'hr'});htmlEl.lang='hr';const title=html.match(/<title>(.*?)<\/title>/)?.[1];const document={documentElement:htmlEl,title,readyState:'complete',getElementById:id=>ids.get(id)||null,querySelectorAll(sel){const k=sel.slice(1,-1);return sel.startsWith('[data-')?elements.filter(x=>Object.hasOwn(x.attrs,k)):[]},addEventListener(){}}
 const log={created:0,play:0,src:0,load:0};class SilentAudio{constructor(){log.created++;this.volume=1;this.paused=true;this._src='';this.readyState=0;}addEventListener(){}removeEventListener(){}set preload(x){}get src(){return this._src}set src(v){log.src++;this._src=v}getAttribute(a){return a==='src'?this._src:null}removeAttribute(a){if(a==='src')this._src=''}play(){log.play++;return Promise.reject(new Error('Audio forbidden in VM fixture'))}pause(){this.paused=true}load(){log.load++}dispatchEvent(){}}
 const context={document,location:new URL('https://fixture.invalid/radio/player/?lang='+encodeURIComponent(lang)+'&station='+encodeURIComponent(station)+(autoplay?'&autoplay=1':'')),URLSearchParams,navigator:{},Audio:SilentAudio,BroadcastChannel:class{addEventListener(){}postMessage(){}},console,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},addEventListener(){},matchMedia:()=>({matches:false})};context.window=context;vm.createContext(context)
 for(const js of ['aktual-radio-player-v1.js','aktual-media-radio-install-v1.js'])vm.runInContext(fs.readFileSync(path.join(root,'assets',js),'utf8'),context,{filename:js})
 if(change){context.__aktualRadio.changeStation(5);context.__aktualRadio.onPlayRejected({name:'NotAllowedError'})}
 const el=id=>ids.get(id),text=id=>el(id)?.textContent.trim(),link=ids.get('radioEditionLink')||elements.find(x=>x.tag==='a'&&x.attrs.href==='/gnk-aktual/');const sr={lang:document.documentElement.lang,title:document.title,station:context.__aktualRadio.currentStation.id,playing:context.__aktualRadio.isPlaying,href:link.getAttribute('href'),link:link.textContent.trim(),status:text('radioStatusLabel'),play:text('radioPlayBtn'),tag:text('radioStationTag'),track:text('radioTrackName'),artist:text('radioTrackArtist'),summary:elements.find(x=>x.tag==='summary').textContent.trim(),volume:el('radioVolSlider').getAttribute('aria-label'),help:text('radioInstallHelp'),install:text('radioInstallBtn'),next:text('radioNextBtn'),banner:text('radioAnnounceBanner'),options:el('radioStationSelect').options.length,chips:el('radioStationChips').children.length,audio:log}
 assert.equal(log.play,0);assert.equal(log.src,0);assert.equal(log.load,0);assert.equal(sr.playing,false);assert.equal(sr.options,6);assert.equal(sr.chips,6);return sr
}
// The locale change must not alter any of the station identities, streams or audio invocations.
const original=fs.readFileSync(path.join(base,'assets/aktual-radio-player-v1.js'),'utf8'),updated=fs.readFileSync(path.join(candidate,'assets/aktual-radio-player-v1.js'),'utf8')
for(const pattern of [/\bstreamUrl:\s*'([^']+)'/g,/\bfallbackStream:\s*'([^']+)'/g,/\bconst JINGLES = (.*?);/g,/\bid:\s*'([^']+)'/g,/\bnew Audio\(\)/g,/\.audio\.play\(\)/g])assert.deepEqual([...updated.matchAll(pattern)].map(m=>m[0]),[...original.matchAll(pattern)].map(m=>m[0]),String(pattern))
const hr0=fixture(base,'hr','usa-rock'),hr=fixture(candidate,'hr','usa-rock');assert.deepEqual(hr,hr0)
const en0=fixture(base,'en','usa-rock'),en=fixture(candidate,'en','usa-rock');assert.deepEqual(en,en0)
const oldSR=fixture(base,'sr','synthwave-energy');assert.equal(oldSR.lang,'hr');assert.equal(oldSR.status,'○ RADIO U PRIPRAVNOSTI')
const sr=fixture(candidate,'sr','synthwave-energy');assert.equal(sr.lang,'sr-Latn');assert.equal(sr.station,'synthwave-energy');assert.equal(sr.status,'○ RADIO SPREMAN');assert.equal(sr.play,'▶ POKRENI RADIO');assert.equal(sr.artist,'Podaci o pesmi nisu dostupni');assert.equal(sr.track,'Audio prenos uživo');assert.equal(sr.href,'/aktual/?country=srbija');assert.match(sr.link,/Srbija/);assert.match(sr.tag,/sajber ritmovi/);assert.equal(sr.summary,'Svi prenosi i najave');assert.equal(sr.volume,'Jačina zvuka');assert.match(sr.install,/ZAKAČI/);assert.match(sr.help,/pregledači/)
const jazz=fixture(candidate,'sr','usa-jazz-soul');assert.equal(jazz.station,'usa-jazz-soul');assert.match(jazz.tag,/džez/)
const invalid=fixture(candidate,'sr','unrecognized',{autoplay:true});assert.equal(invalid.station,'synthwave-energy');assert.equal(invalid.playing,false)
const changed=fixture(candidate,'sr','usa-rock',{change:true});assert.equal(changed.station,'usa-jazz-soul');assert.match(changed.tag,/džez/);assert.match(changed.banner,/Pritisnite POKRENI RADIO/)
console.log('PASS 9 isolated DOM simulations running actual exact candidate JS against HTML elements: original HR/EN parity, SR Latin locale, station query, Serbia navigation, 6 stations, invalid fallback, paused change, no autoplay, zero Audio.play/Audio.src/Audio.load');console.log(JSON.stringify({sr:{lang:sr.lang,station:sr.station,href:sr.href,status:sr.status,artist:sr.artist,summary:sr.summary,volume:sr.volume},hr:hr.lang,en:en.lang},null,2))
