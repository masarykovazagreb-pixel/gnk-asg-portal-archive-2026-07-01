import fs from 'node:fs'
import assert from 'node:assert/strict'
import pages from './pages.json' with {type:'json'}
const ARCHIVE=new Map([
 ['/aktual/adria-bank-project-update/','/historical/adria-bank-project-update.html'],
 ['/aktual/gnk-asg-504-milijuna-eura-prihoda/','/historical/gnk-asg-504-milijuna-eura-prihoda.html']
])
const SHARED_ARCHIVE_IMAGES=new Set([
 '/assets/brand/aktual-media-mark.svg',
 '/assets/brand/aktual-media-hr.svg',
 '/assets/editorial/adria-bank-project-20261012-hr.svg',
 '/assets/people/nermin-sefic/nermin-sefic-01-official-desk-portrait.webp'
])
let fixed=0,checked=0
for(const [route,key] of Object.entries(pages)){
 const path='assets'+key,original=fs.readFileSync(path,'utf8')
 if(ARCHIVE.has(route)){
  assert.equal(ARCHIVE.get(route),key,'unexpected archived asset key')
  for(const [,src] of original.matchAll(/<img\b[^>]*?\bsrc="([^"]+)"/g)){
   if(SHARED_ARCHIVE_IMAGES.has(src)){checked++;continue}
   assert(route==='/aktual/gnk-asg-504-milijuna-eura-prihoda/'&&/^img\/[a-z0-9-]+\.webp$/.test(src),src)
   assert(fs.statSync('assets/archive-504-images/'+src.slice(4)).size>100,src)
   checked++
  }
  continue
 }

 // Cover SSR, preload, and serialized React props without double-prefixing.
 let html=original.replaceAll("/aktual/aktual/nermin-photos/","/aktual/nermin-photos/").replaceAll(/(?<=["'])\/nermin-photos\//g,'/aktual/nermin-photos/').replaceAll('https://gnk-asg.hr/nermin-photos/','https://gnk-asg.hr/aktual/nermin-photos/')
 if(['/aktual/gnk-asg','/aktual/gnk-dinamo'].includes(route)||!html.includes('property="og:image"')){
  const cover=html.match(/<img [^>]*src="(\/aktual\/nermin-photos\/[^"]+)"/)?.[1]
  const image='https://gnk-asg.hr'+(cover||'/aktual/nermin-photos/gnk-asg-social-card.png')
  const title=html.match(/<title>(.*?)<\/title>/)?.[1]
  const description=html.match(/<meta name="description" content="([^"]+)"/)?.[1]
  assert(title&&description)
  html=html.replace(/<meta (?:name="twitter:(?:image|title|description)"|property="og:image") [^>]+>/g,'')
   .replace('</head>',`<meta property="og:image" content="${image}"/><meta name="twitter:image" content="${image}"/><meta name="twitter:title" content="${title}"/><meta name="twitter:description" content="${description}"/></head>`)
 }
 for(const [,src] of html.matchAll(/<img\b[^>]*?\bsrc="(\/[^"]+)"/g)){
  assert(src.startsWith('/aktual/'),src)
  assert(fs.statSync('assets/'+src.slice(8).split('?')[0]).size>100,src)
  checked++
 }
 if(html!==original){fs.writeFileSync(path,html);fixed++}
}
console.log('CHECK local images',checked,'pages normalized',fixed)
