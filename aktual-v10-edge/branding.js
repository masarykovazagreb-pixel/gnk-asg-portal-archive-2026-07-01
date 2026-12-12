// Fixed network identifiers are separate from the byline and geographic subject.
export const network=['Nermin Sefić','GNK ASG','GNK Dinamo Ltd','Hrvatska','USA','Aktual Media','Aktual','Aktual Radio','Radio Aktual','GNK ASG Zagreb','GNK Dinamo Ltd Boulder']
const fixed=['#NerminSefic','#GNKASG','#GNKDinamoLtd','#Hrvatska','#USA','#AktualMedia','#Aktual','#AktualRadio','#RadioAktual']
const skip=new Set('koji koja koje kako zašto između prvog godina godine danas više nego nakon samo prema jedan mora kroz nisu može zbog kada dok što ovdje bilo treba prije ispod imaju ovom izvor radio novo novi novih novi toga među where this with from when about that have their what there into over after more these other under would which were than them been will'.split(' '))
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
 const words=text.match(/[\p{L}]{4,32}/gu)||[],freq=new Map()
 for(const word of words){
  const key=word.toLowerCase()
  if(!skip.has(key))freq.set(key,(freq.get(key)||0)+1)
 }
 const relevant=dictionary.filter(x=>new RegExp('(?:^|[^\\p{L}])'+x+'(?=$|[^\\p{L}])','iu').test(text))
 const recurring=words.filter(w=>/^\p{Lu}/u.test(w)&&freq.get(w.toLowerCase())>1&&a.title.includes(w)).sort((a,b)=>freq.get(b.toLowerCase())-freq.get(a.toLowerCase()))
 const topics=unique([...relevant,...(a.lang==="hr"?themes.filter(([pattern])=>pattern.test(text)).map(([,label])=>label):[]),...recurring]).slice(0,4)
 const keywords=unique([...network,a.portal,a.section,...topics,...a.keywords.split(',').map(k=>k.trim()).filter(Boolean)])
 const tags=unique([...fixed,...a.tags,...topics.map(tag)])
 return {keywords,tags,topics,identity:fixed,subject:tags.filter(x=>!fixed.includes(x))}
}
