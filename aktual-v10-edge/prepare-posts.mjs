import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
export function parsePost(slug,data){
 const {title,body,date,photo,caption,reviewed}=data
 assert(!data.version||data.version===1,'V2 JSON must use authenticated batch import to preserve metadata')
 assert(reviewed===true&&typeof title==='string'&&title.trim()&&title.length<=180&&typeof body==='string'&&body.trim()&&body.length<=40000)
 assert(typeof caption==='string'&&caption.length<=200&&typeof date==='string'&&new Date(date).toISOString()===date&&Date.parse(date)<=Date.now()+300000)
 assert(/^[a-z0-9-]{1,72}-[a-f0-9]{12}$/.test(slug)&&slug.endsWith('-'+createHash('sha256').update(title+'\n'+body).digest('hex').slice(0,12)))
 assert(typeof photo==='string'&&photo.length<=4200000&&photo.startsWith('data:image/webp;base64,'))
 const bytes=Buffer.from(photo.split(',')[1],'base64')
 assert(bytes.length>24&&bytes.readUInt32LE(4)===bytes.length-8&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')
 const format=bytes.toString('ascii',12,16)
 assert(['VP8 ','VP8L','VP8X'].includes(format))
 const [width,height]=format==='VP8 '?[bytes.readUInt16LE(26)&16383,bytes.readUInt16LE(28)&16383]:format==='VP8X'?[bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1]:[(bytes.readUInt32LE(21)&16383)+1,((bytes.readUInt32LE(21)>>>14)&16383)+1]
 assert(width&&height&&width<=1600&&height<=1600)
 const path='/aktual/objave-slike/'+slug+'.webp'
 return {bytes,entry:{slug,date,title,description:body.replace(/\s+/g,' ').slice(0,165),paragraphs:body.split(/\n+/).map(x=>x.trim()).filter(Boolean),country:'hrvatska',section:'Komentar',lang:'hr',url:'/aktual/komentari/'+slug+'/',author:{kind:'Organization',name:'Aktual Media'},kind:'reviewed-comment',sources:[],hashtags:['#AktualMedia','#GNKASG'],images:[{path,width,height,alt:caption||title}]}}
}
const read=p=>fs.readFileSync(p,'utf8')
const files=fs.readdirSync('objave').filter(p=>p.endsWith('.json'))
if(files.length){
 const stories=JSON.parse(read('editorial.json'))
 let xml=read('assets/image-sitemap.xml')
 fs.mkdirSync('assets/objave-slike',{recursive:true})
 for(const file of files){
  const {bytes,entry}=parsePost(file.slice(0,-5),JSON.parse(read('objave/'+file)))
  assert(!stories.some(s=>s.slug===entry.slug||s.title===entry.title),'Duplicate article')
  stories.push(entry)
  fs.writeFileSync('assets/'+entry.images[0].path.slice(8),bytes)
  xml=xml.replace('</urlset>','<url><loc>https://gnk-asg.hr'+entry.url+'</loc><image:image><image:loc>https://gnk-asg.hr'+entry.images[0].path+'</image:loc></image:image></url>\n</urlset>')
 }
 fs.writeFileSync('assets/image-sitemap.xml',xml)
 fs.writeFileSync('editorial.json',JSON.stringify(stories.sort((a,b)=>b.date.localeCompare(a.date))))
}
