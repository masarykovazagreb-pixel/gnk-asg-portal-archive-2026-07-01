// Isolated candidate: one owned, text-only promotion per pilot edition per day.
// Source is a distribution edition, not the advertiser's place of incorporation.
// Do not expose third-party inventory until a separate reviewed permission registry exists.
export const MARKETS = Object.freeze(['hrvatska','srbija','njemacka','brazil','sad','egipat','italija','japan'])
const LANG = Object.freeze({hrvatska:'hr',srbija:'sr',njemacka:'de',brazil:'pt',sad:'en',egipat:'ar',italija:'it',japan:'ja'})
const NAMES = Object.freeze({hrvatska:'Hrvatska',srbija:'Srbija',njemacka:'Deutschland',brazil:'Brasil',sad:'United States',egipat:'مصر',italija:'Italia',japan:'日本'})
export const START = Date.parse('2026-12-25T00:00:00+01:00')
export const EXPIRES = Date.parse('2027-01-31T00:00:00+01:00') // internal review, not a product/campaign deadline
const SHIFTS = [4,1,2,3,5,6,7] // day zero HR↔US, Serbia↔Egypt, DE↔IT, BR↔JP
const DAY_MS = 86400000 // window ends before any Zagreb daylight-saving change
const TYPES = ['tv','radio','edition']
export const TV = '/aktual/priopcenja/aktual-media-announces-three-adria-aktual-tv-channels-for-2027-539fcc3040ef/'
export const RADIO = '/aktual/radioaktual'
export const route = s=>'/aktual/?country='+s
// Label, source, tv title/body/cta, radio title/body/cta, edition title/body/cta.
const COPY = Object.freeze({
 hr:['Vlastita promocija','Izvorno izdanje','Adria Aktual TV: plan za 2027.','Tri digitalna kanala u pripremi. Ciljani početak je 15. veljače 2027.; program još nije u javnom emitiranju.','Pogledajte plan','Poslušajte Aktual Radio','Odaberite jednu od šest dostupnih radijskih opcija i pokrenite reprodukciju. Dostupnost ovisi o servisu.','Otvorite radio','Aktual Media: otkrijte drugo izdanje','Pogledajte vijesti i analize iz drugog dijela svijeta.','Otvori izdanje'],
 sr:['Sopstvena promocija','Izvorno izdanje','Adria Aktual TV: plan za 2027.','Tri digitalna kanala su u pripremi. Ciljani početak je 15. februar 2027; program još nije u javnom emitovanju.','Pogledajte plan','Poslušajte Aktual Radio','Izaberite jednu od šest dostupnih radio opcija i pokrenite reprodukciju. Dostupnost zavisi od servisa.','Otvorite radio','Aktual Media: otkrijte drugo izdanje','Pogledajte vesti i analize iz drugog dela sveta.','Otvorite izdanje'],
 de:['Eigenwerbung','Quellausgabe','Adria Aktual TV: Pläne für 2027','Drei digitale Sender sind in Vorbereitung. Angestrebter Start ist der 15. Februar 2027; noch kein öffentlicher Sendebetrieb.','Pläne ansehen','Aktual Radio hören','Wählen Sie eines von sechs verfügbaren Hörangeboten und starten Sie die Wiedergabe. Die Verfügbarkeit hängt vom jeweiligen Dienst ab.','Radio öffnen','Aktual Media: weitere Ausgaben entdecken','Lesen Sie Nachrichten und Analysen aus einem anderen Teil der Welt.','Ausgabe öffnen'],
 pt:['Promoção própria','Edição de origem','Adria Aktual TV: planos para 2027','Três canais digitais estão em preparação. A meta de estreia é 15 de fevereiro de 2027; as transmissões públicas ainda não começaram.','Conheça os planos','Ouça Aktual Radio','Escolha uma das seis opções disponíveis e inicie a reprodução. A disponibilidade depende do serviço.','Abra o rádio','Aktual Media: conheça outra edição','Explore notícias e análises de outra parte do mundo.','Acesse a edição'],
 en:['House promotion','Source edition','Adria Aktual TV: plans for 2027','Three digital channels are in preparation. The target launch is 15 February 2027; public broadcasting has not started.','Explore the plans','Listen to Aktual Radio','Choose from six listening options and start playback. Availability depends on the individual service.','Open the radio','Aktual Media: discover another edition','Explore news and analysis from another part of the world.','Open the edition'],
 ar:['ترويج ذاتي','الإصدار المصدر','Adria Aktual TV: خطط عام 2027','ثلاث قنوات رقمية قيد الإعداد. الموعد المستهدف للإطلاق هو 15 فبراير 2027، ولم يبدأ البث العام بعد.','اطّلع على الخطط','استمع إلى Aktual Radio','اختر من ستة خيارات للاستماع وابدأ التشغيل. يعتمد التوفر على كل خدمة.','افتح الراديو','Aktual Media: اكتشف إصدارًا آخر','تصفّح الأخبار والتحليلات من منطقة أخرى في العالم.','افتح الإصدار'],
 it:['Promozione propria','Edizione di origine','Adria Aktual TV: progetti per il 2027','Tre canali digitali sono in preparazione. Il lancio è previsto per il 15 febbraio 2027; le trasmissioni pubbliche non sono ancora iniziate.','Scopri i progetti','Ascolta Aktual Radio','Scegli una delle sei opzioni di ascolto e avvia la riproduzione. La disponibilità dipende dal servizio.','Apri la radio','Aktual Media: scopri un’altra edizione','Esplora notizie e analisi da un’altra parte del mondo.','Apri l’edizione'],
 ja:['自社広告','配信元の版','Adria Aktual TV：2027年の計画','3つのデジタルチャンネルを準備中です。目標開始日は2027年2月15日で、一般向け放送はまだ始まっていません。','計画を見る','Aktual Radioを聴く','6つの選択肢から選び、再生を開始してください。利用状況は各サービスによります。','ラジオを開く','Aktual Media：別の版を探す','世界の別の地域のニュースや分析をお読みください。','版を開く'],
})
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const known=(o,k)=>o&&Object.hasOwn(o,k)
const inWindow=(now,from,to)=>Number.isFinite(now)&&Number.isFinite(from)&&Number.isFinite(to)&&now>=from&&now<to
const expectedURL=(source,type)=>type==='tv'?TV:type==='radio'?RADIO:type==='edition'?route(source):null
const validDate=(row,now)=>Number.isFinite(Date.parse(row.date))&&Date.parse(row.date)<=now
const publishedTV=(rows,now)=>Array.isArray(rows)&&rows.some(r=>r?.url===TV&&r.type==='Priopćenje'&&r.lang==='en'&&!r.hidden&&validDate(r,now))
export function eligible(record,{now,editions,pages,rows,existingPromo=false}){
 if(existingPromo&&record?.type!=='edition')return false
 if(!record||record.rights?.kind!=='owned'||record.rights?.status!=='approved'||record.rights?.owner!=='Aktual Media'||record.rights?.scope!=='own-edition-text-only')return false
 if(record.rights.reference!=='owner-instruction-2026-12-24-global-rotation'||record.creativeId!=='owned-'+record.source+'-'+record.type)return false
 if(!MARKETS.includes(record.source)||!MARKETS.includes(record.target)||record.source===record.target||!known(editions,record.source)||!known(editions,record.target))return false
 if(record.lang!=='en'&&record.lang!==LANG[record.target])return false
 if(!inWindow(now,START,EXPIRES)||!inWindow(now,record.validFrom,record.validUntil)||record.href!==expectedURL(record.source,record.type))return false
 if(!known(pages,route(record.source))||!known(pages,route(record.target)))return false
 if(record.type==='tv')return publishedTV(rows,now)
 if(record.type==='radio')return known(pages,RADIO)
 return record.type==='edition'
}
export function selectRotation({target,lang,rows=[],editions,pages,existingPromo=false,now=Date.now()}){
 const index=MARKETS.indexOf(target)
 if(index<0||!inWindow(now,START,EXPIRES))return null
 const day=Math.floor((now-START)/DAY_MS),source=MARKETS[(index+SHIFTS[day%SHIFTS.length])%MARKETS.length]
 const chosenLang=lang==='en'?'en':LANG[target]
 // Existing advance announcement already offers radio and TV; do not repeat them.
 const chosenType=existingPromo?'edition':TYPES[(day+index)%TYPES.length]
 const create=type=>({
   creativeId:'owned-'+source+'-'+type, source, target, type, lang:chosenLang, day, href:expectedURL(source,type),
   validFrom:START,validUntil:EXPIRES,
   rights:{kind:'owned',status:'approved',owner:'Aktual Media',scope:'own-edition-text-only',reference:'owner-instruction-2026-12-24-global-rotation'},
 })
 const primary=create(chosenType)
 if(eligible(primary,{now,editions,pages,rows,existingPromo}))return primary
 // No unsupported claim or unauthorized ad; use the known, source-specific owned edition instead.
 const fallback=create('edition')
 return eligible(fallback,{now,editions,pages,rows,existingPromo})?fallback:null
}
export function renderRotation(input){
 const x=selectRotation(input)
 return x?renderOwnedRecord(x,NAMES[x.source]):''
}
export function hasRotationCopy(lang){return Object.hasOwn(COPY,lang)}
// Used only with records generated by the owned pilot/global selectors.
export function renderOwnedRecord(x,sourceName){
 if(!x||x.rights?.kind!=='owned'||x.rights?.status!=='approved'||x.rights?.owner!=='Aktual Media'||x.rights?.scope!=='own-edition-text-only'||x.rights?.reference!=='owner-instruction-2026-12-24-global-rotation'||!hasRotationCopy(x.lang)||!['tv','radio','edition'].includes(x.type)||typeof sourceName!=='string'||!sourceName.trim()||typeof x.source!=='string'||!/^[\p{Ll}0-9-]+$/u.test(x.source))return ''
 const safeHref=x.type==='tv'?TV:x.type==='radio'?RADIO:'/aktual/?country='+encodeURIComponent(x.source)
 if(x.href!==safeHref||x.originalDestination!==undefined&&x.href!==x.originalDestination)return ''
 const c=COPY[x.lang], offset={tv:2,radio:5,edition:8}[x.type]
 const [label,sourceLabel]=c
 // All click targets are exact built-in relative .hr routes. No third-party assets, trackers or forms.
 const fallback=x.requestedLang&&x.requestedLang!==x.lang
 const territoryAttrs=x.sourceCode&&x.targetCode?' data-source-code="'+esc(x.sourceCode)+'" data-target-code="'+esc(x.targetCode)+'" data-placement="'+esc(x.placementId)+'" data-requested-lang="'+esc(x.requestedLang)+'"'+(fallback?' data-language-fallback="en"':''):''
 return '<aside class="am-global-rotation" lang="'+esc(x.lang)+'" dir="'+(x.lang==='ar'?'rtl':'ltr')+'" aria-label="'+esc(label)+'" data-creative="'+esc(x.creativeId)+'" data-source="'+esc(x.source)+'" data-target="'+esc(x.target)+'" data-rotation-day="'+x.day+'"'+territoryAttrs+' style="max-width:70rem;margin:12px auto;padding:16px;box-sizing:border-box;background:#242a3b;color:#fff;border:1px solid #6f7a94;font:16px/1.5 system-ui"><small style="color:#d5dff6">'+esc(label)+(fallback?' · English promotion':'')+' · '+esc(sourceLabel)+': '+esc(sourceName)+'</small><br><strong>'+esc(c[offset])+'</strong><br><span>'+esc(c[offset+1])+'</span><br><a style="color:#f4c778;text-decoration:underline;font-weight:600" href="'+esc(x.href)+'">'+esc(c[offset+2])+' →</a></aside>'
}
