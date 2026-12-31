import {topicOf} from './article-topics.mjs'
// Fixed network identifiers are separate from the byline and geographic subject.
export const network=['Nermin Sefić','GNK ASG','GNK Dinamo Ltd','Hrvatska','USA','Aktual Media','Aktual','Aktual Radio','Radio Aktual','GNK ASG Zagreb','GNK Dinamo Ltd Boulder']
const fixed=['#NerminSefic','#GNKASG','#GNKDinamoLtd','#Hrvatska','#USA','#AktualMedia','#Aktual','#AktualRadio','#RadioAktual']
const themes=[
 [/doplat(?:ak|ka) za djecu|doplatak.{0,70}djece|dječj[ie]g? doplat/iu,'Doplatak za djecu'],
 [/biciklijad|biciklima|biciklist/iu,'Biciklizam'],
 [/jaslic[ae]|božićn/iu,'Božić'],[/knjižnic/iu,'Knjižnice'],
 [/kuržjač|tradicijsk/iu,'Tradicija'],[/utrk[aeui]|trkač/iu,'Trčanje'],
 [/rast cijena|rast[uoa] cijena|poskupjel/iu,'Cijene'],
 [/čipov/iu,'Čipovi'],[/kvantn.{0,18}senzor/iu,'Kvantni senzori'],
 [/jaht[aeui]|plovil[ao]/iu,'Nautika'],[/magnet.{0,10}polj/iu,'Magnetsko polje'],
 [/klimatsk.{0,10}promjen/iu,'Klimatske promjene'],[/umjetn.{0,5}inteligenc/iu,'Umjetna inteligencija'],
 [/kućn.{0,6}ljubim/iu,'Kućni ljubimci'],[/glazben|koncert/iu,'Glazba'],
 [/nogomet|\bHNL\b/u,'Nogomet'],[/košark/iu,'Košarka'],[/rukomet/iu,'Rukomet']
]
const dictionary=['Rudeš','Slaven Belupo','HNL','Saho','HZMO','Čiovo','Solin','Eurostat','Litva','Advent Run','Lapad','Volkswagen','Dresden','Gardruža','Gardinovec','Čakovec','Lucid Matter','X-Labs','Zagreb','Split','Dubrovnik','Rijeka','Osijek','Europska unija','Znanost','Kultura','Zdravlje','Tehnologija','Turizam','Obrazovanje','Sport','Glazba','Financije']
function unique(items){
 const seen=new Set()
 return items.filter(x=>{const key=x.toLowerCase();if(seen.has(key))return false;seen.add(key);return true})
}
const tag=x=>'#'+x.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(s=>s[0].toUpperCase()+s.slice(1)).join('')
export function branding(a){
 const text=[a.title,a.subtitle,a.body].join(' ').normalize('NFC')
 const relevant=dictionary.filter(x=>new RegExp('(?:^|[^\\p{L}])'+x+'(?=$|[^\\p{L}])','iu').test(text))
 const primary=topicOf(a.title)
 const labels=primary?[primary.id==='ai'&&a.lang!=='hr'?'AI':
  primary.id==='inflacija'&&a.lang==='en'?'Inflation':primary.label]:[]
 const matched=a.lang==='hr'?themes.filter(([pattern])=>pattern.test(text)).map(([,label])=>label):[]
 const topics=unique([...labels,...matched,...relevant]).slice(0,4)
 // Keep the network signature in its own visible footer. Only use the subject
 // (and existing, non-signature editorial tags) as article metadata.
 const key=x=>x.normalize('NFD').replace(/[\p{M}\s#_]/gu,'').toLowerCase()
 const signature=new Set(fixed.map(key))
 const editorial=(a.tags||[]).filter(t=>/^#[\p{L}\p{N}_]{2,48}$/u.test(t)&&!signature.has(key(t)))
 const terms=unique([...topics,a.section,...((a.keywords===a.title?'':a.keywords)||'').split(',').map(t=>t.trim())
  .filter(t=>t&&t!==a.title&&t.length<=60&&!signature.has(key(t))&&text.toLowerCase().includes(t.toLowerCase()))].filter(Boolean)).slice(0,8)
 const seen=new Set()
 const subject=[...labels.map(tag),...editorial,...topics.map(tag),...(a.section?[tag(a.section)]:[])]
  .filter(t=>{const k=key(t);if(!k||seen.has(k))return false;seen.add(k);return true}).slice(0,6)
 // Legacy consumers explicitly request the full network vocabulary.
 const tags=unique([...fixed,...subject])
 const keywords=unique([...network,a.portal,a.section,...topics,...(a.keywords||'').split(',').map(k=>k.trim()).filter(Boolean)].filter(Boolean))
 return {keywords,tags,topics,identity:fixed.filter(t=>!subject.some(x=>key(x)===key(t))),subject,terms}
}
