// Publish only the already-public snapshot supplied by Press.list().
const escapeXml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;')
export function renderRssItems(list,host){
 return list.slice(0,100).map(a=>{
  const url=escapeXml(host+a.url)
  // Older published rows have no stored summary. Omit rather than invent it.
  const description=typeof a.description==='string'&&a.description.trim()?'<description>'+escapeXml(a.description)+'</description>':''
  const category=typeof a.section==='string'&&a.section.trim()?'<category>'+escapeXml(a.section)+'</category>':''
  return '<item><title>'+escapeXml(a.title)+'</title>'+description+category+'<media:thumbnail url="'+escapeXml(host+a.images[0].path)+'"/><link>'+url+'</link><guid isPermaLink="true">'+url+'</guid><pubDate>'+new Date(a.date).toUTCString()+'</pubDate></item>'
 }).join('')
}
export function insertRssItems(xml,entries){
 if(!entries)return xml
 // A newly initialized feed may have no archived items.
 return xml.includes('<item>')?xml.replace('<item>',()=>entries+'<item>'):xml.replace('</channel>',()=>entries+'</channel>')
}
