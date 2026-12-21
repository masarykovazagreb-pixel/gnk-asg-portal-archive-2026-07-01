const oldChunk='0jgql-vm-3vht.js'
export const cleanChunk=oldChunk.replace('.js','-nav-rss-v2.js')
const radio='/aktual/radioaktual'
const sources='/aktual/izvori-uzivo/'
const title='Aktual Radio — slušajte uživo'
const labels=[
 ['↗ Službena stranica: gnk-asg.hr/gnk-aktual — Vijesti, biznis i tehnologija','Aktual Media — Vijesti, biznis i tehnologija'],
 ['↗ gnk-asg.hr/gnk-aktual (produkcija)','Aktual Media — naslovnica'],
 ['↗ Službena stranica: gnk-asg.hr/gnk-aktual','Aktual Media — naslovnica'],
]
const socText='🛡 Sentinel Shield SOC — Napadi uživo'
const socTitle='Sentinel Shield SOC — Real-time Cyber Defense'
const pairs=(s,list)=>list.reduce((v,[a,b])=>v.replaceAll(a,b),s)
export function cleanPortalHtml(s){
  if(!s.includes('class="pl-footer-prod"'))return s
  for(const [a,b] of labels){
    s=s.replaceAll('href="https://gnk-asg.hr/aktual/" target="_blank" rel="noopener noreferrer">'+a+'</a>',
      'href="/aktual/">'+b+'</a>')
  }
  return pairs(s,[
    ['<a href="/aktual/?napadi=1" class="pl-soc-link" title="'+socTitle+'">'+socText+'</a>',
     '<a href="'+radio+'" class="pl-soc-link">'+title+'</a>'],
    [oldChunk,cleanChunk],
  ])
}
export function cleanPortalChunk(s){
  for(const [a,b] of labels)s=s.replaceAll('href:g,target:"_blank",rel:"noopener noreferrer",children:"'+a+'"',
      'href:"/aktual/",children:"'+b+'"')
  return pairs(s,[
    ['className:"pl-side-link",href:"/aktual/api/rss/central",target:"_blank",rel:"noopener noreferrer",children:"📰 RSS feed"',
     'className:"pl-side-link",href:i?"/aktual/api/rss/"+encodeURIComponent(i)+(E?"?lang=en":""):"/aktual/api/rss/central",target:i?void 0:"_blank",rel:i?void 0:"noopener noreferrer",children:i?(E?"📰 Edition RSS":"📰 RSS izdanja"):"📰 RSS feed"'],
    ['href:"/aktual/?napadi=1",className:"pl-soc-link",title:"'+socTitle+'",children:"'+socText+'"',
     'href:"'+radio+'",className:"pl-soc-link",children:"'+title+'"'],
    ['href:"https://gnk-asg.hr/gnk-aktual/",target:"_blank",rel:"noopener noreferrer",children:"gnk-asg.hr/gnk-aktual ↗"',
     'href:"/aktual/",children:"Aktual Media — naslovnica"'],
  ])
}
export const internalSources=sources
