// The same title is available both in the public list and the detail record.
// Do not use footer tags, advertisements, source URLs or an author's name to infer a subject.
const topics = [
  ['limited-edition','GNK ASG Limited Edition',/\bGNK ASG Limited Edition\b/i],
  ['adria-bank','Adria Bank',/\bAdria Bank(?:a|e|u|om|i)?\b/i],
  ['aktual-tv','Aktual TV',/\bAktual TV\b/i],
  ['aktual-radio','Aktual Radio',/\b(?:Aktual Radio|Radio Aktual)\b/i],
  ['gnk-dinamo-ltd','GNK Dinamo Ltd',/\bGNK Dinamo Ltd\b/i],
  ['gnk-asg','GNK ASG',/\bGNK ASG\b/i],
  ['nermin-sefic','Nermin Sefić',/\bNermin(?:a|u|om)? Sefi[ćc](?:a|u|em)?(?!\p{L})/iu],
  ['aktual-media','Aktual Media',/\bAktual Media\b/i],
  ['iso-20022','ISO 20022',/\bISO[ -]?20022\b/i],
  ['aml','AML',/\b(?:AML|anti[- ]money laundering)\b|pranj[aeu] novca/i],
  ['inflacija','Inflacija',/\binflaci[jó]|\binflation\b/i],
  ['ai','Umjetna inteligencija',/\b(?:AI|artificial intelligence)\b|(?:umjetn|veštačk|umetn)\p{L}* inteligenc/iu]
]
export function topicOf(title) {
  const clean=String(title).normalize('NFC').replace(/\s+/gu,' ')
  const entry=topics.find(([, , pattern])=>pattern.test(clean))
  return entry && {id:entry[0],label:entry[1]}
}
const safePath=/^\/aktual\/(?:vijesti|komentari|analize|intervjui|kolumne|priopcenja)\/[a-z0-9-]+\/$/
function eligible(row,now) {
  return row && !row.hidden && safePath.test(row.url) && typeof row.title==='string' &&
    row.title.trim() && Date.parse(row.date)<=now
}
export function relatedStories(article,rows,now=Date.now()) {
  const topic=topicOf(article.title)
  const seen=new Set([article.url])
  const matches=[]
  for(const row of rows) {
    if(!eligible(row,now)||seen.has(row.url)||row.lang!==article.lang||!row.images?.[0]?.path)continue
    const local=row.country===article.country
    const sameSection=local && row.section===article.section
    const other=topicOf(row.title)
    const sameTopic=topic && topic.id===other?.id
    // Do not suggest a different project merely because it shares a section.
    if(!sameTopic && (!sameSection || topic || other || row.section==='Ostalo'))continue
    seen.add(row.url)
    matches.push({row,score:Number(local)*2+Number(sameSection)})
  }
  return matches.sort((a,b)=>b.score-a.score || Date.parse(b.row.date)-Date.parse(a.row.date))
    .slice(0,3).map(m=>m.row)
}

// Preserve editorial descriptions. Only repair the legacy automatic 160-code-unit cut.
export function articleDescription(a) {
  const supplied=a.description||''
  const source=a.subtitle||a.body||''
  if(supplied && (source.length<=160 || supplied!==source.slice(0,160)))return supplied
  const text=source.replace(/\s+/gu,' ').trim()
  if(!text)return supplied
  const chars=Array.from(text)
  if(chars.length<=160)return text
  const part=chars.slice(0,159).join('')
  const end=part.lastIndexOf(' ')
  return (end>=90?part.slice(0,end):part).trimEnd()+'…'
}

// Only fragment targets within the existing canonical archive. No duplicate pages.
export function archiveGroups(rows,escape,now=Date.now()) {
  const groups=new Map(),seen=new Set()
  for(const row of rows) {
    if(!eligible(row,now)||seen.has(row.url))continue
    seen.add(row.url)
    const topic=topicOf(row.title)
    const key=topic?'tema-'+topic.id:'rubrika-'+(row.section||'Ostalo')
    if(!groups.has(key))groups.set(key,{topic,label:topic?.label||row.section||'Ostalo',entries:[]})
    groups.get(key).entries.push(row)
  }
  if(!seen.size)return ''
  const sorted=[...groups.values()]
  for(const group of sorted)group.entries.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))
  sorted.sort((a,b)=>Date.parse(b.entries[0].date)-Date.parse(a.entries[0].date))
  const nav=[],sections=[]
  for(const [index,{topic,label,entries}] of sorted.entries()) {
    const id=topic?'tema-'+topic.id:'rubrika-'+index
    const links=entries.map(a=>'<li><a lang="'+escape(a.lang||'hr')+'" href="'+escape(a.url)+'" dir="auto">'+escape(a.title)+'</a></li>').join('')
    nav.push('<a href="#'+id+'">'+escape(label)+' ('+entries.length+')</a>')
    sections.push('<details id="'+id+'" open><summary>'+escape(label)+' · '+entries.length+'</summary><ul>'+links+'</ul></details>')
  }
  return '<h2>Urednički tekstovi · '+seen.size+'</h2><nav aria-label="Teme i rubrike">'+nav.join('')+'</nav>'+sections.join('')
}
