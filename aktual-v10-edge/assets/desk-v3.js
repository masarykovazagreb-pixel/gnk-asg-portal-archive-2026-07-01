(()=>{
 const script=document.currentScript
 const {city,zone,country}=script.dataset
 const en=new URLSearchParams(location.search).get('lang')==='en'
 const panel=document.querySelector('.am-own')
 let mounted=false,attempts=0
 function mount(){
  if(mounted)return
  if(document.querySelector('.pl-root')&&!document.querySelector('.pl-feed .pl-article,.pl-feed .pl-error')&&++attempts<80){setTimeout(mount,200);return}
  const target=document.querySelector('.am-desk')||document.querySelector('main')||document.querySelector('header')
  if(!target||target.querySelector('.am-local'))return
  mounted=true
  const local=document.createElement('section')
  local.className='am-local'
  local.innerHTML='<div><strong></strong><time></time></div><div class="am-temperatures"></div><a href="https://www.met.no/en" rel="noopener" target="_blank">MET Norway ↗</a>'
  local.querySelector('strong').textContent=city+' '
  const fmt=new Intl.DateTimeFormat(en?'en-GB':'hr-HR',{timeZone:zone,day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
  const tick=()=>{local.querySelector('time').textContent=fmt.format(new Date())}
  tick();setInterval(()=>{if(!document.hidden)tick()},1000)
  if(target.matches('header'))target.after(local)
  else target.prepend(local)
  if(panel){
   local.after(panel)
   const strip=panel.querySelector('.am-strip')
   let paused=matchMedia('(prefers-reduced-motion: reduce)').matches
   const toggle=document.createElement('button')
   toggle.type='button'
   const draw=()=>toggle.textContent=paused?(en?'Play':'Pokreni'):(en?'Pause':'Pauza')
   toggle.onclick=()=>{paused=!paused;draw()};draw()
   if(strip.children.length>1){
    panel.firstElementChild.insertBefore(toggle,panel.firstElementChild.lastElementChild)
    let lastInput=0
    for(const ev of ['touchstart','wheel','pointerdown','keydown'])strip.addEventListener(ev,()=>lastInput=Date.now(),{passive:true})
    setInterval(()=>{
     if(document.hidden||paused||strip.matches(':hover,:focus-within')||Date.now()-lastInput<14000)return
     strip.scrollTo({left:strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-8?0:strip.scrollLeft+strip.firstElementChild.offsetWidth+12,behavior:'smooth'})
    },7000)
   }
  }
  async function forecast(){
   const out=local.querySelector('.am-temperatures')
   try{
    const r=await fetch('/aktual/api/vrijeme?country='+encodeURIComponent(country))
    if(!r.ok)throw Error()
    const {points}=await r.json()
    out.replaceChildren()
    for(const p of points){
     const n=document.createElement('span')
     const clock=new Intl.DateTimeFormat(en?'en-GB':'hr-HR',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(p.time))
     const icon=/snow|sleet/.test(p.icon)?'❄':/rain|thunder/.test(p.icon)?'☂':/cloud|fog/.test(p.icon)?'☁':/night/.test(p.icon)?'☾':'☀'
     n.textContent=clock+'  '+icon+' '+p.temp+'°C'+(p.rain?' · '+p.rain+' mm':'')
     out.append(n)
    }
   }catch{out.textContent=en?'Forecast unavailable':'Prognoza trenutačno nije dostupna'}
  }
  forecast();setInterval(()=>{if(!document.hidden)forecast()},1800000)
 }
 if(document.readyState==='complete')mount()
 else window.addEventListener('load',mount,{once:true})
 setTimeout(mount,2200)
})()
